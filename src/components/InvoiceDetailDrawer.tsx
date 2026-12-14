import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  X,
  FileText,
  RotateCcw,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Package,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Loader2,
  CreditCard,
  Info,
  History,
  Minus,
  Plus,
  Lock,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import type {
  Invoice,
  ReturnedProductCondition,
  ReturnStockDisposition,
  SalesReturn,
  SalesReturnReasonCode,
  SalesReturnSettlementMethod,
} from '../types';
import {
  buildInvoiceReturnSummary,
  calculateSalesReturnBreakdown,
  canRoleCreateSalesReturn,
  canRoleProcessDirectRefund,
  RETURN_PRODUCT_CONDITIONS,
  RETURN_SETTLEMENT_OPTIONS,
  RETURN_STOCK_DISPOSITIONS,
  SALES_RETURN_REASONS,
  validateSalesReturnRequest,
  type RequestedReturnLineInput,
} from '../shared/salesReturnEngine';
import { FirebaseFileUploader } from './FirebaseFileUploader';
import { fetchCompanyFilesFromServer } from '../services/firebaseStorageService';
import type { StorageFileMetadata } from '../shared/storagePolicy';

interface InvoiceDetailDrawerProps {
  invoiceId: string | null;
  onClose: () => void;
  initialMode?: 'details' | 'return_select';
}

interface LineReturnDraft {
  selected: boolean;
  returnQty: number;
  returnReason: SalesReturnReasonCode;
  returnReasonNote: string;
  productCondition: ReturnedProductCondition;
  stockDisposition: ReturnStockDisposition;
}

type DrawerMode = 'details' | 'return_select' | 'return_confirm' | 'return_success';

export const InvoiceDetailDrawer: React.FC<InvoiceDetailDrawerProps> = ({
  invoiceId,
  onClose,
  initialMode = 'details',
}) => {
  const {
    business,
    invoices,
    salesReturns,
    products,
    customers,
    branches,
    activeBranch,
    currentStaff,
    isCurrentStaffOwner,
    hasPermission,
    setSelectedInvoiceForPrint,
    submitSalesReturn,
  } = useShop();

  // Always resolve the freshest live invoice record from context
  const liveInvoice: Invoice | null = useMemo(() => {
    if (!invoiceId) return null;
    return invoices.find((inv) => inv.id === invoiceId || inv.invoiceNo === invoiceId) || null;
  }, [invoiceId, invoices]);

  const linkedCustomer = useMemo(() => {
    if (!liveInvoice?.customerId) return null;
    return customers.find((c) => c.id === liveInvoice.customerId) || null;
  }, [liveInvoice, customers]);

  const invoiceBranch = useMemo(() => {
    if (!liveInvoice) return null;
    if (liveInvoice.branchId) {
      const found = branches.find((b) => b.branchId === liveInvoice.branchId);
      if (found) return found;
    }
    if (liveInvoice.branchCode || liveInvoice.branchName) {
      return {
        branchId: liveInvoice.branchId || activeBranch.branchId,
        branchCode: liveInvoice.branchCode || activeBranch.branchCode,
        branchName: liveInvoice.branchName || activeBranch.branchName,
      };
    }
    return null;
  }, [liveInvoice, branches, activeBranch]);

  const returnSummary = useMemo(() => {
    if (!liveInvoice) return null;
    return buildInvoiceReturnSummary(liveInvoice, salesReturns);
  }, [liveInvoice, salesReturns]);

  // Drawer UI state
  const [isVisible, setIsVisible] = useState(false);
  const [mode, setMode] = useState<DrawerMode>(initialMode);
  const [expandedReturnId, setExpandedReturnId] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Return form state
  const [lineDrafts, setLineDrafts] = useState<Record<string, LineReturnDraft>>({});
  const [settlementMethod, setSettlementMethod] = useState<SalesReturnSettlementMethod>('credit_note');
  const [settlementReferenceNo, setSettlementReferenceNo] = useState('');
  const [settlementDate, setSettlementDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [authorizedBy, setAuthorizedBy] = useState(() => currentStaff.name || 'Business Owner');
  const [manualTransferConfirmed, setManualTransferConfirmed] = useState(false);
  const [returnNotes, setReturnNotes] = useState('');
  const [confirmationChecked, setConfirmationChecked] = useState(false);
  const [draftIdempotencyKey, setDraftIdempotencyKey] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [postedReturn, setPostedReturn] = useState<SalesReturn | null>(null);
  const [postedWarnings, setPostedWarnings] = useState<string[]>([]);
  const [invoiceAttachments, setInvoiceAttachments] = useState<StorageFileMetadata[]>([]);

  useEffect(() => {
    if (!liveInvoice?.id || !business?.id) {
      setInvoiceAttachments([]);
      return;
    }
    let cancelled = false;
    fetchCompanyFilesFromServer({
      companyId: business.id,
      category: 'invoice_pdf',
      recordId: liveInvoice.id,
    })
      .then((files) => {
        if (!cancelled) setInvoiceAttachments(files);
      })
      .catch(() => {
        if (!cancelled) setInvoiceAttachments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [liveInvoice?.id, business?.id]);

  // RBAC capabilities
  const actorContext = useMemo(
    () => ({
      staffId: currentStaff.id,
      staffName: currentStaff.name,
      role: currentStaff.role,
      roles: currentStaff.roles,
      isOwner: isCurrentStaffOwner || Boolean(currentStaff.isOwner),
      canCreateReturn: isCurrentStaffOwner || hasPermission('returns', 'create'),
      canRefundOrApprove:
        isCurrentStaffOwner ||
        hasPermission('returns', 'approve') ||
        hasPermission('returns', 'create'),
    }),
    [currentStaff, isCurrentStaffOwner, hasPermission]
  );

  const canCreateReturn = canRoleCreateSalesReturn(actorContext);
  const canProcessDirectRefund = canRoleProcessDirectRefund(actorContext);

  // Animate open on mount/invoice change
  useEffect(() => {
    if (!invoiceId) {
      setIsVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setIsVisible(true));
    setMode(initialMode);
    setShowDiscardConfirm(false);
    setSubmitError(null);
    setPostedReturn(null);
    setPostedWarnings([]);
    setExpandedReturnId(null);
    return () => cancelAnimationFrame(raf);
  }, [invoiceId, initialMode]);

  // Initialize return drafts cleanly when entering return mode
  const initializeReturnWorkflow = useCallback(() => {
    if (!liveInvoice || !returnSummary) return;
    const nextDrafts: Record<string, LineReturnDraft> = {};
    returnSummary.itemRows.forEach((row) => {
      nextDrafts[row.lineKey] = {
        selected: false,
        returnQty: row.returnableQty > 0 ? 1 : 0,
        returnReason: 'Customer Changed Mind',
        returnReasonNote: '',
        productCondition: 'unopened',
        stockDisposition: 'restock_saleable',
      };
    });
    setLineDrafts(nextDrafts);
    // Smart default settlement method based on invoice payment state
    if (returnSummary.currentOutstandingBalance > 0.01) {
      setSettlementMethod('credit_note');
    } else if (canProcessDirectRefund) {
      setSettlementMethod('cash_refund');
    } else {
      setSettlementMethod('credit_note');
    }
    setSettlementReferenceNo('');
    setSettlementDate(new Date().toISOString().split('T')[0]);
    setAuthorizedBy(currentStaff.name || 'Business Owner');
    setManualTransferConfirmed(false);
    setReturnNotes('');
    setConfirmationChecked(false);
    setSubmitError(null);
    setDraftIdempotencyKey(
      `sret_${business.id}_${liveInvoice.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    );
    setMode('return_select');
  }, [liveInvoice, returnSummary, canProcessDirectRefund, currentStaff.name, business.id]);

  // Check if user has unsaved edits inside the Sales Return flow
  const hasUnsavedReturnEdits = useMemo(() => {
    if (mode !== 'return_select' && mode !== 'return_confirm') return false;
    const anySelected = Object.values(lineDrafts).some((d) => d.selected);
    return anySelected || returnNotes.trim().length > 0 || settlementReferenceNo.trim().length > 0;
  }, [mode, lineDrafts, returnNotes, settlementReferenceNo]);

  const requestClose = useCallback(() => {
    if (isSubmitting) return;
    if (hasUnsavedReturnEdits) {
      setShowDiscardConfirm(true);
      return;
    }
    setIsVisible(false);
    setTimeout(() => onClose(), 160);
  }, [isSubmitting, hasUnsavedReturnEdits, onClose]);

  const forceClose = useCallback(() => {
    setShowDiscardConfirm(false);
    setIsVisible(false);
    setTimeout(() => onClose(), 160);
  }, [onClose]);

  // Escape key support (safe against unsaved changes)
  useEffect(() => {
    if (!invoiceId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [invoiceId, requestClose]);

  // Build selected requested lines array
  const requestedLines: RequestedReturnLineInput[] = useMemo(() => {
    if (!returnSummary) return [];
    const list: RequestedReturnLineInput[] = [];
    returnSummary.itemRows.forEach((row) => {
      const draft = lineDrafts[row.lineKey];
      if (!draft || !draft.selected || row.returnableQty <= 0) return;
      list.push({
        lineKey: row.lineKey,
        productId: row.item.productId,
        returnQty: draft.returnQty,
        returnReason: draft.returnReason,
        returnReasonNote: draft.returnReasonNote,
        productCondition: draft.productCondition,
        stockDisposition: draft.stockDisposition,
      });
    });
    return list;
  }, [returnSummary, lineDrafts]);

  const settlementInput = useMemo(
    () => ({
      settlementMethod,
      settlementReferenceNo: settlementReferenceNo.trim() || undefined,
      settlementDate,
      authorizedBy: authorizedBy.trim() || currentStaff.name,
      manualTransferConfirmed,
    }),
    [settlementMethod, settlementReferenceNo, settlementDate, authorizedBy, currentStaff.name, manualTransferConfirmed]
  );

  // Live return calculation preview
  const liveBreakdown = useMemo(() => {
    if (!liveInvoice || requestedLines.length === 0) return null;
    return calculateSalesReturnBreakdown(liveInvoice, salesReturns, requestedLines, settlementInput);
  }, [liveInvoice, salesReturns, requestedLines, settlementInput]);

  // Live validation check
  const liveValidation = useMemo(() => {
    if (!liveInvoice) return { valid: false, errors: ['Invoice not loaded'] };
    return validateSalesReturnRequest({
      businessId: business.id,
      invoice: liveInvoice,
      existingReturns: salesReturns.filter((r) => r.invoiceId === liveInvoice.id),
      requestedLines,
      settlement: settlementInput,
      actor: actorContext,
      idempotencyKey: draftIdempotencyKey || undefined,
    });
  }, [business.id, liveInvoice, salesReturns, requestedLines, settlementInput, actorContext, draftIdempotencyKey]);

  const updateLineDraft = (lineKey: string, patch: Partial<LineReturnDraft>) => {
    setLineDrafts((prev) => {
      const current = prev[lineKey] || {
        selected: false,
        returnQty: 1,
        returnReason: 'Customer Changed Mind' as SalesReturnReasonCode,
        returnReasonNote: '',
        productCondition: 'unopened' as ReturnedProductCondition,
        stockDisposition: 'restock_saleable' as ReturnStockDisposition,
      };
      const merged = { ...current, ...patch };
      // Safety rule: switching condition to damaged/defective auto-switches disposition to non-saleable
      if (
        patch.productCondition &&
        (patch.productCondition === 'damaged' || patch.productCondition === 'defective') &&
        merged.stockDisposition === 'restock_saleable'
      ) {
        merged.stockDisposition = 'damaged_non_saleable';
      }
      return { ...prev, [lineKey]: merged };
    });
    setSubmitError(null);
  };

  const handleSelectAllEligible = () => {
    if (!returnSummary) return;
    setLineDrafts((prev) => {
      const next = { ...prev };
      returnSummary.itemRows.forEach((row) => {
        if (row.returnableQty > 0) {
          const cur = next[row.lineKey] || {
            selected: true,
            returnQty: row.returnableQty,
            returnReason: 'Customer Changed Mind' as SalesReturnReasonCode,
            returnReasonNote: '',
            productCondition: 'unopened' as ReturnedProductCondition,
            stockDisposition: 'restock_saleable' as ReturnStockDisposition,
          };
          next[row.lineKey] = {
            ...cur,
            selected: true,
            returnQty: row.returnableQty,
          };
        }
      });
      return next;
    });
    setSubmitError(null);
  };

  const handleClearAllSelected = () => {
    setLineDrafts((prev) => {
      const next: Record<string, LineReturnDraft> = {};
      Object.entries(prev).forEach(([k, v]) => {
        next[k] = { ...v, selected: false };
      });
      return next;
    });
    setSubmitError(null);
  };

  const handleProceedToConfirm = () => {
    if (!liveValidation.valid) {
      setSubmitError(liveValidation.errors[0] || 'Please fix the highlighted return details.');
      return;
    }
    setSubmitError(null);
    setConfirmationChecked(false);
    setMode('return_confirm');
  };

  const handleConfirmSalesReturn = async () => {
    if (!liveInvoice || isSubmitting) return;
    if (!confirmationChecked) {
      setSubmitError('Please check the physical verification confirmation box before posting.');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const result = await submitSalesReturn({
        invoiceId: liveInvoice.id,
        requestedLines,
        settlement: settlementInput,
        notes: returnNotes.trim() || undefined,
        idempotencyKey: draftIdempotencyKey,
      });

      if (!result.success || !result.salesReturn) {
        setSubmitError(result.error || 'Could not post sales return. Please verify quantities and retry.');
        return;
      }

      setPostedReturn(result.salesReturn);
      setPostedWarnings(result.warnings || []);
      setMode('return_success');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!invoiceId || !liveInvoice || !returnSummary) return null;

  const getInvoiceStatusStyle = (status: string) => {
    switch (status) {
      case 'Paid':
        return 'bg-[#16A34A]/12 text-[#16A34A] border-[#16A34A]/25';
      case 'Partially Paid':
        return 'bg-[#F59E0B]/12 text-[#D97706] border-[#F59E0B]/25';
      case 'Unpaid':
        return 'bg-[#DC2626]/12 text-[#DC2626] border-[#DC2626]/25';
      case 'Partially Returned':
        return 'bg-[#0984E3]/12 text-[#0984E3] border-[#0984E3]/25';
      case 'Fully Returned':
        return 'bg-slate-800/10 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200 border-slate-300 dark:border-slate-600';
      case 'Cancelled':
        return 'bg-rose-500/12 text-rose-600 border-rose-500/25';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const getSettlementStatusBadge = (status?: string) => {
    switch (status) {
      case 'completed':
        return { label: 'Refund Completed', cls: 'bg-[#16A34A]/12 text-[#16A34A]' };
      case 'adjusted_against_due':
        return { label: 'Adjusted Against Due', cls: 'bg-[#0984E3]/12 text-[#0984E3]' };
      case 'credited':
        return { label: 'Credited to Customer', cls: 'bg-[#00CEC9]/15 text-teal-700 dark:text-teal-300' };
      case 'pending':
      default:
        return { label: 'Refund Pending', cls: 'bg-[#F59E0B]/15 text-[#D97706]' };
    }
  };

  const displayPhone = liveInvoice.customerPhone || linkedCustomer?.phone || '';
  const displayEmail = liveInvoice.customerEmail || linkedCustomer?.email || '';
  const displayBillingAddr = liveInvoice.customerAddress || linkedCustomer?.address || '';
  const displayShippingAddr =
    liveInvoice.shippingAddress && liveInvoice.shippingAddress !== displayBillingAddr
      ? liveInvoice.shippingAddress
      : '';
  const displayGstin = liveInvoice.customerGstin || linkedCustomer?.gstin || '';

  const itemDiscountTotal =
    typeof liveInvoice.itemDiscountTotal === 'number'
      ? liveInvoice.itemDiscountTotal
      : liveInvoice.items.reduce((s, it) => s + (Number(it.discountAmount) || 0), 0);
  const additionalDiscountTotal = Math.max(
    0,
    (Number(liveInvoice.billDiscountAmount) || 0) + (Number(liveInvoice.couponDiscount) || 0) ||
      Math.max(0, (Number(liveInvoice.discount) || 0) - itemDiscountTotal)
  );

  const invoiceTypeLabel =
    liveInvoice.invoiceType === 'tax_invoice'
      ? 'Tax Invoice (GST)'
      : liveInvoice.invoiceType === 'bill_of_supply'
      ? 'Bill of Supply'
      : liveInvoice.invoiceType === 'commercial_invoice'
      ? 'Commercial Invoice'
      : liveInvoice.invoiceType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${liveInvoice.invoiceNo} Details`}
    >
      {/* Translucent backdrop keeping Ledger visible on desktop */}
      <div
        onClick={requestClose}
        className={`fixed inset-0 bg-[#1E272E]/35 backdrop-blur-[1px] transition-opacity duration-200 ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Right-Side Drawer Panel: 55-60% desktop, responsive tablet, full-screen mobile */}
      <div
        className={`relative z-10 flex flex-col w-full sm:w-[88%] md:w-[74%] lg:w-[58%] xl:w-[56%] max-w-4xl h-full bg-[#F5F6FA] dark:bg-slate-950 border-l border-[#E2E8F0] dark:border-slate-800 shadow-2xl transform transition-transform duration-200 ease-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Sticky Drawer Header */}
        <div className="shrink-0 bg-white dark:bg-slate-900 border-b border-[#E2E8F0] dark:border-slate-800 px-4 sm:px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex items-start gap-3">
              {(mode === 'return_select' || mode === 'return_confirm') && (
                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'return_confirm') {
                      setMode('return_select');
                      setSubmitError(null);
                    } else if (hasUnsavedReturnEdits) {
                      setShowDiscardConfirm(true);
                    } else {
                      setMode('details');
                    }
                  }}
                  disabled={isSubmitting}
                  className="mt-0.5 p-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                  title="Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1E272E] dark:text-white font-mono tracking-tight">
                    {mode === 'details'
                      ? liveInvoice.invoiceNo
                      : mode === 'return_select'
                      ? `Sales Return • ${liveInvoice.invoiceNo}`
                      : mode === 'return_confirm'
                      ? `Confirm Sales Return • ${liveInvoice.invoiceNo}`
                      : `Return Posted • ${postedReturn?.returnNumber || liveInvoice.invoiceNo}`}
                  </h2>

                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${getInvoiceStatusStyle(
                      returnSummary.computedInvoiceStatus
                    )}`}
                  >
                    {returnSummary.computedInvoiceStatus}
                  </span>

                  {returnSummary.computedPaymentStatus !== returnSummary.computedInvoiceStatus && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700">
                      Payment: {returnSummary.computedPaymentStatus}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-[#1E272E] dark:text-slate-200 truncate max-w-[240px]">
                    {liveInvoice.customerName}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {formatDate(liveInvoice.invoiceDate)}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="font-mono text-[11px] text-slate-500">{returnSummary.financialYear}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={requestClose}
              disabled={isSubmitting}
              className="p-2 rounded-lg text-slate-500 hover:text-[#1E272E] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
              aria-label="Close drawer"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Unsaved Changes Guard Banner */}
          {showDiscardConfirm && (
            <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200 font-medium">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>You have unsaved sales return selections. Discard changes?</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDiscardConfirm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  onClick={forceClose}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#DC2626] hover:bg-red-700 text-white cursor-pointer"
                >
                  Discard &amp; Close
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {/* ================================================================ */}
          {/* MODE 1: COMPLETE INVOICE DETAILS                                 */}
          {/* ================================================================ */}
          {mode === 'details' && (
            <>
              {/* 1. Customer & Invoice Information Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Customer Info Card */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#0984E3]" /> Customer Information
                    </span>
                    {displayGstin && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3]">
                        B2B GST
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <p className="font-bold text-sm text-[#1E272E] dark:text-white">
                      {liveInvoice.customerName}
                    </p>
                    {displayPhone && (
                      <p className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5 font-mono">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {displayPhone}
                      </p>
                    )}
                    {displayEmail && (
                      <p className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {displayEmail}
                      </p>
                    )}
                    {displayBillingAddr && (
                      <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>
                          <span className="text-[10px] uppercase font-semibold text-slate-400 mr-1">
                            Billing:
                          </span>
                          {displayBillingAddr}
                        </span>
                      </p>
                    )}
                    {displayShippingAddr && (
                      <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>
                          <span className="text-[10px] uppercase font-semibold text-slate-400 mr-1">
                            Shipping:
                          </span>
                          {displayShippingAddr}
                        </span>
                      </p>
                    )}
                    {displayGstin && (
                      <p className="text-slate-700 dark:text-slate-200 font-mono text-[11px] pt-1">
                        <span className="text-slate-400 font-sans mr-1">GSTIN:</span>
                        {displayGstin}
                      </p>
                    )}
                  </div>
                </div>

                {/* Invoice Metadata Card */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#0984E3]" /> Invoice Details
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {liveInvoice.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'}
                    </span>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                      <dt className="text-[10px] text-slate-400 uppercase font-semibold">Invoice #</dt>
                      <dd className="font-mono font-bold text-[#1E272E] dark:text-white">{liveInvoice.invoiceNo}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400 uppercase font-semibold">Invoice Date</dt>
                      <dd className="font-medium text-[#1E272E] dark:text-slate-200">
                        {formatDate(liveInvoice.invoiceDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400 uppercase font-semibold">Invoice Type</dt>
                      <dd className="font-medium text-slate-700 dark:text-slate-200">{invoiceTypeLabel}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400 uppercase font-semibold">Payment Mode</dt>
                      <dd className="font-semibold text-slate-700 dark:text-slate-200 uppercase">
                        {liveInvoice.paymentMethod.replace(/_/g, ' ')}
                      </dd>
                    </div>
                    {liveInvoice.dueDate && (
                      <div>
                        <dt className="text-[10px] text-slate-400 uppercase font-semibold">Due Date</dt>
                        <dd className="font-medium text-slate-700 dark:text-slate-200">
                          {formatDate(liveInvoice.dueDate)}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-[10px] text-slate-400 uppercase font-semibold">Financial Year</dt>
                      <dd className="font-mono font-medium text-slate-700 dark:text-slate-200">
                        {returnSummary.financialYear}
                      </dd>
                    </div>
                    {invoiceBranch && (
                      <div className="col-span-2">
                        <dt className="text-[10px] text-slate-400 uppercase font-semibold">Branch</dt>
                        <dd className="font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-[#0984E3]" />
                          <span className="font-mono font-bold">{invoiceBranch.branchCode}</span>
                          <span>— {invoiceBranch.branchName}</span>
                        </dd>
                      </div>
                    )}
                    {liveInvoice.createdByName && (
                      <div className="col-span-2">
                        <dt className="text-[10px] text-slate-400 uppercase font-semibold">Created By</dt>
                        <dd className="font-medium text-slate-700 dark:text-slate-200">{liveInvoice.createdByName}</dd>
                      </div>
                    )}
                  </dl>
                  {liveInvoice.notes && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Notes</span>
                      {liveInvoice.notes}
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Products Sold Section */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#0984E3]" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E272E] dark:text-white">
                      Products Sold ({returnSummary.itemRows.length})
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold tabular-nums">
                    <span className="text-slate-500">Sold: {returnSummary.totalSoldQty}</span>
                    {returnSummary.totalReturnedQty > 0 && (
                      <span className="text-[#D97706]">Returned: {returnSummary.totalReturnedQty}</span>
                    )}
                    <span className="text-[#16A34A]">Returnable: {returnSummary.totalReturnableQty}</span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-[#F5F6FA] dark:bg-slate-800/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                        <th className="py-2.5 px-3 min-w-[180px]">Product</th>
                        <th className="py-2.5 px-2 text-right">Sold</th>
                        <th className="py-2.5 px-2 text-right">Price</th>
                        <th className="py-2.5 px-2 text-right">Disc.</th>
                        <th className="py-2.5 px-2 text-right">GST</th>
                        <th className="py-2.5 px-2 text-right">Total</th>
                        <th className="py-2.5 px-2 text-center">Returned</th>
                        <th className="py-2.5 px-3 text-center">Returnable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                      {returnSummary.itemRows.map((row) => {
                        const catalogProd = products.find((p) => p.id === row.item.productId);
                        const taxAmt =
                          (Number(row.item.cgstAmount) || 0) +
                          (Number(row.item.sgstAmount) || 0) +
                          (Number(row.item.igstAmount) || 0);
                        return (
                          <tr
                            key={row.lineKey}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition"
                          >
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5">
                                {catalogProd?.images?.[0] ? (
                                  <img
                                    src={catalogProd.images[0]}
                                    alt={row.item.productName}
                                    className="w-9 h-9 rounded-lg object-cover border border-[#E2E8F0] dark:border-slate-700 shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-[11px] font-bold text-[#0984E3] shrink-0">
                                    {row.item.productName.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#1E272E] dark:text-white leading-snug">
                                    {row.item.productName}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-slate-400 font-mono">
                                    {(row.item.sku || catalogProd?.sku) && (
                                      <span>SKU: {row.item.sku || catalogProd?.sku}</span>
                                    )}
                                    {(row.item.hsn || catalogProd?.hsnCode) && (
                                      <span>HSN: {row.item.hsn || catalogProd?.hsnCode}</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right font-semibold text-[#1E272E] dark:text-slate-200 whitespace-nowrap">
                              {row.soldQty}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                {row.item.unit || 'PCS'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                              {formatCurrency(row.item.price)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-slate-500">
                              {row.item.discountAmount > 0
                                ? `-${formatCurrency(row.item.discountAmount)}`
                                : '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono">
                              <span className="block text-slate-700 dark:text-slate-300">
                                {formatCurrency(taxAmt)}
                              </span>
                              <span className="text-[10px] text-slate-400">{row.item.gstRate}%</span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-bold text-[#1E272E] dark:text-white">
                              {formatCurrency(row.item.total)}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              {row.alreadyReturnedQty > 0 ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/12 text-[#D97706] font-mono font-bold text-[11px]">
                                  {row.alreadyReturnedQty}
                                </span>
                              ) : (
                                <span className="text-slate-400 font-mono">0</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {row.returnableQty > 0 ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#16A34A]/12 text-[#16A34A] font-mono font-bold text-[11px]">
                                  {row.returnableQty}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 font-mono font-semibold text-[10px]">
                                  0
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3. Invoice Financial Summary (Strictly Original Stored Values + Return Ledger Impact) */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-2">
                  Invoice Financial Summary
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs tabular-nums">
                  {/* Left: Original Tax & Bill Breakdown */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Subtotal (Gross)</span>
                      <span className="font-mono font-medium">{formatCurrency(liveInvoice.subtotal)}</span>
                    </div>
                    {itemDiscountTotal > 0 && (
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Item-wise Discount</span>
                        <span className="font-mono text-[#16A34A]">-{formatCurrency(itemDiscountTotal)}</span>
                      </div>
                    )}
                    {additionalDiscountTotal > 0 && (
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Additional / Bill Discount</span>
                        <span className="font-mono text-[#16A34A]">
                          -{formatCurrency(additionalDiscountTotal)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-700 dark:text-slate-200 font-semibold pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span>Taxable Amount</span>
                      <span className="font-mono">{formatCurrency(liveInvoice.taxableAmount)}</span>
                    </div>
                    {liveInvoice.isInterState ? (
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>IGST</span>
                        <span className="font-mono">{formatCurrency(liveInvoice.igstAmount)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>CGST</span>
                          <span className="font-mono">{formatCurrency(liveInvoice.cgstAmount)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>SGST</span>
                          <span className="font-mono">{formatCurrency(liveInvoice.sgstAmount)}</span>
                        </div>
                      </>
                    )}
                    {Math.abs(liveInvoice.roundOff || 0) > 0.001 && (
                      <div className="flex justify-between text-slate-500">
                        <span>Round Off</span>
                        <span className="font-mono">
                          {liveInvoice.roundOff > 0 ? '+' : ''}
                          {formatCurrency(liveInvoice.roundOff)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-extrabold text-[#1E272E] dark:text-white pt-1.5 border-t border-[#E2E8F0] dark:border-slate-700">
                      <span>Grand Total (Original)</span>
                      <span className="font-mono">{formatCurrency(liveInvoice.grandTotal)}</span>
                    </div>
                  </div>

                  {/* Right: Payments, Returns & Net Balance */}
                  <div className="bg-[#F5F6FA] dark:bg-slate-800/50 rounded-xl p-3.5 space-y-2 border border-[#E2E8F0] dark:border-slate-800">
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Total Paid</span>
                      <span className="font-mono font-bold text-[#16A34A]">
                        {formatCurrency(liveInvoice.amountPaid)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Total Returned</span>
                      <span
                        className={`font-mono font-bold ${
                          returnSummary.totalReturnedAmount > 0 ? 'text-[#D97706]' : 'text-slate-400'
                        }`}
                      >
                        {returnSummary.totalReturnedAmount > 0
                          ? `-${formatCurrency(returnSummary.totalReturnedAmount)}`
                          : formatCurrency(0)}
                      </span>
                    </div>
                    {returnSummary.totalCashRefunded > 0 && (
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>Refunded to Customer</span>
                        <span className="font-mono">{formatCurrency(returnSummary.totalCashRefunded)}</span>
                      </div>
                    )}
                    {returnSummary.totalCreditNoteIssued > 0 && (
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>Customer Credit Issued</span>
                        <span className="font-mono">{formatCurrency(returnSummary.totalCreditNoteIssued)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Total Outstanding</span>
                      <span className="font-mono font-semibold">
                        {formatCurrency(returnSummary.currentOutstandingBalance)}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline pt-2 border-t border-[#E2E8F0] dark:border-slate-700">
                      <span className="font-bold text-[#1E272E] dark:text-white">
                        Net Payable / Balance
                      </span>
                      <span
                        className={`text-base font-black font-mono ${
                          returnSummary.netPayableOrRemaining > 0.01
                            ? 'text-[#DC2626]'
                            : 'text-[#16A34A]'
                        }`}
                      >
                        {formatCurrency(returnSummary.netPayableOrRemaining)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Sales Return History Section */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E272E] dark:text-white flex items-center gap-2">
                    <History className="w-4 h-4 text-[#0984E3]" />
                    Sales Return History ({returnSummary.linkedReturns.length})
                  </h3>
                  {returnSummary.totalReturnedAmount > 0 && (
                    <span className="text-xs font-mono font-bold text-[#D97706]">
                      Total Returned: {formatCurrency(returnSummary.totalReturnedAmount)}
                    </span>
                  )}
                </div>

                {returnSummary.linkedReturns.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-400">
                    No sales returns have been recorded against this invoice.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {returnSummary.linkedReturns.map((ret) => {
                      const isExpanded = expandedReturnId === ret.id;
                      const qtySum = ret.items.reduce((s, it) => s + (Number(it.returnQty) || 0), 0);
                      const settleBadge = getSettlementStatusBadge(ret.settlementStatus);
                      return (
                        <div key={ret.id} className="p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono font-bold text-xs text-[#0984E3]">
                                  {ret.returnNumber || ret.id.toUpperCase()}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {formatDate(ret.date || ret.createdAt)}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${settleBadge.cls}`}
                                >
                                  {settleBadge.label}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300">
                                {ret.items.length} product{ret.items.length === 1 ? '' : 's'} ({qtySum}{' '}
                                unit{qtySum === 1 ? '' : 's'}) • {ret.reason}
                              </p>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="font-mono font-extrabold text-sm text-[#1E272E] dark:text-white">
                                {formatCurrency(ret.totalRefund)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setExpandedReturnId(isExpanded ? null : ret.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <span>{isExpanded ? 'Hide' : 'View Details'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="rounded-xl bg-[#F5F6FA] dark:bg-slate-800/50 border border-[#E2E8F0] dark:border-slate-700 p-3.5 space-y-3 text-xs">
                              <div className="overflow-x-auto">
                                <table className="w-full text-[11px] text-left">
                                  <thead>
                                    <tr className="text-slate-400 uppercase text-[10px] border-b border-[#E2E8F0] dark:border-slate-700">
                                      <th className="py-1.5 pr-2">Product</th>
                                      <th className="py-1.5 px-2 text-center">Qty</th>
                                      <th className="py-1.5 px-2">Condition &amp; Stock</th>
                                      <th className="py-1.5 px-2">Reason</th>
                                      <th className="py-1.5 pl-2 text-right">Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70 tabular-nums">
                                    {ret.items.map((rit, rIdx) => (
                                      <tr key={`${ret.id}_${rIdx}`}>
                                        <td className="py-2 pr-2 font-semibold text-[#1E272E] dark:text-white">
                                          {rit.productName}
                                        </td>
                                        <td className="py-2 px-2 text-center font-mono font-bold">
                                          {rit.returnQty}
                                        </td>
                                        <td className="py-2 px-2">
                                          <span className="capitalize text-slate-700 dark:text-slate-200">
                                            {rit.productCondition || 'Standard'}
                                          </span>
                                          <span className="block text-[10px] text-slate-400">
                                            {rit.stockDisposition === 'damaged_non_saleable'
                                              ? 'Damaged / Non-Saleable (Not Restocked)'
                                              : rit.stockDisposition === 'no_restock_audit_only'
                                              ? 'Audit Only (Not Restocked)'
                                              : 'Restocked to Saleable Inventory'}
                                          </span>
                                        </td>
                                        <td className="py-2 px-2 text-slate-600 dark:text-slate-300">
                                          {rit.returnReason || ret.reason}
                                          {rit.returnReasonNote && (
                                            <span className="block text-[10px] text-slate-400">
                                              “{rit.returnReasonNote}”
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2 pl-2 text-right font-mono font-bold text-[#1E272E] dark:text-white">
                                          {formatCurrency(rit.total)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-700 text-[11px] tabular-nums">
                                <div>
                                  <span className="text-slate-400 block">Taxable</span>
                                  <span className="font-mono font-bold">
                                    {formatCurrency(ret.totalTaxableAmount ?? ret.totalRefund)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block">GST Reversed</span>
                                  <span className="font-mono font-bold">
                                    {formatCurrency(
                                      ret.totalTaxAmount ??
                                        (ret.cgstAmount || 0) + (ret.sgstAmount || 0) + (ret.igstAmount || 0)
                                    )}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block">Settlement Mode</span>
                                  <span className="font-semibold capitalize">
                                    {(ret.settlementMethod || ret.refundMethod).replace(/_/g, ' ')}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block">Processed By</span>
                                  <span className="font-semibold">
                                    {ret.createdByName || ret.authorizedBy || 'Staff'}
                                  </span>
                                </div>
                              </div>

                              {(ret.settlementReferenceNo || ret.branchCode || ret.notes) && (
                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
                                  {ret.branchCode && (
                                    <span>
                                      Branch: <strong>{ret.branchCode}</strong>
                                      {ret.branchName ? ` – ${ret.branchName}` : ''}
                                    </span>
                                  )}
                                  {ret.settlementReferenceNo && (
                                    <span>
                                      Ref #: <strong className="font-mono">{ret.settlementReferenceNo}</strong>
                                    </span>
                                  )}
                                  {ret.notes && <span>Notes: {ret.notes}</span>}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Invoice PDF & Signed Document Attachments (Firebase Storage) */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4">
                <FirebaseFileUploader
                  label="Invoice PDF & Supporting Documents"
                  category="invoice_pdf"
                  companyId={business.id}
                  userId={currentStaff.id || 'usr_01'}
                  uploadedBy={currentStaff.name || 'Business Owner'}
                  recordId={liveInvoice.id}
                  branchId={invoiceBranch?.branchId || activeBranch.branchId}
                  files={invoiceAttachments}
                  onFilesChange={setInvoiceAttachments}
                  maxFiles={6}
                  compact={true}
                  helperText="Store signed tax invoice PDFs, delivery challans, e-Way bills, or proof of delivery (PDF, JPG, PNG • max 20MB). Deleting accounting files requires an audit reason."
                />
              </div>
            </>
          )}

          {/* ================================================================ */}
          {/* MODE 2: PRODUCT-WISE SALES RETURN SELECTION                      */}
          {/* ================================================================ */}
          {mode === 'return_select' && (
            <>
              {/* Original Invoice Reference Strip */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#0984E3]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-extrabold text-[#0984E3]">{liveInvoice.invoiceNo}</span>
                    <span className="text-slate-400">•</span>
                    <span className="font-semibold text-[#1E272E] dark:text-white">
                      {liveInvoice.customerName}
                    </span>
                    {displayPhone && (
                      <span className="text-slate-500 font-mono text-[11px]">({displayPhone})</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-slate-500">
                    <span>Date: {formatDate(liveInvoice.invoiceDate)}</span>
                    <span>Original Total: {formatCurrency(liveInvoice.grandTotal)}</span>
                    <span>
                      Branch:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {invoiceBranch?.branchCode || activeBranch.branchCode} –{' '}
                        {invoiceBranch?.branchName || activeBranch.branchName}
                      </strong>
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700">
                  Original Invoice Prices Locked
                </span>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start gap-2 text-xs text-[#DC2626] dark:text-red-300 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Product Selection Section */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E272E] dark:text-white">
                      Select Products &amp; Return Quantities
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Select individual items for full or partial return. Already returned items are excluded.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllEligible}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#0984E3]/10 text-[#0984E3] hover:bg-[#0984E3]/20 transition cursor-pointer"
                    >
                      Select All Eligible
                    </button>
                    {requestedLines.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllSelected}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {returnSummary.itemRows.map((row) => {
                    const draft = lineDrafts[row.lineKey] || {
                      selected: false,
                      returnQty: row.returnableQty > 0 ? 1 : 0,
                      returnReason: 'Customer Changed Mind' as SalesReturnReasonCode,
                      returnReasonNote: '',
                      productCondition: 'unopened' as ReturnedProductCondition,
                      stockDisposition: 'restock_saleable' as ReturnStockDisposition,
                    };
                    const isEligible = row.returnableQty > 0;
                    const catalogProd = products.find((p) => p.id === row.item.productId);
                    const calcItem = liveBreakdown?.items.find(
                      (ci) => ci.originalInvoiceItemId === row.lineKey
                    );

                    return (
                      <div
                        key={row.lineKey}
                        className={`p-4 transition ${
                          !isEligible
                            ? 'bg-slate-50/70 dark:bg-slate-900/40 opacity-65'
                            : draft.selected
                            ? 'bg-[#0984E3]/[0.03] dark:bg-[#0984E3]/[0.07]'
                            : ''
                        }`}
                      >
                        {/* Main Product Row */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <label className="flex items-start gap-3 min-w-[220px] flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={!isEligible}
                              checked={draft.selected && isEligible}
                              onChange={(e) =>
                                updateLineDraft(row.lineKey, {
                                  selected: e.target.checked,
                                  returnQty:
                                    e.target.checked && draft.returnQty <= 0
                                      ? Math.min(1, row.returnableQty)
                                      : draft.returnQty,
                                })
                              }
                              className="mt-1 w-4 h-4 rounded border-slate-300 text-[#0984E3] focus:ring-[#0984E3] disabled:opacity-40 cursor-pointer"
                            />
                            <div className="flex items-center gap-2.5 min-w-0">
                              {catalogProd?.images?.[0] ? (
                                <img
                                  src={catalogProd.images[0]}
                                  alt={row.item.productName}
                                  className="w-9 h-9 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-[11px] font-bold text-[#0984E3] shrink-0">
                                  {row.item.productName.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#1E272E] dark:text-white leading-snug">
                                  {row.item.productName}
                                </p>
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 tabular-nums mt-0.5">
                                  <span>
                                    Rate: <strong className="font-mono">{formatCurrency(row.item.price)}</strong>
                                  </span>
                                  <span>GST: {row.item.gstRate}%</span>
                                  {row.item.discountAmount > 0 && (
                                    <span className="text-[#16A34A]">
                                      Orig. Disc: {formatCurrency(row.item.discountAmount)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-semibold tabular-nums">
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    Sold: {row.soldQty}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-[#D97706]">
                                    Prev. Returned: {row.alreadyReturnedQty}
                                  </span>
                                  {isEligible ? (
                                    <span className="px-1.5 py-0.5 rounded bg-[#16A34A]/12 text-[#16A34A]">
                                      Remaining Returnable: {row.returnableQty}
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                      Fully Returned (0 Remaining)
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </label>

                          {/* Return Qty Stepper & Estimated Line Total */}
                          <div className="flex items-center gap-3 shrink-0">
                            {isEligible && (
                              <div className="flex items-center border border-[#E2E8F0] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 overflow-hidden">
                                <button
                                  type="button"
                                  disabled={!draft.selected || draft.returnQty <= 1}
                                  onClick={() =>
                                    updateLineDraft(row.lineKey, {
                                      returnQty: Math.max(1, draft.returnQty - 1),
                                    })
                                  }
                                  className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                                  aria-label="Decrease return quantity"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={row.returnableQty}
                                  disabled={!draft.selected}
                                  value={draft.selected ? draft.returnQty : 0}
                                  onChange={(e) => {
                                    const parsed = parseInt(e.target.value, 10);
                                    const clamped = Number.isFinite(parsed)
                                      ? Math.min(row.returnableQty, Math.max(1, parsed))
                                      : 1;
                                    updateLineDraft(row.lineKey, { returnQty: clamped });
                                  }}
                                  className="w-12 text-center text-xs font-mono font-bold text-[#1E272E] dark:text-white bg-transparent outline-none disabled:text-slate-400"
                                />
                                <button
                                  type="button"
                                  disabled={!draft.selected || draft.returnQty >= row.returnableQty}
                                  onClick={() =>
                                    updateLineDraft(row.lineKey, {
                                      returnQty: Math.min(row.returnableQty, draft.returnQty + 1),
                                    })
                                  }
                                  className="px-2 py-1.5 text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                                  aria-label="Increase return quantity"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            <div className="text-right min-w-[82px] tabular-nums">
                              <span className="text-[10px] text-slate-400 block">Est. Return</span>
                              <span
                                className={`font-mono text-xs font-extrabold ${
                                  draft.selected && calcItem
                                    ? 'text-[#0984E3]'
                                    : 'text-slate-400'
                                }`}
                              >
                                {draft.selected && calcItem
                                  ? formatCurrency(calcItem.total)
                                  : formatCurrency(0)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Per-Item Reason, Condition & Stock Disposition Controls (when selected) */}
                        {draft.selected && isEligible && (
                          <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                Return Reason *
                              </label>
                              <select
                                value={draft.returnReason}
                                onChange={(e) =>
                                  updateLineDraft(row.lineKey, {
                                    returnReason: e.target.value as SalesReturnReasonCode,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                              >
                                {SALES_RETURN_REASONS.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                Product Condition *
                              </label>
                              <select
                                value={draft.productCondition}
                                onChange={(e) =>
                                  updateLineDraft(row.lineKey, {
                                    productCondition: e.target.value as ReturnedProductCondition,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                              >
                                {RETURN_PRODUCT_CONDITIONS.map((c) => (
                                  <option key={c.value} value={c.value}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                Stock Disposition *
                              </label>
                              <select
                                value={draft.stockDisposition}
                                onChange={(e) =>
                                  updateLineDraft(row.lineKey, {
                                    stockDisposition: e.target.value as ReturnStockDisposition,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                              >
                                {RETURN_STOCK_DISPOSITIONS.map((d) => {
                                  const blockedForDamaged =
                                    (draft.productCondition === 'damaged' ||
                                      draft.productCondition === 'defective') &&
                                    d.value === 'restock_saleable';
                                  return (
                                    <option
                                      key={d.value}
                                      value={d.value}
                                      disabled={blockedForDamaged}
                                    >
                                      {d.shortLabel}
                                      {blockedForDamaged ? ' (Disabled for Damaged)' : ''}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>

                            {draft.returnReason === 'Other' && (
                              <div className="sm:col-span-3">
                                <input
                                  type="text"
                                  value={draft.returnReasonNote}
                                  onChange={(e) =>
                                    updateLineDraft(row.lineKey, {
                                      returnReasonNote: e.target.value,
                                    })
                                  }
                                  placeholder="Enter specific return reason (required for Other)..."
                                  maxLength={200}
                                  className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                                />
                              </div>
                            )}

                            {(draft.productCondition === 'damaged' ||
                              draft.productCondition === 'defective') && (
                              <div className="sm:col-span-3 flex items-center gap-1.5 text-[11px] text-[#D97706] bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800/60">
                                <Info className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  Marked {draft.productCondition}: will be logged in non-saleable damaged audit trail and will NOT increase saleable inventory.
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Settlement / Refund Options Card */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E272E] dark:text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#0984E3]" />
                    Refund &amp; Credit Settlement
                  </h3>
                  <span className="text-[11px] text-slate-500 font-mono">
                    Paid: {formatCurrency(liveInvoice.amountPaid)} • Due:{' '}
                    {formatCurrency(returnSummary.currentOutstandingBalance)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {RETURN_SETTLEMENT_OPTIONS.map((opt) => {
                    const isDirectPayout =
                      opt.value === 'cash_refund' ||
                      opt.value === 'upi_refund' ||
                      opt.value === 'bank_refund';
                    const roleRestricted = isDirectPayout && !canProcessDirectRefund;
                    const active = settlementMethod === opt.value;

                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={roleRestricted}
                        onClick={() => {
                          setSettlementMethod(opt.value);
                          setSubmitError(null);
                        }}
                        className={`text-left p-3 rounded-xl border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          active
                            ? 'border-[#0984E3] bg-[#0984E3]/[0.06] ring-1 ring-[#0984E3]/30'
                            : 'border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-[#1E272E] dark:text-white">
                            {opt.label}
                          </span>
                          {roleRestricted && <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        </div>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                          {opt.helperText}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Manual Reference & Authorization Inputs for Cash/UPI/Bank */}
                {(settlementMethod === 'cash_refund' ||
                  settlementMethod === 'upi_refund' ||
                  settlementMethod === 'bank_refund') && (
                  <div className="rounded-xl bg-[#F5F6FA] dark:bg-slate-800/50 border border-[#E2E8F0] dark:border-slate-700 p-3.5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          {settlementMethod === 'cash_refund'
                            ? 'Voucher / Receipt Ref (Optional)'
                            : 'Manual UTR / Bank Ref #'}
                        </label>
                        <input
                          type="text"
                          value={settlementReferenceNo}
                          onChange={(e) => setSettlementReferenceNo(e.target.value)}
                          placeholder={
                            settlementMethod === 'upi_refund'
                              ? 'e.g., UTR 421983746512'
                              : settlementMethod === 'bank_refund'
                              ? 'e.g., IMPS / NEFT Ref'
                              : 'e.g., CASH-VCH-01'
                          }
                          maxLength={80}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Settlement Date
                        </label>
                        <input
                          type="date"
                          value={settlementDate}
                          onChange={(e) => setSettlementDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          Authorized By
                        </label>
                        <input
                          type="text"
                          value={authorizedBy}
                          onChange={(e) => setAuthorizedBy(e.target.value)}
                          maxLength={100}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                        />
                      </div>
                    </div>

                    {(settlementMethod === 'upi_refund' || settlementMethod === 'bank_refund') && (
                      <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={manualTransferConfirmed}
                          onChange={(e) => setManualTransferConfirmed(e.target.checked)}
                          className="mt-0.5 w-3.5 h-3.5 rounded text-[#0984E3]"
                        />
                        <span>
                          <strong>Manual transfer completed:</strong> I have already sent this UPI/Bank refund externally and entered the verified reference number above. (Leave unchecked to save with <em>Refund Pending</em> status — no automated payment gateway transfer occurs.)
                        </span>
                      </label>
                    )}
                  </div>
                )}

                {/* Live Calculation & Smart Receivable Adjustment Summary */}
                {liveBreakdown && (
                  <div className="rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 p-4 space-y-2 text-xs tabular-nums">
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Returned Items Subtotal ({liveBreakdown.totalReturnQty} units)</span>
                      <span className="font-mono">{formatCurrency(liveBreakdown.subtotalBeforeDiscount)}</span>
                    </div>
                    {liveBreakdown.itemDiscountReversed > 0 && (
                      <div className="flex justify-between text-slate-500">
                        <span>Less: Original Item Discount</span>
                        <span className="font-mono">-{formatCurrency(liveBreakdown.itemDiscountReversed)}</span>
                      </div>
                    )}
                    {liveBreakdown.billDiscountReversed > 0 && (
                      <div className="flex justify-between text-slate-500">
                        <span>Less: Proportional Bill / Coupon Discount</span>
                        <span className="font-mono">-{formatCurrency(liveBreakdown.billDiscountReversed)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-200 pt-1 border-t border-slate-200 dark:border-slate-700">
                      <span>Return Taxable Value</span>
                      <span className="font-mono">{formatCurrency(liveBreakdown.totalTaxableAmount)}</span>
                    </div>
                    {liveBreakdown.isInterState ? (
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>IGST Reversal</span>
                        <span className="font-mono">{formatCurrency(liveBreakdown.igstAmount)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>CGST Reversal</span>
                          <span className="font-mono">{formatCurrency(liveBreakdown.cgstAmount)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>SGST Reversal</span>
                          <span className="font-mono">{formatCurrency(liveBreakdown.sgstAmount)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between text-sm font-black text-[#1E272E] dark:text-white pt-2 border-t border-[#E2E8F0] dark:border-slate-700">
                      <span>Total Sales Return / Credit Note Value</span>
                      <span className="font-mono text-[#0984E3]">
                        {formatCurrency(liveBreakdown.totalReturnAmount)}
                      </span>
                    </div>

                    {/* Smart Split for Unpaid / Partially Paid Invoices */}
                    {(liveBreakdown.receivableAdjustmentAmount > 0 ||
                      liveBreakdown.actualRefundAmount > 0 ||
                      liveBreakdown.creditNoteAmount > 0) && (
                      <div className="pt-2 mt-1 border-t border-dashed border-slate-300 dark:border-slate-600 space-y-1 text-[11px]">
                        {liveBreakdown.receivableAdjustmentAmount > 0 && (
                          <div className="flex justify-between text-[#0984E3] font-semibold">
                            <span>Auto-Adjusted Against Unpaid Invoice Due</span>
                            <span className="font-mono">
                              {formatCurrency(liveBreakdown.receivableAdjustmentAmount)}
                            </span>
                          </div>
                        )}
                        {liveBreakdown.actualRefundAmount > 0 && (
                          <div className="flex justify-between text-[#16A34A] font-semibold">
                            <span>
                              Direct Refund Payout ({settlementMethod.replace(/_/g, ' ').toUpperCase()})
                            </span>
                            <span className="font-mono">
                              {formatCurrency(liveBreakdown.actualRefundAmount)}
                            </span>
                          </div>
                        )}
                        {liveBreakdown.creditNoteAmount > 0 && (
                          <div className="flex justify-between text-teal-700 dark:text-teal-300 font-semibold">
                            <span>Customer Credit Balance Added</span>
                            <span className="font-mono">
                              {formatCurrency(liveBreakdown.creditNoteAmount)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {liveBreakdown.warnings.length > 0 && (
                      <div className="mt-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200 space-y-1">
                        {liveBreakdown.warnings.map((w, idx) => (
                          <p key={idx} className="flex items-start gap-1.5">
                            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#F59E0B]" />
                            <span>{w}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Optional Notes */}
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Internal Return Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={returnNotes}
                    onChange={(e) => setReturnNotes(e.target.value)}
                    placeholder="Optional inspection note, box condition, or customer remark..."
                    maxLength={350}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                  />
                </div>
              </div>
            </>
          )}

          {/* ================================================================ */}
          {/* MODE 3: FINAL CONFIRMATION STEP                                  */}
          {/* ================================================================ */}
          {mode === 'return_confirm' && liveBreakdown && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#0984E3]/40 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0984E3] uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4" />
                  Final Accounting Review — Confirm Before Posting
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Posting this Sales Return will generate a permanent Credit Note linked to{' '}
                  <strong className="font-mono">{liveInvoice.invoiceNo}</strong>, preserve the original invoice unmodified, update branch inventory strictly by disposition, and post a separate customer ledger entry.
                </p>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start gap-2 text-xs text-[#DC2626] dark:text-red-300 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Items Review Table */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F5F6FA] dark:bg-slate-800/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[11px] font-bold uppercase text-slate-500">
                  Items Being Returned ({liveBreakdown.items.length} line{liveBreakdown.items.length === 1 ? '' : 's'} • {liveBreakdown.totalReturnQty} unit{liveBreakdown.totalReturnQty === 1 ? '' : 's'})
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
                  {liveBreakdown.items.map((it) => (
                    <div key={it.originalInvoiceItemId || it.productId} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#1E272E] dark:text-white">
                          {it.productName} <span className="font-mono text-[#0984E3]">× {it.returnQty}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Reason: {it.returnReason}
                          {it.returnReasonNote ? ` (${it.returnReasonNote})` : ''} • Condition:{' '}
                          <span className="capitalize">{it.productCondition}</span>
                        </p>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded ${
                            it.stockDisposition === 'restock_saleable'
                              ? 'bg-[#16A34A]/12 text-[#16A34A]'
                              : 'bg-amber-500/12 text-[#D97706]'
                          }`}
                        >
                          {it.stockDisposition === 'restock_saleable'
                            ? `+${it.returnQty} Restock to ${invoiceBranch?.branchCode || activeBranch.branchCode} Saleable Stock`
                            : '0 Saleable Restock (Logged as Non-Saleable / Audit)'}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <p className="font-extrabold text-[#1E272E] dark:text-white">
                          {formatCurrency(it.total)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Taxable {formatCurrency(it.taxableAmount || 0)} + GST {formatCurrency(it.taxAmount || 0)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial & Settlement Breakdown */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Return Taxable Value</span>
                  <span className="font-mono font-semibold">{formatCurrency(liveBreakdown.totalTaxableAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>
                    GST Reversal ({liveBreakdown.isInterState ? 'IGST' : 'CGST + SGST'})
                  </span>
                  <span className="font-mono font-semibold">{formatCurrency(liveBreakdown.totalTaxAmount)}</span>
                </div>
                <div className="flex justify-between text-sm font-black text-[#1E272E] dark:text-white pt-2 border-t border-[#E2E8F0] dark:border-slate-700">
                  <span>Total Return Value</span>
                  <span className="font-mono text-[#0984E3]">
                    {formatCurrency(liveBreakdown.totalReturnAmount)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Settlement Method</span>
                    <span className="font-bold uppercase text-[#1E272E] dark:text-white">
                      {settlementMethod.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Resulting Settlement Status</span>
                    <span className="font-bold capitalize text-[#0984E3]">
                      {liveBreakdown.settlementStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {liveBreakdown.receivableAdjustmentAmount > 0 && (
                    <div className="flex justify-between text-[#0984E3]">
                      <span>Invoice Due Reduced</span>
                      <span className="font-mono font-bold">
                        {formatCurrency(liveBreakdown.receivableAdjustmentAmount)}
                      </span>
                    </div>
                  )}
                  {liveBreakdown.actualRefundAmount > 0 && (
                    <div className="flex justify-between text-[#16A34A]">
                      <span>Refund Payable / Paid</span>
                      <span className="font-mono font-bold">
                        {formatCurrency(liveBreakdown.actualRefundAmount)}
                      </span>
                    </div>
                  )}
                  {liveBreakdown.creditNoteAmount > 0 && (
                    <div className="flex justify-between text-teal-700 dark:text-teal-300">
                      <span>Customer Credit Added</span>
                      <span className="font-mono font-bold">
                        {formatCurrency(liveBreakdown.creditNoteAmount)}
                      </span>
                    </div>
                  )}
                  {settlementReferenceNo.trim() && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Reference #</span>
                      <span className="font-mono font-semibold">{settlementReferenceNo.trim()}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Explicit Confirmation Checkbox */}
              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmationChecked}
                  onChange={(e) => {
                    setConfirmationChecked(e.target.checked);
                    setSubmitError(null);
                  }}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0984E3] focus:ring-[#0984E3]"
                />
                <span className="text-xs text-[#1E272E] dark:text-slate-200 leading-relaxed">
                  I confirm that the selected returned quantities, product condition, stock disposition, and refund/credit settlement details have been physically verified for <strong>{liveInvoice.customerName}</strong>.
                </span>
              </label>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODE 4: RETURN POSTED SUCCESS                                    */}
          {/* ================================================================ */}
          {mode === 'return_success' && postedReturn && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#16A34A]/30 p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#16A34A]/12 text-[#16A34A] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#1E272E] dark:text-white">
                  Sales Return Posted Successfully
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Credit Note <strong className="font-mono text-[#0984E3]">{postedReturn.returnNumber}</strong> has been linked to original invoice{' '}
                  <strong className="font-mono">{postedReturn.invoiceNo}</strong>.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left bg-[#F5F6FA] dark:bg-slate-800/60 rounded-xl p-4 text-xs tabular-nums">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Return Value</span>
                  <span className="font-mono font-black text-sm text-[#1E272E] dark:text-white">
                    {formatCurrency(postedReturn.totalRefund)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Units Returned</span>
                  <span className="font-mono font-bold text-sm text-[#1E272E] dark:text-white">
                    {postedReturn.items.reduce((s, i) => s + i.returnQty, 0)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Settlement</span>
                  <span className="font-bold text-[#16A34A] capitalize">
                    {(postedReturn.settlementStatus || 'completed').replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {postedWarnings.length > 0 && (
                <div className="text-left p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200 space-y-1">
                  {postedWarnings.map((w, idx) => (
                    <p key={idx}>{w}</p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('details')}
                  className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
                >
                  View Updated Invoice Details
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceForPrint(liveInvoice)}
                  className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-[#1E272E] dark:text-white hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  View / Download Original Invoice
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="shrink-0 bg-white dark:bg-slate-900 border-t border-[#E2E8F0] dark:border-slate-800 px-4 sm:px-6 py-3.5">
          {mode === 'details' && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedInvoiceForPrint(liveInvoice)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#0984E3] text-[#0984E3] bg-[#0984E3]/[0.05] hover:bg-[#0984E3]/10 text-xs font-bold transition cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>View / Download Invoice</span>
              </button>

              <button
                type="button"
                disabled={!returnSummary.canAcceptReturn || !canCreateReturn}
                onClick={initializeReturnWorkflow}
                title={
                  !canCreateReturn
                    ? 'Your role does not have permission to create sales returns'
                    : returnSummary.isFullyReturned
                    ? 'All products in this invoice have already been returned'
                    : liveInvoice.paymentStatus === 'cancelled'
                    ? 'Cannot return a cancelled invoice'
                    : 'Return selected products (full or partial quantity)'
                }
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {returnSummary.isFullyReturned
                    ? 'Fully Returned'
                    : !canCreateReturn
                    ? 'Sales Return (Restricted)'
                    : 'Sales Return'}
                </span>
              </button>
            </div>
          )}

          {mode === 'return_select' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs tabular-nums">
                <span className="text-slate-500">Selected: </span>
                <strong className="text-[#1E272E] dark:text-white">
                  {liveBreakdown?.totalReturnQty || 0} unit(s)
                </strong>
                {liveBreakdown && (
                  <>
                    <span className="text-slate-400 mx-1.5">•</span>
                    <strong className="font-mono text-[#0984E3]">
                      {formatCurrency(liveBreakdown.totalReturnAmount)}
                    </strong>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (hasUnsavedReturnEdits) setShowDiscardConfirm(true);
                    else setMode('details');
                  }}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={requestedLines.length === 0}
                  onClick={handleProceedToConfirm}
                  className="px-5 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
                >
                  Review &amp; Confirm Return
                </button>
              </div>
            </div>
          )}

          {mode === 'return_confirm' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setMode('return_select');
                  setSubmitError(null);
                }}
                className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Back to Edit
              </button>

              <button
                type="button"
                disabled={isSubmitting || !confirmationChecked}
                onClick={handleConfirmSalesReturn}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-emerald-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Posting Sales Return...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Confirm Sales Return</span>
                  </>
                )}
              </button>
            </div>
          )}

          {mode === 'return_success' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={forceClose}
                className="px-5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold text-[#1E272E] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Done &amp; Return to Ledger
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

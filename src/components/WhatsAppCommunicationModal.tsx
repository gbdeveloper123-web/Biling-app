import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageSquare,
  Send,
  FileText,
  Download,
  Calendar,
  User,
  Building2,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
  Sparkles,
  Copy,
  Check,
  X,
  History,
  RefreshCw,
  Printer,
  Receipt,
  AlertCircle,
} from 'lucide-react';
import { Business, Customer, Supplier, Invoice, Purchase } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  WhatsAppMessageCategory,
  DEFAULT_WHATSAPP_TEMPLATES,
  interpolateWhatsAppTemplate,
  loadWhatsAppAutomationSettings,
  saveWhatsAppAutomationSettings,
  loadWhatsAppCommunicationLogs,
  recordWhatsAppCommunicationLog,
  loadPartyDueDates,
  savePartyDueDate,
  buildDueReminderCandidates,
  triggerWhatsAppLinkLaunch,
  exportHtmlDocumentAsPdf,
  generateInvoicePdfHtml,
  generatePaymentReceiptPdfHtml,
  PaymentReceiptData,
  WhatsAppCommunicationLogItem,
} from '../utils/whatsappService';
import { celebrateTaskCompletion } from '../utils/motion';

export interface WhatsAppModalInitialPayload {
  tab?: 'composer' | 'automation' | 'logs';
  category: WhatsAppMessageCategory;
  recipientType: 'customer' | 'supplier';
  recipientId?: string;
  recipientName: string;
  recipientPhone: string;
  recipientGstin?: string;
  outstandingAmount: number;
  dueDate?: string; // YYYY-MM-DD
  referenceNo?: string;
  invoice?: Invoice;
  receiptData?: PaymentReceiptData;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  business: Business;
  customers: Customer[];
  suppliers: Supplier[];
  invoices: Invoice[];
  purchases: Purchase[];
  initialPayload?: WhatsAppModalInitialPayload | null;
}

export const WhatsAppCommunicationModal: React.FC<Props> = ({
  isOpen,
  onClose,
  business,
  customers,
  suppliers,
  invoices,
  purchases,
  initialPayload,
}) => {
  const [activeTab, setActiveTab] = useState<'composer' | 'automation' | 'logs'>(
    initialPayload?.tab || 'composer'
  );

  // Automation settings & logs state
  const [automation, setAutomation] = useState(() => loadWhatsAppAutomationSettings());
  const [logs, setLogs] = useState<WhatsAppCommunicationLogItem[]>(() =>
    loadWhatsAppCommunicationLogs()
  );
  const [customDueDates, setCustomDueDates] = useState<Record<string, string>>(() =>
    loadPartyDueDates()
  );

  // Composer form state
  const [category, setCategory] = useState<WhatsAppMessageCategory>(
    initialPayload?.category || 'customer_reminder'
  );
  const [recipientType, setRecipientType] = useState<'customer' | 'supplier'>(
    initialPayload?.recipientType || 'customer'
  );
  const [recipientId, setRecipientId] = useState<string>(initialPayload?.recipientId || '');
  const [recipientName, setRecipientName] = useState<string>(
    initialPayload?.recipientName || ''
  );
  const [recipientPhone, setRecipientPhone] = useState<string>(
    initialPayload?.recipientPhone || ''
  );
  const [amount, setAmount] = useState<number>(initialPayload?.outstandingAmount || 0);
  const [dueDate, setDueDate] = useState<string>(
    initialPayload?.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().substring(0, 10)
  );
  const [referenceNo, setReferenceNo] = useState<string>(
    initialPayload?.referenceNo || 'Account Balance'
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('cust_polite');
  const [rawTemplate, setRawTemplate] = useState<string>(
    DEFAULT_WHATSAPP_TEMPLATES[0].template
  );
  const [customEditedMessage, setCustomEditedMessage] = useState<string>('');
  const [isMessageManuallyEdited, setIsMessageManuallyEdited] = useState<boolean>(false);
  const [attachPdfOnSend, setAttachPdfOnSend] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Sync with initialPayload when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setLogs(loadWhatsAppCommunicationLogs());
    setCustomDueDates(loadPartyDueDates());

    if (initialPayload) {
      setActiveTab(initialPayload.tab || 'composer');
      setCategory(initialPayload.category);
      setRecipientType(initialPayload.recipientType);
      setRecipientId(initialPayload.recipientId || '');
      setRecipientName(initialPayload.recipientName);
      setRecipientPhone(initialPayload.recipientPhone);
      setAmount(initialPayload.outstandingAmount);
      const savedDue =
        initialPayload.recipientId && customDueDates[initialPayload.recipientId]
          ? customDueDates[initialPayload.recipientId]
          : initialPayload.dueDate ||
            new Date(Date.now() + 7 * 86400000).toISOString().substring(0, 10);
      setDueDate(savedDue);
      setReferenceNo(initialPayload.referenceNo || 'Account Ledger');
      setIsMessageManuallyEdited(false);

      if (initialPayload.category === 'invoice_pdf') {
        const preset = DEFAULT_WHATSAPP_TEMPLATES.find((t) => t.id === 'invoice_pdf_msg');
        if (preset) {
          setSelectedTemplateId(preset.id);
          setRawTemplate(preset.template);
        }
      } else if (initialPayload.category === 'payment_receipt_pdf') {
        const preset = DEFAULT_WHATSAPP_TEMPLATES.find((t) => t.id === 'receipt_pdf_msg');
        if (preset) {
          setSelectedTemplateId(preset.id);
          setRawTemplate(preset.template);
        }
      } else if (initialPayload.recipientType === 'supplier') {
        const preset =
          DEFAULT_WHATSAPP_TEMPLATES.find((t) => t.id === automation.defaultSupplierTemplateId) ||
          DEFAULT_WHATSAPP_TEMPLATES[3];
        setSelectedTemplateId(preset.id);
        setRawTemplate(automation.customSupplierTemplate || preset.template);
      } else {
        const preset =
          DEFAULT_WHATSAPP_TEMPLATES.find((t) => t.id === automation.defaultCustomerTemplateId) ||
          DEFAULT_WHATSAPP_TEMPLATES[0];
        setSelectedTemplateId(preset.id);
        setRawTemplate(automation.customCustomerTemplate || preset.template);
      }
    }
  }, [isOpen, initialPayload]);

  // Interpolated message preview
  const interpolatedMessage = useMemo(() => {
    return interpolateWhatsAppTemplate(rawTemplate, {
      name: recipientName,
      amount,
      dueDate,
      businessName: business.name,
      invoiceNo: referenceNo,
      upiId: business.upiId || 'Not Configured',
      phone: business.phone,
    });
  }, [rawTemplate, recipientName, amount, dueDate, business, referenceNo]);

  const finalMessageToSend = isMessageManuallyEdited ? customEditedMessage : interpolatedMessage;

  // Due reminder candidates for Automation & Batch Queue
  const reminderCandidates = useMemo(() => {
    return buildDueReminderCandidates({
      customers,
      suppliers,
      invoices,
      purchases,
      customDueDates,
    });
  }, [customers, suppliers, invoices, purchases, customDueDates]);

  const [partyFilter, setPartyFilter] = useState<'all' | 'customer' | 'supplier'>('all');
  const filteredCandidates = useMemo(() => {
    return reminderCandidates.filter(
      (c) => partyFilter === 'all' || c.partyType === partyFilter
    );
  }, [reminderCandidates, partyFilter]);

  if (!isOpen) return null;

  const handleSelectPartyFromDropdown = (type: 'customer' | 'supplier', id: string) => {
    setRecipientType(type);
    setRecipientId(id);
    setIsMessageManuallyEdited(false);

    if (type === 'customer') {
      const cust = customers.find((c) => c.id === id);
      if (cust) {
        setRecipientName(cust.name);
        setRecipientPhone(cust.phone);
        setAmount(cust.outstandingBalance || 0);
        const candidate = reminderCandidates.find(
          (rc) => rc.partyType === 'customer' && rc.id === cust.id
        );
        if (candidate) {
          setDueDate(candidate.dueDate);
          setReferenceNo(candidate.referenceInvoiceNo || 'Khata Due');
        }
      }
    } else {
      const supp = suppliers.find((s) => s.id === id);
      if (supp) {
        setRecipientName(supp.businessName);
        setRecipientPhone(supp.phone);
        setAmount(supp.outstandingBalance || 0);
        const candidate = reminderCandidates.find(
          (rc) => rc.partyType === 'supplier' && rc.id === supp.id
        );
        if (candidate) {
          setDueDate(candidate.dueDate);
          setReferenceNo(candidate.referenceInvoiceNo || 'Supplier Payable');
        }
      }
    }
  };

  const handleDueDateChange = (newDueYmd: string) => {
    setDueDate(newDueYmd);
    if (recipientId) {
      const updated = savePartyDueDate(recipientId, newDueYmd);
      setCustomDueDates(updated);
    }
  };

  const handleInsertVariable = (placeholder: string) => {
    if (isMessageManuallyEdited) {
      setCustomEditedMessage((prev) => `${prev} ${placeholder}`);
    } else {
      setRawTemplate((prev) => `${prev} ${placeholder}`);
    }
  };

  const handleDownloadOrPrintAttachment = (alsoDownload: boolean = true) => {
    if (category === 'invoice_pdf' && initialPayload?.invoice) {
      const html = generateInvoicePdfHtml(initialPayload.invoice, business);
      exportHtmlDocumentAsPdf(html, `Tax_Invoice_${initialPayload.invoice.invoiceNo}`, alsoDownload);
      setStatusBanner(`Invoice PDF (#${initialPayload.invoice.invoiceNo}) generated for WhatsApp attachment.`);
    } else if (category === 'payment_receipt_pdf' && initialPayload?.receiptData) {
      const html = generatePaymentReceiptPdfHtml(initialPayload.receiptData, business);
      exportHtmlDocumentAsPdf(
        html,
        `Payment_Receipt_${initialPayload.receiptData.receiptNo}`,
        alsoDownload
      );
      setStatusBanner(
        `Payment Receipt PDF (#${initialPayload.receiptData.receiptNo}) generated for WhatsApp attachment.`
      );
    } else {
      // Generate an instant Payment Advice / Statement Receipt PDF for the selected party
      const fallbackReceipt: PaymentReceiptData = initialPayload?.receiptData || {
        receiptNo: `STMT-${Date.now().toString().slice(-5)}`,
        receiptDate: new Date().toISOString(),
        partyType: recipientType,
        partyName: recipientName || 'Account Party',
        partyPhone: recipientPhone,
        amountPaid: amount,
        paymentMethod: 'upi',
        referenceNo: referenceNo,
        previousBalance: amount,
        balanceAfter: 0,
        notes: `Due Date: ${formatDate(dueDate)}`,
      };
      const html = generatePaymentReceiptPdfHtml(fallbackReceipt, business);
      exportHtmlDocumentAsPdf(html, `Statement_${recipientName || 'Party'}`, alsoDownload);
      setStatusBanner(`PDF document generated and ready to share.`);
    }
  };

  const handleSendWhatsAppMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientPhone.trim()) {
      setStatusBanner('Please enter a valid WhatsApp mobile number.');
      return;
    }

    // If Invoice PDF or Receipt PDF mode and attachPdfOnSend is checked, generate PDF first
    let attachmentLabel: string | undefined;
    if (
      attachPdfOnSend &&
      (category === 'invoice_pdf' || category === 'payment_receipt_pdf')
    ) {
      if (category === 'invoice_pdf' && initialPayload?.invoice) {
        attachmentLabel = `Tax_Invoice_${initialPayload.invoice.invoiceNo}.pdf`;
        const html = generateInvoicePdfHtml(initialPayload.invoice, business);
        exportHtmlDocumentAsPdf(html, `Tax_Invoice_${initialPayload.invoice.invoiceNo}`, true);
      } else if (initialPayload?.receiptData) {
        attachmentLabel = `Payment_Receipt_${initialPayload.receiptData.receiptNo}.pdf`;
        const html = generatePaymentReceiptPdfHtml(initialPayload.receiptData, business);
        exportHtmlDocumentAsPdf(
          html,
          `Payment_Receipt_${initialPayload.receiptData.receiptNo}`,
          true
        );
      }
    }

    // Launch WhatsApp with pre-filled customized message
    triggerWhatsAppLinkLaunch(recipientPhone, finalMessageToSend);

    // Record communication log
    const logged = recordWhatsAppCommunicationLog({
      category,
      mode: 'manual',
      recipientType,
      recipientId,
      recipientName: recipientName || 'Business Contact',
      recipientPhone,
      amount,
      dueDate,
      referenceNo,
      attachmentName: attachmentLabel,
      messagePreview: finalMessageToSend.substring(0, 140),
      status: 'Dispatched',
    });

    setLogs((prev) => [logged, ...prev]);
    celebrateTaskCompletion(`WhatsApp message dispatched to ${recipientName || recipientPhone}!`);
    setStatusBanner(`WhatsApp message launched for ${recipientName} (${recipientPhone}).`);
  };

  const handleRunAutomatedBatchReminders = () => {
    if (filteredCandidates.length === 0) {
      setStatusBanner('No pending customer or supplier dues match the current filter.');
      return;
    }

    const newEntries: WhatsAppCommunicationLogItem[] = [];
    filteredCandidates.forEach((cand) => {
      const tmpl =
        cand.partyType === 'supplier'
          ? automation.customSupplierTemplate
          : automation.customCustomerTemplate;

      const msg = interpolateWhatsAppTemplate(tmpl, {
        name: cand.name,
        amount: cand.outstandingAmount,
        dueDate: cand.dueDate,
        businessName: business.name,
        invoiceNo: cand.referenceInvoiceNo,
        upiId: business.upiId || 'Registered UPI',
        phone: business.phone,
      });

      const logged = recordWhatsAppCommunicationLog({
        category: cand.partyType === 'supplier' ? 'supplier_reminder' : 'customer_reminder',
        mode: 'automated',
        recipientType: cand.partyType,
        recipientId: cand.id,
        recipientName: cand.name,
        recipientPhone: cand.phone,
        amount: cand.outstandingAmount,
        dueDate: cand.dueDate,
        referenceNo: cand.referenceInvoiceNo,
        messagePreview: msg.substring(0, 140),
        status: 'Dispatched',
      });
      newEntries.push(logged);
    });

    // Open WhatsApp for the top priority overdue/due party immediately
    const topCandidate = filteredCandidates[0];
    if (topCandidate) {
      const tmpl =
        topCandidate.partyType === 'supplier'
          ? automation.customSupplierTemplate
          : automation.customCustomerTemplate;
      const topMsg = interpolateWhatsAppTemplate(tmpl, {
        name: topCandidate.name,
        amount: topCandidate.outstandingAmount,
        dueDate: topCandidate.dueDate,
        businessName: business.name,
        invoiceNo: topCandidate.referenceInvoiceNo,
        upiId: business.upiId || 'Registered UPI',
        phone: business.phone,
      });
      triggerWhatsAppLinkLaunch(topCandidate.phone, topMsg);
    }

    setLogs(loadWhatsAppCommunicationLogs());
    celebrateTaskCompletion(
      `Processed ${newEntries.length} automated WhatsApp payment reminders!`
    );
    setStatusBanner(
      `Automated batch completed: ${newEntries.length} reminders logged & dispatched.`
    );
  };

  const handleSaveAutomationSettings = () => {
    saveWhatsAppAutomationSettings(automation);
    celebrateTaskCompletion('WhatsApp Automation & Reminder Templates saved!');
    setStatusBanner('Automation rules and default templates saved.');
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(finalMessageToSend);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="w-full max-w-4xl bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-[#2A3642] bg-slate-50 dark:bg-[#1E272E]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                WhatsApp Business Communications & Reminders Hub
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Customizable payment reminders, automated due schedules, Invoice PDFs & Payment Receipts
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 sm:px-6 border-b border-slate-200 dark:border-[#2A3642] bg-white dark:bg-[#182026] shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('composer')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'composer'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 dark:border-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Custom Reminder & PDF Composer</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('automation')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'automation'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 dark:border-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Automated Rules & Due Queue ({reminderCandidates.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'logs'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 dark:border-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Dispatch History ({logs.length})</span>
          </button>
        </div>

        {/* Status Feedback Banner */}
        {statusBanner && (
          <div className="px-4 sm:px-6 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:underline text-[11px] font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* ============================================================== */}
          {/* TAB 1: CUSTOM REMINDER & PDF COMPOSER                          */}
          {/* ============================================================== */}
          {activeTab === 'composer' && (
            <form onSubmit={handleSendWhatsAppMessage} className="space-y-5">
              {/* Top Communication Type Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  {
                    id: 'customer_reminder' as const,
                    label: 'Customer Due Reminder',
                    icon: User,
                    party: 'customer' as const,
                  },
                  {
                    id: 'supplier_reminder' as const,
                    label: 'Supplier Due Reminder',
                    icon: Building2,
                    party: 'supplier' as const,
                  },
                  {
                    id: 'invoice_pdf' as const,
                    label: 'Send Invoice PDF',
                    icon: FileText,
                    party: 'customer' as const,
                  },
                  {
                    id: 'payment_receipt_pdf' as const,
                    label: 'Send Payment Receipt',
                    icon: Receipt,
                    party: recipientType,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCategory(item.id);
                        setRecipientType(item.party);
                        setIsMessageManuallyEdited(false);
                        const matchingPreset = DEFAULT_WHATSAPP_TEMPLATES.find(
                          (t) => t.category === item.id
                        );
                        if (matchingPreset) {
                          setSelectedTemplateId(matchingPreset.id);
                          setRawTemplate(matchingPreset.template);
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 font-bold'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs leading-tight">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Recipient, Outstanding Amount & Due Date */}
                <div className="lg:col-span-5 space-y-3.5 bg-slate-50 dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      1. Recipient & Payment Details
                    </span>
                    <div className="flex items-center gap-1 bg-white dark:bg-[#182026] p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setRecipientType('customer')}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${
                          recipientType === 'customer'
                            ? 'bg-[#0984E3] text-white'
                            : 'text-slate-500'
                        }`}
                      >
                        Customer
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecipientType('supplier')}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${
                          recipientType === 'supplier'
                            ? 'bg-[#0984E3] text-white'
                            : 'text-slate-500'
                        }`}
                      >
                        Supplier
                      </button>
                    </div>
                  </div>

                  {/* Quick Select Existing Customer / Supplier */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Quick Select {recipientType === 'customer' ? 'Customer' : 'Supplier'}
                    </label>
                    <select
                      value={recipientId}
                      onChange={(e) =>
                        handleSelectPartyFromDropdown(recipientType, e.target.value)
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] text-slate-900 dark:text-white font-medium"
                    >
                      <option value="">-- Choose or enter manually below --</option>
                      {recipientType === 'customer'
                        ? customers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} — Due: {formatCurrency(c.outstandingBalance)}
                            </option>
                          ))
                        : suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.businessName} — Payable: {formatCurrency(s.outstandingBalance)}
                            </option>
                          ))}
                    </select>
                  </div>

                  {/* Party Name */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      {recipientType === 'customer' ? 'Customer Name' : 'Supplier Name'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Enter name..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] text-slate-900 dark:text-white font-semibold"
                    />
                  </div>

                  {/* WhatsApp Phone */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      WhatsApp Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="e.g. 9820445566"
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] text-slate-900 dark:text-white font-bold"
                    />
                  </div>

                  {/* Outstanding Amount & Due Date */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={amount}
                        onChange={(e) => setAmount(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Due Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={dueDate}
                        onChange={(e) => handleDueDateChange(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Reference Invoice / Bill Number */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Invoice / Bill / Receipt Ref
                    </label>
                    <input
                      type="text"
                      value={referenceNo}
                      onChange={(e) => setReferenceNo(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Right Column: Customizable Message Template & PDF Attachment Controls */}
                <div className="lg:col-span-7 space-y-3.5 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        2. Customizable Reminder & Message Template
                      </span>

                      <select
                        value={selectedTemplateId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setSelectedTemplateId(id);
                          setIsMessageManuallyEdited(false);
                          const found = DEFAULT_WHATSAPP_TEMPLATES.find((t) => t.id === id);
                          if (found) setRawTemplate(found.template);
                        }}
                        className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E272E] text-slate-800 dark:text-white font-semibold"
                      >
                        {DEFAULT_WHATSAPP_TEMPLATES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Dynamic Placeholder Variable Insertion Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-slate-400 mr-1">
                        Insert Variable:
                      </span>
                      {[
                        { tag: '{name}', label: 'Party Name' },
                        { tag: '{amount}', label: 'Amount' },
                        { tag: '{dueDate}', label: 'Due Date' },
                        { tag: '{invoiceNo}', label: 'Bill Ref' },
                        { tag: '{businessName}', label: 'Store Name' },
                        { tag: '{upiId}', label: 'UPI ID' },
                      ].map((v) => (
                        <button
                          key={v.tag}
                          type="button"
                          onClick={() => handleInsertVariable(v.tag)}
                          className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                        >
                          {v.tag}
                        </button>
                      ))}
                    </div>

                    {/* Editable Message Textarea */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Live WhatsApp Message Preview (Editable)
                        </label>
                        {isMessageManuallyEdited && (
                          <button
                            type="button"
                            onClick={() => setIsMessageManuallyEdited(false)}
                            className="text-[10px] font-bold text-[#0984E3] hover:underline"
                          >
                            Reset to Dynamic Template
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={7}
                        value={finalMessageToSend}
                        onChange={(e) => {
                          setIsMessageManuallyEdited(true);
                          setCustomEditedMessage(e.target.value);
                        }}
                        className="w-full p-3 text-xs leading-relaxed rounded-xl border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/30 dark:bg-[#1E272E] text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    {/* PDF Document Generation / Attachment Box */}
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <FileText className="w-4 h-4 text-[#0984E3] shrink-0 mt-0.5" />
                        <div>
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              id="attachPdfCheck"
                              checked={attachPdfOnSend}
                              onChange={(e) => setAttachPdfOnSend(e.target.checked)}
                              className="rounded text-emerald-600"
                            />
                            <label
                              htmlFor="attachPdfCheck"
                              className="text-xs font-bold text-slate-800 dark:text-white cursor-pointer"
                            >
                              {category === 'invoice_pdf'
                                ? `Generate & Download Tax Invoice PDF (#${referenceNo})`
                                : category === 'payment_receipt_pdf'
                                ? `Generate & Download Official Payment Receipt PDF`
                                : `Include Printable Statement / Payment Advice PDF`}
                            </label>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            Downloads/prints the formatted PDF document so you can attach it directly in WhatsApp chat.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadOrPrintAttachment(true)}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 hover:bg-slate-100 transition cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#0984E3]" />
                          <span>Save PDF</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Submit & Copy Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-[#2A3642]">
                    <button
                      type="button"
                      onClick={handleCopyMessage}
                      className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copied ? 'Copied Text' : 'Copy Message'}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition active:scale-95 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          {category === 'invoice_pdf'
                            ? 'Send Invoice PDF on WhatsApp'
                            : category === 'payment_receipt_pdf'
                            ? 'Send Receipt PDF on WhatsApp'
                            : 'Send WhatsApp Reminder'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* ============================================================== */}
          {/* TAB 2: AUTOMATED RULES & DUE REMINDERS QUEUE                   */}
          {/* ============================================================== */}
          {activeTab === 'automation' && (
            <div className="space-y-6">
              {/* Top Automation Rules Configuration */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-[#2A3642] pb-3">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      Automated WhatsApp Reminder Rules
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Configure when automated payment reminders are queued for customers and suppliers.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveAutomationSettings}
                    className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold transition cursor-pointer self-start sm:self-auto"
                  >
                    Save Automation Config
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Customer Receivables Auto-Rule */}
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Customer Receivable Reminders
                      </span>
                      <input
                        type="checkbox"
                        checked={automation.autoRemindCustomers}
                        onChange={(e) =>
                          setAutomation({ ...automation, autoRemindCustomers: e.target.checked })
                        }
                        className="rounded text-emerald-600"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 font-semibold">
                          Days Before Due Date
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={automation.customerDaysBeforeDue}
                          onChange={(e) =>
                            setAutomation({
                              ...automation,
                              customerDaysBeforeDue: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full mt-0.5 px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-semibold">
                          Min Due Threshold (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={automation.minCustomerDueAmount}
                          onChange={(e) =>
                            setAutomation({
                              ...automation,
                              minCustomerDueAmount: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full mt-0.5 px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Supplier Payables Auto-Rule */}
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Supplier Payable Schedule Alerts
                      </span>
                      <input
                        type="checkbox"
                        checked={automation.autoRemindSuppliers}
                        onChange={(e) =>
                          setAutomation({ ...automation, autoRemindSuppliers: e.target.checked })
                        }
                        className="rounded text-emerald-600"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 font-semibold">
                          Days Before Supplier Due
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={automation.supplierDaysBeforeDue}
                          onChange={(e) =>
                            setAutomation({
                              ...automation,
                              supplierDaysBeforeDue: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full mt-0.5 px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-4">
                        <input
                          type="checkbox"
                          id="autoReceiptToggle"
                          checked={automation.autoSendReceiptOnPayment}
                          onChange={(e) =>
                            setAutomation({
                              ...automation,
                              autoSendReceiptOnPayment: e.target.checked,
                            })
                          }
                          className="rounded text-emerald-600"
                        />
                        <label
                          htmlFor="autoReceiptToggle"
                          className="text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Prompt Receipt on Payment
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Due Queue Table (Customers + Suppliers) */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                      Scheduled & Overdue Payment Reminders Queue
                    </h4>
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-bold">
                      {(['all', 'customer', 'supplier'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setPartyFilter(f)}
                          className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                            partyFilter === f
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500'
                          }`}
                        >
                          {f === 'all' ? 'All Parties' : `${f}s`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRunAutomatedBatchReminders}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer self-start sm:self-auto"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Run Automated Batch Reminders ({filteredCandidates.length})</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#2A3642]">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-[#1E272E] text-[10px] font-bold text-slate-400 uppercase border-b border-slate-200 dark:border-[#2A3642]">
                        <th className="py-2.5 px-3">Party Name</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">WhatsApp Phone</th>
                        <th className="py-2.5 px-3">Ref Bill</th>
                        <th className="py-2.5 px-3 text-right">Outstanding Amount</th>
                        <th className="py-2.5 px-3">Due Date</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642]">
                      {filteredCandidates.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            No pending customer or supplier dues in queue.
                          </td>
                        </tr>
                      ) : (
                        filteredCandidates.map((cand) => (
                          <tr
                            key={`${cand.partyType}_${cand.id}`}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                              {cand.name}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                  cand.partyType === 'customer'
                                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                                    : 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300'
                                }`}
                              >
                                {cand.partyType}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                              {cand.phone}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-500">
                              {cand.referenceInvoiceNo}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600 tabular-nums">
                              {formatCurrency(cand.outstandingAmount)}
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="date"
                                value={cand.dueDate}
                                onChange={(e) => {
                                  const updated = savePartyDueDate(cand.id, e.target.value);
                                  setCustomDueDates(updated);
                                }}
                                className="px-2 py-1 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setCategory(
                                    cand.partyType === 'supplier'
                                      ? 'supplier_reminder'
                                      : 'customer_reminder'
                                  );
                                  setRecipientType(cand.partyType);
                                  setRecipientId(cand.id);
                                  setRecipientName(cand.name);
                                  setRecipientPhone(cand.phone);
                                  setAmount(cand.outstandingAmount);
                                  setDueDate(cand.dueDate);
                                  setReferenceNo(cand.referenceInvoiceNo || 'Account Ledger');
                                  setIsMessageManuallyEdited(false);
                                  const tmpl =
                                    cand.partyType === 'supplier'
                                      ? DEFAULT_WHATSAPP_TEMPLATES[3]
                                      : DEFAULT_WHATSAPP_TEMPLATES[0];
                                  setSelectedTemplateId(tmpl.id);
                                  setRawTemplate(tmpl.template);
                                  setActiveTab('composer');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>Customize & Send</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: WHATSAPP COMMUNICATION LOGS                             */}
          {/* ============================================================== */}
          {activeTab === 'logs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                  WhatsApp Communication & Reminder Audit Trail
                </h4>
                <span className="text-[11px] text-slate-400 font-mono">
                  {logs.length} Recorded Dispatches
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#2A3642]">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#1E272E] text-[10px] font-bold text-slate-400 uppercase border-b border-slate-200 dark:border-[#2A3642]">
                      <th className="py-2.5 px-3">Date & Time</th>
                      <th className="py-2.5 px-3">Recipient</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3">Due Date</th>
                      <th className="py-2.5 px-3">Message & Attachment</th>
                      <th className="py-2.5 px-3 text-center">Mode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642]">
                    {logs.map((log) => (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {formatDate(log.timestamp, true)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900 dark:text-white block">
                            {log.recipientName}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {log.recipientPhone}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                            {log.category.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                          {log.amount !== undefined ? formatCurrency(log.amount) : '-'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">
                          {log.dueDate ? formatDate(log.dueDate) : '-'}
                        </td>
                        <td className="py-2.5 px-3 max-w-xs">
                          <p className="truncate text-slate-600 dark:text-slate-300">
                            {log.messagePreview}
                          </p>
                          {log.attachmentName && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#0984E3] mt-0.5">
                              <FileText className="w-3 h-3" /> {log.attachmentName}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              log.mode === 'automated'
                                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            }`}
                          >
                            {log.mode}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  FileCheck2,
  Download,
  CheckCircle2,
  FileSpreadsheet,
  Mail,
  Phone,
  Plus,
  Trash2,
  FileText,
  History,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  X,
  Lock,
  SlidersHorizontal,
  Search,
  Layers,
  Percent,
  Printer,
  MessageSquare,
  Archive,
  Loader2,
  Building2,
  Store,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  Eye,
  Upload,
  Edit3,
  ShieldCheck,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import { downloadFilesAsZip, FileToZip } from '../utils/zipDownloader';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { EntitlementBanner } from '../components/EntitlementGuard';
import {
  ItcEligibilityStatus,
  generateComprehensiveGstReport,
  buildGstReportCsv,
  downloadCsvFile,
  resolveStateDisplay,
} from '../utils/gstReportEngine';
import {
  buildMultiSheetGstExcelBlob,
  downloadBlobFile,
  generateSpecificGstPdfHtml,
  GstPdfReportKind,
} from '../utils/gstExcelAndPdfExporter';
import {
  exportHtmlDocumentAsPdf,
  generateCaStatutoryGstPdfHtml,
  triggerWhatsAppLinkLaunch,
  recordWhatsAppCommunicationLog,
} from '../utils/whatsappService';
import { celebrateTaskCompletion } from '../utils/motion';
import {
  WhatsAppCommunicationModal,
  WhatsAppModalInitialPayload,
} from '../components/WhatsAppCommunicationModal';

export type GstWorkspacePage =
  | 'OVERVIEW'
  | 'GSTR-1'
  | 'GSTR-3B'
  | 'GSTR-2B'
  | 'HSN-SAC'
  | 'TAX-RATE'
  | 'CA-EXPORT'
  | 'EXPORT-HISTORY';

export type Gstr1SubPage = 'B2B' | 'B2CL' | 'B2CS' | 'CDNR' | 'DOC-SUMMARY';

export type Gstr2bMatchStatus =
  | 'Matched'
  | 'Missing in GSTR-2B'
  | 'Missing in Purchase Register'
  | 'Mismatched GSTIN'
  | 'Mismatched Invoice Number'
  | 'Mismatched Taxable Value'
  | 'Mismatched Tax Amount'
  | 'Pending Review';

interface CaContact {
  id: string;
  name: string;
  email: string;
  phone: string;
  firmName: string;
  notes?: string;
  isDefault: boolean;
}

interface ReportHistoryItem {
  id: string;
  report: string;
  companyName?: string;
  branchScope?: string;
  period: string;
  generatedOn: string;
  generatedBy: string;
  actionType: string;
  status?: 'Completed' | 'Prepared' | 'Validated';
  recipient?: string;
}

interface Gstr2bImportedBill {
  id: string;
  supplierGstin: string;
  supplierName: string;
  invoiceNo: string;
  invoiceDate: string;
  taxableValue: number;
  totalTax: number;
  itcAvailable: boolean;
}

interface Gstr2bReconciliationRow {
  id: string;
  purchaseNo: string;
  supplierName: string;
  supplierGstin: string;
  billDate: string;
  registerTaxable: number;
  registerTax: number;
  gstr2bTaxable: number | null;
  gstr2bTax: number | null;
  matchStatus: Gstr2bMatchStatus;
  purchaseId?: string;
  itcClassification?: string;
}

interface ItcClassificationAuditItem {
  id: string;
  purchaseId: string;
  purchaseNo: string;
  supplierName: string;
  previousStatus: string;
  newStatus: string;
  changedBy: string;
  timestamp: string;
}

interface PreExportPromptState {
  isOpen: boolean;
  title: string;
  exportType: 'EXCEL_XLSX' | 'CSV' | 'PDF' | 'ZIP' | 'GSTN_JSON';
  csvSection?: 'GSTR-1' | 'GSTR-3B' | 'HSN-SAC' | 'TAX-RATE' | 'FULL-CA-PACK';
  pdfKind?: GstPdfReportKind;
}

export const GstView: React.FC = () => {
  const {
    business,
    customers = [],
    suppliers = [],
    invoices,
    purchases,
    expenses = [],
    salesReturns = [],
    purchaseReturns = [],
    products = [],
    updateProduct,
    currentStaff,
    isCurrentStaffOwner,
    hasPermission,
    setActiveView,
    setCurrentStaff,
    staff,
    language = 'en',
  } = useShop();

  const [nonGstActiveTab, setNonGstActiveTab] = useState<
    'sales' | 'purchases' | 'outstanding' | 'expenses_stock' | 'pnl_cashflow'
  >('sales');
  const [showHistoricalGstInUnregistered, setShowHistoricalGstInUnregistered] = useState(false);

  const openGstSettingsProfile = () => {
    try {
      localStorage.setItem('vyaparise_open_settings_tab', 'tax_legal');
    } catch {
      // ignore storage errors
    }
    setActiveView('settings');
  };

  const tr = useCallback(
    (en: string, hi: string, hinglish?: string) => {
      if (language === 'hi') return hi;
      if (language === 'hinglish') return hinglish || en;
      return en;
    },
    [language]
  );

  // RBAC: Statutory GST reports are restricted to Owner and Accountant roles
  const canViewGst = useMemo(() => {
    if (isCurrentStaffOwner || currentStaff?.isOwner) return true;
    if (currentStaff?.role === 'accountant') return true;
    if (Array.isArray(currentStaff?.roles) && currentStaff.roles.includes('accountant')) return true;
    if (currentStaff?.permissions?.viewGst) return true;
    return hasPermission('gst', 'view');
  }, [isCurrentStaffOwner, currentStaff, hasPermission]);

  // 8-Workspace Navigation State (Starts cleanly on OVERVIEW without crowded tables)
  const [activeWorkspace, setActiveWorkspace] = useState<GstWorkspacePage>('OVERVIEW');
  const [gstr1SubTab, setGstr1SubTab] = useState<Gstr1SubPage>('B2B');

  // Company & Branch Filter State
  const [availableBranches, setAvailableBranches] = useState<
    Array<{ id: string; branchName: string; branchCode: string }>
  >([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('ALL');
  const [financialYear, setFinancialYear] = useState<string>('2025-26');
  const [datePreset, setDatePreset] = useState<string>('all_active');
  const [fromDate, setFromDate] = useState<string>('2026-01-01');
  const [toDate, setToDate] = useState<string>('2026-12-31');

  // Sub-filters for HSN/SAC workspace (including May 2025+ Table 12 B2B/B2C split)
  const [hsnDirection, setHsnDirection] = useState<'outward' | 'inward'>('outward');
  const [hsnTable12SplitMode, setHsnTable12SplitMode] = useState<'COMBINED' | 'B2B' | 'B2C'>('COMBINED');
  const [hsnSearch, setHsnSearch] = useState<string>('');
  const [editingHsnRow, setEditingHsnRow] = useState<{
    originalHsn: string;
    description: string;
    newHsn: string;
    newUqc: string;
  } | null>(null);

  // Tax Rate Summary mode
  const [taxRateViewMode, setTaxRateViewMode] = useState<'BOTH' | 'OUTWARD' | 'INWARD'>('BOTH');

  // B2C Small Drill-down Modal State
  const [b2csDrillDownGroup, setB2csDrillDownGroup] = useState<{
    placeOfSupply: string;
    taxRate: number;
  } | null>(null);

  // Pre-Export Confirmation Dialog State
  const [preExportPrompt, setPreExportPrompt] = useState<PreExportPromptState>({
    isOpen: false,
    title: '',
    exportType: 'EXCEL_XLSX',
  });

  // Fetch Branches from Company-Branch Bootstrap
  const fetchBranchesList = useCallback(async () => {
    try {
      const res = await fetch('/api/company-branch/bootstrap', {
        headers: {
          'x-user-id': business.id || 'usr_owner_1',
          'x-user-name': business.ownerName || 'Rajesh Sharma',
          'x-user-email': business.email || 'owner@vyaparrise.in',
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.branches)) {
          setAvailableBranches(
            data.branches
              .filter((b: any) => b.status === 'Active')
              .map((b: any) => ({
                id: b.id,
                branchName: b.branchName,
                branchCode: b.branchCode,
              }))
          );
        }
      }
    } catch {
      // ignore if offline
    }
  }, [business.id, business.ownerName, business.email]);

  useEffect(() => {
    fetchBranchesList();
  }, [fetchBranchesList]);

  // Modals & Dropdowns
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isWhatsappModalOpen, setIsWhatsappModalOpen] = useState(false);
  const [isWhatsAppHubOpen, setIsWhatsAppHubOpen] = useState(false);
  const [whatsAppHubPayload, setWhatsAppHubPayload] = useState<
    WhatsAppModalInitialPayload | undefined
  >(undefined);
  const [isDownloadDropdownOpen, setIsDownloadDropdownOpen] = useState(false);
  const [isCaModalOpen, setIsCaModalOpen] = useState(false);
  const [editingCaId, setEditingCaId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);

  // CA Contact list
  const [caContacts, setCaContacts] = useState<CaContact[]>(() => {
    try {
      const saved = localStorage.getItem('vyaprix_ca_contacts');
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: '1',
              name: 'CA Sunil Sharma',
              email: 'ca.sharma@taxassociates.in',
              phone: '9876543210',
              firmName: 'Sharma & Associates Chartered Accountants',
              notes: 'Primary GST & Statutory Auditor',
              isDefault: true,
            },
          ];
    } catch {
      return [
        {
          id: '1',
          name: 'CA Sunil Sharma',
          email: 'ca.sharma@taxassociates.in',
          phone: '9876543210',
          firmName: 'Sharma & Associates Chartered Accountants',
          notes: 'Primary GST & Statutory Auditor',
          isDefault: true,
        },
      ];
    }
  });

  // Report Share / Export History
  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('vyaprix_gst_audit_history_v2');
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'EXP-2026-001',
              report: 'Multi-Sheet GST Master Workbook (.xlsx)',
              companyName: business.name || 'GOLDEN BAZAAR',
              branchScope: 'All Branches (Consolidated)',
              period: '01 Jan 2026 to 28 Feb 2026',
              generatedOn: '2026-02-05T11:24:00.000Z',
              generatedBy: 'Owner',
              actionType: 'Excel Master Workbook (.xlsx)',
              status: 'Completed',
              recipient: 'ca.sharma@taxassociates.in',
            },
          ];
    } catch {
      return [];
    }
  });

  // ITC Eligibility Status mapping per Purchase Bill
  const [itcStatuses, setItcStatuses] = useState<Record<string, ItcEligibilityStatus>>(() => {
    try {
      const saved = localStorage.getItem('vyaprix_itc_statuses');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // ITC Classification Audit Trail
  const [itcAuditLog, setItcAuditLog] = useState<ItcClassificationAuditItem[]>(() => {
    try {
      const saved = localStorage.getItem('vyaprix_itc_audit_log_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // GSTR-2B Imported Bills & Pending Preview State
  const [gstr2bImportedBills, setGstr2bImportedBills] = useState<Gstr2bImportedBill[]>([]);
  const [gstr2bPendingPreview, setGstr2bPendingPreview] = useState<{
    fileName: string;
    records: Gstr2bImportedBill[];
    invalidGstinCount: number;
  } | null>(null);
  const [gstr2bFilterStatus, setGstr2bFilterStatus] = useState<string>('ALL');

  const handleUpdateItcStatus = (
    purchaseId: string,
    status: ItcEligibilityStatus,
    purchaseNo?: string,
    supplierName?: string
  ) => {
    const prevStatus = itcStatuses[purchaseId] || 'Available';
    const updated = { ...itcStatuses, [purchaseId]: status };
    setItcStatuses(updated);
    localStorage.setItem('vyaprix_itc_statuses', JSON.stringify(updated));

    const auditEntry: ItcClassificationAuditItem = {
      id: `itc-aud-${Date.now()}`,
      purchaseId,
      purchaseNo: purchaseNo || purchaseId,
      supplierName: supplierName || 'Supplier',
      previousStatus: prevStatus === 'Available' ? 'Eligible' : prevStatus,
      newStatus: status === 'Available' ? 'Eligible' : status,
      changedBy: currentStaff?.name || 'Owner',
      timestamp: new Date().toISOString(),
    };
    const nextAudit = [auditEntry, ...itcAuditLog].slice(0, 50);
    setItcAuditLog(nextAudit);
    localStorage.setItem('vyaprix_itc_audit_log_v1', JSON.stringify(nextAudit));
  };

  useEffect(() => {
    localStorage.setItem('vyaprix_ca_contacts', JSON.stringify(caContacts));
  }, [caContacts]);

  useEffect(() => {
    localStorage.setItem('vyaprix_gst_audit_history_v2', JSON.stringify(reportHistory));
  }, [reportHistory]);

  // Apply Date Range Presets
  const handlePresetChange = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');

    switch (preset) {
      case 'all_active':
        setFromDate('2025-04-01');
        setToDate('2027-03-31');
        break;
      case 'feb_2026':
        setFromDate('2026-02-01');
        setToDate('2026-02-28');
        break;
      case 'jan_2026':
        setFromDate('2026-01-01');
        setToDate('2026-01-31');
        break;
      case 'aug_2024_check':
        setFromDate('2024-08-01');
        setToDate('2024-08-31');
        break;
      case 'q4_2026':
        setFromDate('2026-01-01');
        setToDate('2026-03-31');
        break;
      case 'fy_2025_26':
        setFinancialYear('2025-26');
        setFromDate('2025-04-01');
        setToDate('2026-03-31');
        break;
      case 'fy_2026_27':
        setFinancialYear('2026-27');
        setFromDate('2026-04-01');
        setToDate('2027-03-31');
        break;
      case 'this_month': {
        const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
        setFromDate(`${y}-${m}-01`);
        setToDate(`${y}-${m}-${String(lastDay).padStart(2, '0')}`);
        break;
      }
      default:
        break;
    }
  };

  const handleResetFilters = () => {
    setSelectedBranchId('ALL');
    setFinancialYear('2025-26');
    setDatePreset('all_active');
    setFromDate('2026-01-01');
    setToDate('2026-12-31');
    setHsnSearch('');
    setStatusMessage({
      type: 'success',
      text: tr(
        'GST filters reset to All Branches (Jan – Dec 2026).',
        'GST फ़िल्टर सभी शाखाओं पर रीसेट किए गए।',
        'GST filters All Branches par reset ho gaye.'
      ),
    });
  };

  // Comprehensive GST Calculation Engine
  const reportPack = useMemo(() => {
    return generateComprehensiveGstReport({
      business,
      invoices,
      purchases,
      salesReturns,
      purchaseReturns,
      fromDate,
      toDate,
      itcStatuses,
      branchId: selectedBranchId,
    });
  }, [
    business,
    invoices,
    purchases,
    salesReturns,
    purchaseReturns,
    fromDate,
    toDate,
    itcStatuses,
    selectedBranchId,
  ]);

  // Detailed 8-Status GSTR-2B Reconciliation Engine
  const reconciliationRows = useMemo<Gstr2bReconciliationRow[]>(() => {
    const rows: Gstr2bReconciliationRow[] = [];
    const matched2bIds = new Set<string>();

    reportPack.filteredPurchases.forEach((pur) => {
      const regTaxable =
        pur.taxableAmount !== undefined ? pur.taxableAmount : pur.grandTotal - pur.taxAmount;
      const regTax = pur.taxAmount || 0;
      const status = itcStatuses[pur.id] || 'Available';
      const itcLabel = status === 'Available' ? 'Eligible' : status;

      if (gstr2bImportedBills.length === 0) {
        const hasGstin = Boolean(pur.supplierGstin && pur.supplierGstin.trim().length === 15);
        let matchStatus: Gstr2bMatchStatus = 'Matched';
        if (status === 'Review Required') {
          matchStatus = 'Pending Review';
        } else if (!pur.supplierGstin) {
          matchStatus = 'Missing in GSTR-2B';
        } else if (!hasGstin) {
          matchStatus = 'Mismatched GSTIN';
        }
        rows.push({
          id: `rec-${pur.id}`,
          purchaseId: pur.id,
          purchaseNo: pur.purchaseNo,
          supplierName: pur.supplierName,
          supplierGstin: pur.supplierGstin || 'Unregistered',
          billDate: pur.date,
          registerTaxable: regTaxable,
          registerTax: regTax,
          gstr2bTaxable: hasGstin ? regTaxable : null,
          gstr2bTax: hasGstin ? regTax : null,
          matchStatus,
          itcClassification: itcLabel,
        });
      } else {
        // Find by exact invoice number or same supplier/amount
        const exactInvMatch = gstr2bImportedBills.find(
          (b) => b.invoiceNo.trim().toLowerCase() === pur.purchaseNo.trim().toLowerCase()
        );
        const fuzzyMatch =
          exactInvMatch ||
          gstr2bImportedBills.find(
            (b) =>
              !matched2bIds.has(b.id) &&
              ((b.supplierGstin &&
                pur.supplierGstin &&
                b.supplierGstin.toUpperCase() === pur.supplierGstin.toUpperCase()) ||
                Math.abs(b.taxableValue - regTaxable) < 2)
          );

        if (fuzzyMatch) {
          matched2bIds.add(fuzzyMatch.id);
          const gstinMatches =
            (fuzzyMatch.supplierGstin || '').trim().toUpperCase() ===
            (pur.supplierGstin || '').trim().toUpperCase();
          const invNoMatches =
            fuzzyMatch.invoiceNo.trim().toLowerCase() === pur.purchaseNo.trim().toLowerCase();
          const taxableMatches = Math.abs(fuzzyMatch.taxableValue - regTaxable) <= 1;
          const taxMatches = Math.abs(fuzzyMatch.totalTax - regTax) <= 1;

          let computedStatus: Gstr2bMatchStatus = 'Matched';
          if (!gstinMatches) {
            computedStatus = 'Mismatched GSTIN';
          } else if (!invNoMatches) {
            computedStatus = 'Mismatched Invoice Number';
          } else if (!taxableMatches) {
            computedStatus = 'Mismatched Taxable Value';
          } else if (!taxMatches) {
            computedStatus = 'Mismatched Tax Amount';
          } else if (status === 'Review Required') {
            computedStatus = 'Pending Review';
          }

          rows.push({
            id: `rec-${pur.id}`,
            purchaseId: pur.id,
            purchaseNo: pur.purchaseNo,
            supplierName: pur.supplierName,
            supplierGstin: pur.supplierGstin || 'Unregistered',
            billDate: pur.date,
            registerTaxable: regTaxable,
            registerTax: regTax,
            gstr2bTaxable: fuzzyMatch.taxableValue,
            gstr2bTax: fuzzyMatch.totalTax,
            matchStatus: computedStatus,
            itcClassification: itcLabel,
          });
        } else {
          rows.push({
            id: `rec-${pur.id}`,
            purchaseId: pur.id,
            purchaseNo: pur.purchaseNo,
            supplierName: pur.supplierName,
            supplierGstin: pur.supplierGstin || 'Unregistered',
            billDate: pur.date,
            registerTaxable: regTaxable,
            registerTax: regTax,
            gstr2bTaxable: null,
            gstr2bTax: null,
            matchStatus: 'Missing in GSTR-2B',
            itcClassification: itcLabel,
          });
        }
      }
    });

    // Any imported GSTR-2B bill not found in purchase register
    gstr2bImportedBills.forEach((b) => {
      if (!matched2bIds.has(b.id)) {
        rows.push({
          id: `rec-2b-${b.id}`,
          purchaseNo: b.invoiceNo,
          supplierName: b.supplierName,
          supplierGstin: b.supplierGstin,
          billDate: b.invoiceDate,
          registerTaxable: 0,
          registerTax: 0,
          gstr2bTaxable: b.taxableValue,
          gstr2bTax: b.totalTax,
          matchStatus: 'Missing in Purchase Register',
          itcClassification: 'Pending Review',
        });
      }
    });

    if (gstr2bFilterStatus === 'ALL') return rows;
    return rows.filter((r) => r.matchStatus === gstr2bFilterStatus);
  }, [reportPack.filteredPurchases, gstr2bImportedBills, itcStatuses, gstr2bFilterStatus]);

  // Step 1 of GSTR-2B Import: Parse & Show Preview + Validation Results before confirming
  const handleGstr2bFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = String(ev.target?.result || '');
        const list: Gstr2bImportedBill[] = [];
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          const b2bList =
            parsed?.data?.docdata?.b2b || parsed?.b2b || (Array.isArray(parsed) ? parsed : []);
          b2bList.forEach((sup: any, sIdx: number) => {
            if (Array.isArray(sup.inv)) {
              sup.inv.forEach((inv: any, iIdx: number) => {
                list.push({
                  id: `2b-${sIdx}-${iIdx}`,
                  supplierGstin: sup.ctin || sup.gstin || '',
                  supplierName: sup.trdnm || sup.supplierName || 'GST Supplier',
                  invoiceNo: inv.inum || inv.invoiceNo || `INV-${iIdx}`,
                  invoiceDate: inv.dt || inv.date || fromDate,
                  taxableValue: Number(inv.txval ?? inv.taxableValue ?? 0),
                  totalTax: Number(
                    (inv.igst || 0) + (inv.cgst || 0) + (inv.sgst || 0) || inv.totalTax || 0
                  ),
                  itcAvailable: inv.itcavl !== 'N',
                });
              });
            } else if (sup.invoiceNo || sup.purchaseNo) {
              list.push({
                id: `2b-${sIdx}`,
                supplierGstin: sup.supplierGstin || sup.gstin || '',
                supplierName: sup.supplierName || 'Supplier',
                invoiceNo: sup.invoiceNo || sup.purchaseNo,
                invoiceDate: sup.invoiceDate || sup.date || fromDate,
                taxableValue: Number(sup.taxableValue || 0),
                totalTax: Number(sup.totalTax || sup.taxAmount || 0),
                itcAvailable: true,
              });
            }
          });
        } else {
          const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
          lines.slice(1).forEach((line, idx) => {
            const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
            list.push({
              id: `2b-csv-${idx}`,
              supplierGstin: cols[0] || '',
              supplierName: cols[1] || 'Supplier',
              invoiceNo: cols[2] || `BILL-${idx + 1}`,
              invoiceDate: cols[3] || fromDate,
              taxableValue: Number(cols[4] || 0),
              totalTax: Number(cols[5] || 0),
              itcAvailable: true,
            });
          });
        }

        const invalidGstinCount = list.filter(
          (b) => !b.supplierGstin || b.supplierGstin.trim().length !== 15
        ).length;

        setGstr2bPendingPreview({
          fileName: file.name,
          records: list,
          invalidGstinCount,
        });
      } catch {
        setStatusMessage({
          type: 'warning',
          text: 'Could not parse GSTR-2B file. Ensure valid GSTR-2B JSON or CSV format.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmGstr2bImport = () => {
    if (!gstr2bPendingPreview) return;
    setGstr2bImportedBills(gstr2bPendingPreview.records);
    setStatusMessage({
      type: 'success',
      text: `GSTR-2B statement "${gstr2bPendingPreview.fileName}" confirmed (${gstr2bPendingPreview.records.length} supplier invoices reconciled).`,
    });
    setGstr2bPendingPreview(null);
    celebrateTaskCompletion('GSTR-2B Import Confirmed & Reconciled!');
  };

  // Filtered HSN list with May 2025+ Table 12 B2B/B2C split support
  const activeHsnRows = useMemo(() => {
    let base = reportPack.outwardHsnSummary;
    if (hsnDirection === 'inward') {
      base = reportPack.inwardHsnSummary;
    } else if (hsnTable12SplitMode === 'B2B' && reportPack.outwardHsnB2B) {
      base = reportPack.outwardHsnB2B;
    } else if (hsnTable12SplitMode === 'B2C' && reportPack.outwardHsnB2C) {
      base = reportPack.outwardHsnB2C;
    }

    if (!hsnSearch.trim()) return base;
    const q = hsnSearch.toLowerCase();
    return base.filter(
      (r) =>
        r.hsnCode.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
    );
  }, [reportPack, hsnDirection, hsnTable12SplitMode, hsnSearch]);

  // HSN Validation Warnings (missing/short HSN codes)
  const invalidHsnCount = useMemo(() => {
    return activeHsnRows.filter(
      (r) => !r.hsnCode || r.hsnCode === '9999' || r.hsnCode.trim().length < 4
    ).length;
  }, [activeHsnRows]);

  const handleSaveHsnCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHsnRow || !editingHsnRow.newHsn.trim()) return;
    const cleanHsn = editingHsnRow.newHsn.trim();
    let updatedCount = 0;
    products.forEach((prod) => {
      if (
        prod.hsnCode === editingHsnRow.originalHsn ||
        prod.name.toLowerCase().includes(editingHsnRow.description.toLowerCase().slice(0, 12))
      ) {
        updateProduct(prod.id, { hsnCode: cleanHsn, unit: editingHsnRow.newUqc });
        updatedCount++;
      }
    });
    setEditingHsnRow(null);
    setStatusMessage({
      type: 'success',
      text: `HSN code updated to ${cleanHsn} (${updatedCount || 1} catalogue item(s) updated).`,
    });
    celebrateTaskCompletion(`HSN ${cleanHsn} updated!`);
  };

  // Default CA contact
  const defaultCa = useMemo(
    () => caContacts.find((c) => c.isDefault) || caContacts[0],
    [caContacts]
  );

  // Email & WhatsApp Form State
  const [emailTo, setEmailTo] = useState(defaultCa?.email || '');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [saveCaEmail, setSaveCaEmail] = useState(false);

  const [whatsappPhone, setWhatsappPhone] = useState(defaultCa?.phone || '');
  const [whatsappMessage, setWhatsappMessage] = useState('');
  const [attachPdfWithWhatsapp, setAttachPdfWithWhatsapp] = useState(true);

  useEffect(() => {
    if (defaultCa) {
      setEmailTo(defaultCa.email);
      setWhatsappPhone(defaultCa.phone);
    }
  }, [defaultCa]);

  const activeBranchLabel = useMemo(() => {
    if (selectedBranchId === 'ALL') return 'All Branches (Consolidated)';
    const found = availableBranches.find((b) => b.id === selectedBranchId);
    return found ? `${found.branchName} (${found.branchCode})` : selectedBranchId;
  }, [selectedBranchId, availableBranches]);

  const periodDisplayLabel = `${formatDate(fromDate)} to ${formatDate(toDate)}`;

  useEffect(() => {
    setEmailSubject(
      `GST Statutory Report (${activeWorkspace}) — ${business.name} [${activeBranchLabel}] — ${periodDisplayLabel}`
    );
    setEmailMessage(
      `Dear ${defaultCa?.name || 'Sir/Madam'},\n\nPlease find the GST compliance summary and CA review figures for ${business.name} (GSTIN: ${business.gstin || 'Unregistered'}, Scope: ${activeBranchLabel}) for the period ${periodDisplayLabel}:\n\n• Outward Taxable Turnover: ${formatCurrency(reportPack.gstr1.totals.netTaxableValue)}\n• Total Output Tax (GSTR-1): ${formatCurrency(reportPack.gstr1.totals.netTotalTax)}\n• Eligible Input Tax Credit (ITC): ${formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}\n• Estimated Net GST Payable in Cash (GSTR-3B): ${formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}\n\nKindly review the figures before statutory filing.\n\nRegards,\n${business.name}`
    );
  }, [
    isEmailModalOpen,
    activeWorkspace,
    periodDisplayLabel,
    business,
    reportPack,
    defaultCa,
    activeBranchLabel,
  ]);

  useEffect(() => {
    setWhatsappMessage(
      `Hello *${defaultCa?.name || 'CA Team'}*,\n\nPlease find the GST Filing Summary for *${business.name}* (GSTIN: *${business.gstin || 'N/A'}*)\nBranch Scope: *${activeBranchLabel}*\nPeriod: *${periodDisplayLabel}*\n\n📊 *Key Statutory Figures:*\n• Net Taxable Sales: *${formatCurrency(reportPack.gstr1.totals.netTaxableValue)}*\n• Output GST (GSTR-1): *${formatCurrency(reportPack.gstr1.totals.netTotalTax)}*\n• Eligible ITC (GSTR-3B): *${formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}*\n• Estimated Net Cash GST Payable: *${formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}*\n• HSN Codes Reported: *${reportPack.outwardHsnSummary.length}*\n\nKindly review for GST return filing.`
    );
  }, [
    isWhatsappModalOpen,
    activeWorkspace,
    periodDisplayLabel,
    business,
    reportPack,
    defaultCa,
    activeBranchLabel,
  ]);

  const recordHistoryEntry = (
    actionType: string,
    reportName: string = activeWorkspace,
    recipient?: string
  ) => {
    const newItem: ReportHistoryItem = {
      id: `EXP-${new Date().getFullYear()}-${String(reportHistory.length + 1).padStart(3, '0')}`,
      report: reportName,
      companyName: business.name,
      branchScope: activeBranchLabel,
      period: periodDisplayLabel,
      generatedOn: new Date().toISOString(),
      generatedBy: currentStaff?.name || 'Owner',
      actionType,
      status: 'Completed',
      recipient,
    };
    setReportHistory((prev) => [newItem, ...prev]);
  };

  // Open Pre-Export Confirmation Modal before downloading
  const requestConfirmedExport = (
    exportType: PreExportPromptState['exportType'],
    title: string,
    csvSection?: PreExportPromptState['csvSection'],
    pdfKind?: GstPdfReportKind
  ) => {
    setIsDownloadDropdownOpen(false);
    setPreExportPrompt({
      isOpen: true,
      title,
      exportType,
      csvSection,
      pdfKind,
    });
  };

  // Execute confirmed export
  const executeConfirmedExport = async () => {
    const { exportType, csvSection, pdfKind, title } = preExportPrompt;
    setPreExportPrompt((prev) => ({ ...prev, isOpen: false }));

    if (exportType === 'EXCEL_XLSX') {
      await handleExportMultiSheetExcel();
    } else if (exportType === 'CSV' && csvSection) {
      handleExportCsv(csvSection);
    } else if (exportType === 'PDF') {
      handleExportSpecificPdf(pdfKind || 'CA_STATUTORY', title);
    } else if (exportType === 'ZIP') {
      await handleDownloadAllGstZip();
    } else if (exportType === 'GSTN_JSON') {
      await handleGstPortalExport();
    }
  };

  // Export Multi-Sheet .xlsx Master Workbook
  const handleExportMultiSheetExcel = async () => {
    try {
      const blob = await buildMultiSheetGstExcelBlob({
        reportPack,
        business,
        branchScopeLabel: activeBranchLabel,
        financialYear,
        fromDate,
        toDate,
        itcStatuses,
        reconciliationRows,
      });
      const filename = `VYAPARRISE_GST_Master_Workbook_${fromDate}_to_${toDate}.xlsx`;
      downloadBlobFile(blob, filename);
      recordHistoryEntry('Excel Master Workbook (.xlsx)', '12-Sheet GST Master Workbook');
      celebrateTaskCompletion('12-Sheet Excel Master Workbook (.xlsx) downloaded!');
      setStatusMessage({
        type: 'success',
        text: `Multi-sheet Excel workbook downloaded (${filename}) with 12 separate worksheets.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'warning',
        text: `Could not generate Excel workbook: ${err?.message || err}`,
      });
    }
  };

  // Export CSV (Individual Schedule or Full CA Pack)
  const handleExportCsv = (
    section: 'GSTR-1' | 'GSTR-3B' | 'HSN-SAC' | 'TAX-RATE' | 'FULL-CA-PACK'
  ) => {
    setIsDownloadDropdownOpen(false);
    const csv = buildGstReportCsv(reportPack, business, section);
    const filename = `VYAPARRISE_GST_${section}_${fromDate}_to_${toDate}.csv`;
    downloadCsvFile(csv, filename);
    recordHistoryEntry(`CSV Export (${section})`, section);
    celebrateTaskCompletion(`${section} CSV exported for CA review!`);
    setStatusMessage({
      type: 'success',
      text: `${section} CSV downloaded (${filename}). Ready for Excel / Tally / CA review.`,
    });
  };

  // Export any of the 6 Professional PDF Reports
  const handleExportSpecificPdf = (kind: GstPdfReportKind, title: string) => {
    setIsDownloadDropdownOpen(false);
    const html =
      kind === 'CA_STATUTORY'
        ? generateCaStatutoryGstPdfHtml(reportPack, business)
        : generateSpecificGstPdfHtml({
            kind,
            reportPack,
            business,
            branchScopeLabel: activeBranchLabel,
            financialYear,
            fromDate,
            toDate,
            reconciliationRows,
          });
    exportHtmlDocumentAsPdf(html, `VYAPARRISE_${kind}_${fromDate}_to_${toDate}`, true);
    recordHistoryEntry(`PDF Report (${kind})`, title);
    celebrateTaskCompletion(`${title} prepared!`);
    setStatusMessage({
      type: 'success',
      text: `${title} generated and ready for printing or saving as PDF.`,
    });
  };

  // One-Click Download Complete CA ZIP Pack (Including Multi-Sheet .xlsx, CSVs, PDF & GSTN JSON)
  const [isZippingGst, setIsZippingGst] = useState(false);
  const [zipProgress, setZipProgress] = useState<number | null>(null);

  const handleDownloadAllGstZip = async () => {
    try {
      setIsZippingGst(true);
      setZipProgress(15);

      const excelBlob = await buildMultiSheetGstExcelBlob({
        reportPack,
        business,
        branchScopeLabel: activeBranchLabel,
        financialYear,
        fromDate,
        toDate,
        itcStatuses,
        reconciliationRows,
      });
      const excelArrayBuffer = await excelBlob.arrayBuffer();

      const gstr1Csv = buildGstReportCsv(reportPack, business, 'GSTR-1');
      const gstr3bCsv = buildGstReportCsv(reportPack, business, 'GSTR-3B');
      const hsnCsv = buildGstReportCsv(reportPack, business, 'HSN-SAC');
      const taxRateCsv = buildGstReportCsv(reportPack, business, 'TAX-RATE');
      const fullCaCsv = buildGstReportCsv(reportPack, business, 'FULL-CA-PACK');
      const caHtml = generateCaStatutoryGstPdfHtml(reportPack, business);
      const gstnJson = JSON.stringify(
        {
          gstin: business.gstin || '09AABCA1234D1Z2',
          fp: `${fromDate.substring(5, 7)}${fromDate.substring(0, 4)}`,
          b2b: reportPack.gstr1.b2b,
          b2cl: reportPack.gstr1.b2cLarge,
          b2cs: reportPack.gstr1.b2cSmall,
          hsn: {
            hsn_b2b: reportPack.outwardHsnB2B || reportPack.outwardHsnSummary,
            hsn_b2c: reportPack.outwardHsnB2C || [],
          },
        },
        null,
        2
      );

      const files: FileToZip[] = [
        {
          filename: `01_GST_Master_Workbook_12_Sheets_${fromDate}_to_${toDate}.xlsx`,
          content: new Uint8Array(excelArrayBuffer),
        },
        { filename: `02_GSTR-1_Outward_Supplies_${fromDate}_to_${toDate}.csv`, content: gstr1Csv },
        { filename: `03_GSTR-3B_Summary_ITC_${fromDate}_to_${toDate}.csv`, content: gstr3bCsv },
        { filename: `04_Table12_HSN_SAC_Summary_${fromDate}_to_${toDate}.csv`, content: hsnCsv },
        { filename: `05_Tax_Rate_Wise_Summary_${fromDate}_to_${toDate}.csv`, content: taxRateCsv },
        { filename: `06_Full_CA_Audit_Master_${fromDate}_to_${toDate}.csv`, content: fullCaCsv },
        { filename: `07_CA_Statutory_Report_${fromDate}_to_${toDate}.html`, content: caHtml },
        { filename: `08_GSTN_Offline_GSTR1_${fromDate}_to_${toDate}.json`, content: gstnJson },
      ];

      await downloadFilesAsZip(
        `VYAPARRISE_Complete_CA_GST_Pack_${fromDate}_to_${toDate}.zip`,
        files,
        (pct) => {
          setZipProgress(pct);
        }
      );

      recordHistoryEntry('Complete CA ZIP Pack (8 Files)', 'Full GST Pack + .xlsx');
      celebrateTaskCompletion('Complete CA ZIP Pack (including 12-sheet .xlsx) downloaded!');
      setStatusMessage({
        type: 'success',
        text: `Complete CA GST ZIP pack downloaded (${files.length} files including 12-sheet Excel .xlsx workbook).`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'warning',
        text: `Failed to create GST ZIP: ${err.message || err}`,
      });
    } finally {
      setIsZippingGst(false);
      setZipProgress(null);
    }
  };

  // Official GSTN-Compatible Offline JSON Export
  const handleGstPortalExport = async () => {
    setIsDownloadDropdownOpen(false);
    const fallbackJson = {
      gstin: business.gstin || '09AABCA1234D1Z2',
      fp: `${fromDate.substring(5, 7)}${fromDate.substring(0, 4)}`,
      periodFrom: fromDate,
      periodTo: toDate,
      b2b: reportPack.gstr1.b2b,
      b2cl: reportPack.gstr1.b2cLarge,
      b2cs: reportPack.gstr1.b2cSmall,
      cdnr: reportPack.gstr1.creditDebitNotes,
      doc_issue: reportPack.gstr1.documentSummary,
      hsn: {
        hsn_b2b: reportPack.outwardHsnB2B || reportPack.outwardHsnSummary,
        hsn_b2c: reportPack.outwardHsnB2C || [],
      },
    };
    const blob = new Blob([JSON.stringify(fallbackJson, null, 2)], {
      type: 'application/json',
    });
    downloadBlobFile(blob, `GSTN_Offline_GSTR1_${fromDate}_to_${toDate}.json`);
    recordHistoryEntry('GSTN Offline JSON Export', 'GSTN V1.4 JSON');
    celebrateTaskCompletion('GSTN-compatible JSON file downloaded for offline upload!');
    setStatusMessage({
      type: 'success',
      text: 'GSTN-compatible JSON downloaded. Note: Downloading this JSON is for offline preparation; final return filing must be completed on the official GST Portal (gst.gov.in).',
    });
  };

  const handlePrepareEmailDraft = (e: React.FormEvent) => {
    e.preventDefault();
    setIsEmailModalOpen(false);

    if (
      saveCaEmail &&
      !caContacts.some((c) => c.email.toLowerCase() === emailTo.toLowerCase())
    ) {
      const newContact: CaContact = {
        id: `ca-${Date.now()}`,
        name: emailTo.split('@')[0],
        email: emailTo,
        phone: whatsappPhone,
        firmName: 'Tax Advisory Firm',
        isDefault: false,
      };
      setCaContacts((prev) => [...prev, newContact]);
    }

    const mailtoUrl = `mailto:${encodeURIComponent(emailTo)}?subject=${encodeURIComponent(
      emailSubject
    )}&body=${encodeURIComponent(emailMessage)}`;
    window.location.href = mailtoUrl;

    recordHistoryEntry('Email Draft Opened in Mail App', activeWorkspace, emailTo);
    setStatusMessage({
      type: 'success',
      text: `Email draft opened in your default mail client for ${emailTo}. Please review and click Send inside your email app.`,
    });
  };

  const handleSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    setIsWhatsappModalOpen(false);

    if (attachPdfWithWhatsapp) {
      const html = generateCaStatutoryGstPdfHtml(reportPack, business);
      exportHtmlDocumentAsPdf(
        html,
        `CA_GST_Statutory_Report_${fromDate}_to_${toDate}`,
        true
      );
    }

    triggerWhatsAppLinkLaunch(whatsappPhone, whatsappMessage);
    recordWhatsAppCommunicationLog({
      category: 'gst_ca_report',
      mode: 'manual',
      recipientType: 'ca',
      recipientName: defaultCa?.name || 'CA / Tax Advisor',
      recipientPhone: whatsappPhone,
      amount: reportPack.gstr3b.totals.totalNetCashLiability,
      dueDate: toDate,
      referenceNo: `${activeWorkspace} (${fromDate} to ${toDate})`,
      attachmentName: attachPdfWithWhatsapp
        ? `CA_GST_Statutory_Report_${fromDate}_to_${toDate}.pdf`
        : undefined,
      messagePreview: whatsappMessage.substring(0, 140),
      status: 'Dispatched',
    });

    recordHistoryEntry('WhatsApp Opened with Prepared Summary', activeWorkspace, whatsappPhone);
    setStatusMessage({
      type: 'success',
      text: 'WhatsApp opened with pre-filled GST summary. Please press Send inside WhatsApp to deliver the message to your CA.',
    });
  };

  // Add or Edit CA contact
  const [newCa, setNewCa] = useState<Omit<CaContact, 'id'>>({
    name: '',
    email: '',
    phone: '',
    firmName: '',
    notes: '',
    isDefault: false,
  });

  const handleSaveCa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCa.name || !newCa.email) return;

    if (editingCaId) {
      setCaContacts((prev) =>
        prev.map((c) => {
          if (c.id === editingCaId) {
            return { id: c.id, ...newCa };
          }
          return newCa.isDefault ? { ...c, isDefault: false } : c;
        })
      );
      celebrateTaskCompletion('CA contact updated!');
    } else {
      const added: CaContact = {
        id: `ca-${Date.now()}`,
        ...newCa,
      };
      if (newCa.isDefault) {
        setCaContacts((prev) =>
          prev.map((c) => ({ ...c, isDefault: false })).concat(added)
        );
      } else {
        setCaContacts((prev) => [...prev, added]);
      }
      celebrateTaskCompletion('CA contact saved!');
    }

    setNewCa({
      name: '',
      email: '',
      phone: '',
      firmName: '',
      notes: '',
      isDefault: false,
    });
    setEditingCaId(null);
    setIsCaModalOpen(false);
  };

  const handleEditCa = (ca: CaContact) => {
    setEditingCaId(ca.id);
    setNewCa({
      name: ca.name,
      email: ca.email,
      phone: ca.phone,
      firmName: ca.firmName,
      notes: ca.notes || '',
      isDefault: ca.isDefault,
    });
    setIsCaModalOpen(true);
  };

  const handleDeleteCa = (id: string) => {
    setCaContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSetDefaultCa = (id: string) => {
    setCaContacts((prev) => prev.map((c) => ({ ...c, isDefault: c.id === id })));
  };

  // B2CS Drill-Down Invoices
  const b2csDrillDownInvoices = useMemo(() => {
    if (!b2csDrillDownGroup) return [];
    return reportPack.filteredInvoices.filter((inv) => {
      const hasGstin = Boolean(inv.customerGstin && inv.customerGstin.trim().length >= 15);
      if (hasGstin) return false;
      const pos = resolveStateDisplay(
        inv.customerStateCode,
        business.state
      );
      return pos === b2csDrillDownGroup.placeOfSupply;
    });
  }, [b2csDrillDownGroup, reportPack.filteredInvoices, business.state]);

  // Blocked / Pending ITC count for Top Card 2
  const blockedOrPendingItcCount = useMemo(() => {
    return reportPack.filteredPurchases.filter((p) => {
      const st = itcStatuses[p.id] || 'Available';
      return st !== 'Available';
    }).length;
  }, [reportPack.filteredPurchases, itcStatuses]);

  const eligiblePurchaseBillsCount = useMemo(() => {
    return reportPack.filteredPurchases.filter((p) => {
      const st = itcStatuses[p.id] || 'Available';
      return st === 'Available';
    }).length;
  }, [reportPack.filteredPurchases, itcStatuses]);

  const workspacePages: {
    id: GstWorkspacePage;
    label: string;
    shortDesc: string;
    badge: string;
  }[] = [
    {
      id: 'OVERVIEW',
      label: tr('1. GST Overview', '1. GST ओवरव्यू', '1. GST Overview'),
      shortDesc: tr(
        'Executive KPIs, tax period filters & dedicated workspace launcher',
        'मुख्य टैक्स कार्ड्स, फ़िल्टर और वर्कस्पेस नेविगेशन',
        'Executive KPIs, tax period filters & dedicated workspace launcher'
      ),
      badge: 'Home',
    },
    {
      id: 'GSTR-1',
      label: tr('2. GSTR-1', '2. GSTR-1 (बिक्री रिटर्न)', '2. GSTR-1'),
      shortDesc: tr(
        'B2B Invoices, B2C Large, B2C Small, Credit/Debit Notes & Document Series',
        'B2B चालान, B2C लार्ज, B2C स्मॉल, क्रेडिट/डेबिट नोट्स और दस्तावेज़ सारांश',
        'B2B Invoices, B2C Large, B2C Small, Credit/Debit Notes & Document Series'
      ),
      badge: `${reportPack.gstr1.totals.invoiceCount} Bills`,
    },
    {
      id: 'GSTR-3B',
      label: tr('3. GSTR-3B & ITC', '3. GSTR-3B और ITC', '3. GSTR-3B & ITC'),
      shortDesc: tr(
        'Table 3.1 Outward Supplies, Table 4 Eligible ITC & Table 6.1 Tax Offset',
        'टेबल 3.1 जावक आपूर्ति, टेबल 4 पात्र ITC और टेबल 6.1 टैक्स सेट-ऑफ',
        'Table 3.1 Outward Supplies, Table 4 Eligible ITC & Table 6.1 Tax Offset'
      ),
      badge: formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability, false),
    },
    {
      id: 'GSTR-2B',
      label: tr('4. GSTR-2B Reconciliation', '4. GSTR-2B मिलान', '4. GSTR-2B Reconciliation'),
      shortDesc: tr(
        'Upload GSTR-2B JSON/CSV, reconcile supplier bills & classify purchase ITC',
        'GSTR-2B अपलोड करें, खरीद बिलों का मिलान करें और ITC वर्गीकृत करें',
        'Upload GSTR-2B JSON/CSV, reconcile supplier bills & classify purchase ITC'
      ),
      badge: `${reconciliationRows.length} Bills`,
    },
    {
      id: 'HSN-SAC',
      label: tr('5. HSN / SAC Summary', '5. HSN / SAC सारांश', '5. HSN / SAC Summary'),
      shortDesc: tr(
        'Outward (B2B/B2C Table 12) & Inward HSN summary with validation & corrections',
        'जावक (B2B/B2C टेबल 12) और आवक HSN सारांश व सुधार',
        'Outward (B2B/B2C Table 12) & Inward HSN summary with validation & corrections'
      ),
      badge: `${reportPack.outwardHsnSummary.length} HSNs`,
    },
    {
      id: 'TAX-RATE',
      label: tr('6. Tax Rate Summary', '6. टैक्स दर सारांश', '6. Tax Rate Summary'),
      shortDesc: tr(
        'Slab-wise analysis across 0%, 3%, 5%, 12%, 18% & 28% for Sales & Purchases',
        '0%, 3%, 5%, 12%, 18% और 28% स्लैब के अनुसार बिक्री और खरीद टैक्स विश्लेषण',
        'Slab-wise analysis across 0%, 3%, 5%, 12%, 18% & 28% for Sales & Purchases'
      ),
      badge: '6 Slabs',
    },
    {
      id: 'CA-EXPORT',
      label: tr('7. CA Review & Export Centre', '7. CA समीक्षा और एक्सपोर्ट केंद्र', '7. CA Review & Export Centre'),
      shortDesc: tr(
        'CA Contact Book, 12-Sheet Excel (.xlsx), 6 PDF Reports, CSVs, GSTN JSON & ZIP Pack',
        'CA संपर्क पुस्तिका, 12-शीट एक्सेल (.xlsx), 6 PDF रिपोर्ट्स, CSV, JSON और ZIP पैक',
        'CA Contact Book, 12-Sheet Excel (.xlsx), 6 PDF Reports, CSVs, GSTN JSON & ZIP Pack'
      ),
      badge: 'Excel / PDF / ZIP',
    },
    {
      id: 'EXPORT-HISTORY',
      label: tr('8. GST Export History', '8. एक्सपोर्ट हिस्ट्री', '8. GST Export History'),
      shortDesc: tr(
        'Complete audit log of generated GST reports, formats, periods & CA shares',
        'जनरेट की गई सभी GST रिपोर्ट्स, फ़ॉर्मेट और CA शेयरिंग का ऑडिट लॉग',
        'Complete audit log of generated GST reports, formats, periods & CA shares'
      ),
      badge: `${reportHistory.length} Logs`,
    },
  ];

  if (!canViewGst) {
    const ownerProfile = staff?.find((s) => s.isOwner || s.role === 'owner');
    return (
      <div className="vy-view-container py-16 flex items-center justify-center">
        <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] shadow-lg text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              GST Reports &amp; Compliance Restricted
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Statutory tax returns (GSTR-1, GSTR-3B, ITC, and CA audit exports) contain confidential tax liability records. Access is restricted to the Business Owner and authorized Accountants.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveView('billing')}
              className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
            >
              Go to POS / Billing
            </button>
            {ownerProfile && (
              <button
                type="button"
                onClick={() => setCurrentStaff(ownerProfile)}
                className="px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold cursor-pointer"
              >
                Switch to Owner ({ownerProfile.name})
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isUnregisteredProfile = business.gstRegistrationType === 'unregistered';
  const isCompositionProfile = business.gstRegistrationType === 'composition';

  if (isUnregisteredProfile && !showHistoricalGstInUnregistered) {
    const totalSalesRevenue = reportPack.filteredInvoices.reduce((s, inv) => s + inv.grandTotal, 0);
    const totalPurchasesCost = reportPack.filteredPurchases.reduce((s, p) => s + p.grandTotal, 0);
    const embeddedPurchaseGst = reportPack.filteredPurchases.reduce((s, p) => s + (p.taxAmount || 0), 0);
    const totalCustomerReceivables = customers.reduce((s, c) => s + (c.outstandingBalance || 0), 0);
    const totalSupplierPayables = suppliers.reduce((s, sup) => s + (sup.outstandingBalance || 0), 0);
    const totalExpenses = expenses.reduce((s, ex) => s + (ex.amount || 0), 0);
    const totalStockCostValue = products.reduce((s, pr) => s + pr.stock * pr.purchasePrice, 0);
    const totalStockRetailValue = products.reduce((s, pr) => s + pr.stock * pr.sellingPrice, 0);
    const netBusinessProfit = totalSalesRevenue - totalPurchasesCost - totalExpenses;
    const cashInflow = reportPack.filteredInvoices.reduce((s, inv) => s + (inv.amountPaid || 0), 0);
    const cashOutflow =
      reportPack.filteredPurchases.reduce((s, p) => s + (p.amountPaid || 0), 0) + totalExpenses;

    return (
      <div className="vy-view-container space-y-4 pb-10">
        {/* Top Non-GST Registration Profile Header */}
        <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[11px] font-black uppercase tracking-wider">
                  Unregistered / Non-GST Business
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 text-[11px] font-bold">
                  State: {business.state} ({business.stateCode || '27'})
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] text-[11px] font-bold">
                  Invoice Mode: Commercial Invoice / Bill of Sale (0% GST)
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#0984E3]" />
                <span>Non-GST Business Reports &amp; Accounting Workspace</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-3xl">
                Your business is currently configured as an <strong>Unregistered / Non-GST Business</strong>. Active GST return filing (GSTR-1, GSTR-3B, GSTR-2B &amp; Input Tax Credit claiming) is disabled. Supplier GST paid on inward purchases is automatically accounted as part of your total purchase cost.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openGstSettingsProfile}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>New GST Registration (₹1,000 Fee)</span>
              </button>
              <button
                type="button"
                onClick={openGstSettingsProfile}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Register / Update GST Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('reports')}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#182026] text-slate-800 dark:text-white text-xs font-extrabold transition cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Open Full Analytics Suite</span>
              </button>
              {(business.gstProfileHistory?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistoricalGstInUnregistered(true)}
                  className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-extrabold transition cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>View Historical GST Records</span>
                </button>
              )}
            </div>
          </div>

          {/* Dedicated Non-GST to GST Registration Service Banner (Fee: ₹1,000) */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 dark:from-emerald-950/30 dark:via-teal-950/20 dark:to-cyan-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider">
                  Non-GST Special Service
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-black">
                  GST Registration Fee: ₹1,000 Only
                </span>
                {business.gstRegistrationApplication && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-black uppercase">
                    App #{business.gstRegistrationApplication.applicationId} •{' '}
                    {business.gstRegistrationApplication.status.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              <p className="text-xs font-black text-slate-900 dark:text-white">
                Assisted New GST Registration Service for Non-GST Businesses — Flat ₹1,000 Fee
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Want to sell interstate across India or claim Input Tax Credit (ITC)? Apply for Assisted New GST Registration (Regular or Composition Scheme) directly from Settings for a flat ₹1,000 registration fee.
              </p>
            </div>
            <button
              type="button"
              onClick={openGstSettingsProfile}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shrink-0 cursor-pointer shadow-xs transition"
            >
              {business.gstRegistrationApplication
                ? 'View Application Status (₹1,000)'
                : 'Apply for GST Registration (₹1,000)'}
            </button>
          </div>

          {/* Non-GST KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642]">
              <p className="text-[10px] font-bold uppercase text-slate-400">Commercial Sales</p>
              <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(totalSalesRevenue)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {reportPack.filteredInvoices.length} Commercial Bills (0% GST)
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642]">
              <p className="text-[10px] font-bold uppercase text-slate-400">Total Purchase Cost</p>
              <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(totalPurchasesCost)}
              </p>
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                Incl. {formatCurrency(embeddedPurchaseGst)} supplier GST in cost
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642]">
              <p className="text-[10px] font-bold uppercase text-slate-400">Customer Outstanding</p>
              <p className="text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatCurrency(totalCustomerReceivables)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Supplier Dues: {formatCurrency(totalSupplierPayables)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642]">
              <p className="text-[10px] font-bold uppercase text-slate-400">Stock Valuation (Cost)</p>
              <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(totalStockCostValue)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Retail Value: {formatCurrency(totalStockRetailValue)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642]">
              <p className="text-[10px] font-bold uppercase text-slate-400">Net Profit &amp; Loss</p>
              <p
                className={`text-base font-black mt-0.5 ${
                  netBusinessProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {formatCurrency(netBusinessProfit)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Expenses: {formatCurrency(totalExpenses)}
              </p>
            </div>
          </div>

          {/* Non-GST Workspace Navigation Tabs */}
          <div className="pt-3 border-t border-slate-200 dark:border-[#2A3642] flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: 'sales', label: '1. Sales Summary & Register', badge: `${reportPack.filteredInvoices.length}` },
              { id: 'purchases', label: '2. Purchase Summary & Register', badge: `${reportPack.filteredPurchases.length}` },
              { id: 'outstanding', label: '3. Customer & Supplier Outstanding', badge: `${customers.length + suppliers.length}` },
              { id: 'expenses_stock', label: '4. Expenses & Stock Valuation', badge: `${products.length} Items` },
              { id: 'pnl_cashflow', label: '5. Profit & Loss & Cash Flow', badge: 'Financials' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setNonGstActiveTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  nonGstActiveTab === tab.id
                    ? 'bg-[#0984E3] text-white'
                    : 'bg-slate-100 dark:bg-[#182026] text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                  {tab.badge}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Tab 1: Sales Summary & Register */}
        {nonGstActiveTab === 'sales' && (
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Commercial Sales Register (Non-GST Outward Bills)
                </h3>
                <p className="text-xs text-slate-500">
                  All outward sales issued as Commercial Invoices / Bills of Sale without charging CGST, SGST, or IGST.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#182026] text-slate-600 dark:text-slate-300 uppercase text-[10px] font-black">
                    <th className="p-2.5">Bill No</th>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Customer</th>
                    <th className="p-2.5">Delivery State</th>
                    <th className="p-2.5">Document Type</th>
                    <th className="p-2.5 text-right">Net Bill Value</th>
                    <th className="p-2.5 text-right">Paid</th>
                    <th className="p-2.5 text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#2A3642]">
                  {reportPack.filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-[#182026]/60">
                      <td className="p-2.5 font-mono font-bold text-[#0984E3]">{inv.invoiceNo}</td>
                      <td className="p-2.5">{formatDate(inv.invoiceDate)}</td>
                      <td className="p-2.5 font-semibold">{inv.customerName}</td>
                      <td className="p-2.5">
                        {inv.placeOfSupplyStateName || business.state}
                      </td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase">
                          {inv.invoiceType === 'commercial_invoice'
                            ? 'Commercial Invoice'
                            : inv.invoiceType === 'bill_of_supply'
                            ? 'Bill of Supply'
                            : 'Invoice'}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold">
                        {formatCurrency(inv.grandTotal)}
                      </td>
                      <td className="p-2.5 text-right font-mono text-emerald-600">
                        {formatCurrency(inv.amountPaid)}
                      </td>
                      <td className="p-2.5 text-right font-mono text-rose-600">
                        {formatCurrency(inv.balanceDue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Purchase Summary & Register */}
        {nonGstActiveTab === 'purchases' && (
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Inward Purchase Register (Intrastate &amp; Interstate Supplier Bills)
              </h3>
              <p className="text-xs text-slate-500">
                Unregistered businesses can purchase from registered or unregistered suppliers across any state. GST charged by suppliers ({formatCurrency(embeddedPurchaseGst)}) is added to purchase cost (no ITC claimed).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#182026] text-slate-600 dark:text-slate-300 uppercase text-[10px] font-black">
                    <th className="p-2.5">Purchase No</th>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Supplier</th>
                    <th className="p-2.5">Supplier GSTIN</th>
                    <th className="p-2.5 text-right">Base Cost</th>
                    <th className="p-2.5 text-right">Supplier GST (Part of Cost)</th>
                    <th className="p-2.5 text-right">Total Landed Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#2A3642]">
                  {reportPack.filteredPurchases.map((pur) => (
                    <tr key={pur.id} className="hover:bg-slate-50 dark:hover:bg-[#182026]/60">
                      <td className="p-2.5 font-mono font-bold text-[#0984E3]">{pur.purchaseNo}</td>
                      <td className="p-2.5">{formatDate(pur.date)}</td>
                      <td className="p-2.5 font-semibold">{pur.supplierName}</td>
                      <td className="p-2.5 font-mono text-[11px]">{pur.supplierGstin || 'Unregistered'}</td>
                      <td className="p-2.5 text-right font-mono">{formatCurrency(pur.taxableAmount || pur.subtotal)}</td>
                      <td className="p-2.5 text-right font-mono text-amber-600">
                        {formatCurrency(pur.taxAmount || 0)}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold">
                        {formatCurrency(pur.grandTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Customer & Supplier Outstanding */}
        {nonGstActiveTab === 'outstanding' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Customer Outstanding Receivables ({formatCurrency(totalCustomerReceivables)})
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {customers.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#182026] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                      <p className="text-[11px] text-slate-500">{c.phone} • {c.state}</p>
                    </div>
                    <span className="font-mono font-black text-emerald-600">
                      {formatCurrency(c.outstandingBalance || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Supplier Outstanding Payables ({formatCurrency(totalSupplierPayables)})
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {suppliers.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#182026] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{s.businessName}</p>
                      <p className="text-[11px] text-slate-500">{s.phone} • {s.state}</p>
                    </div>
                    <span className="font-mono font-black text-rose-600">
                      {formatCurrency(s.outstandingBalance || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Expenses & Stock Valuation */}
        {nonGstActiveTab === 'expenses_stock' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Expense Register ({formatCurrency(totalExpenses)})
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {expenses.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#182026] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{ex.category}</p>
                      <p className="text-[11px] text-slate-500">{ex.description} • {formatDate(ex.date)}</p>
                    </div>
                    <span className="font-mono font-black text-slate-900 dark:text-white">
                      {formatCurrency(ex.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Inventory Stock Valuation ({formatCurrency(totalStockCostValue)})
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {products.map((pr) => (
                  <div
                    key={pr.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#182026] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{pr.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Stock: {pr.stock} {pr.unit} • Type: {pr.supplyNature || 'goods'} ({pr.taxCategory || 'taxable'})
                      </p>
                    </div>
                    <span className="font-mono font-black text-[#0984E3]">
                      {formatCurrency(pr.stock * pr.purchasePrice)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Profit & Loss & Cash Flow */}
        {nonGstActiveTab === 'pnl_cashflow' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Profit &amp; Loss Statement (Non-GST Accounting)
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#182026]">
                  <span className="font-semibold">Gross Commercial Sales Revenue</span>
                  <span className="font-mono font-bold text-emerald-600">{formatCurrency(totalSalesRevenue)}</span>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#182026]">
                  <span className="font-semibold">Less: Total Purchase Cost (Incl. Supplier GST)</span>
                  <span className="font-mono font-bold text-rose-600">- {formatCurrency(totalPurchasesCost)}</span>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#182026]">
                  <span className="font-semibold">Less: Operating Expenses</span>
                  <span className="font-mono font-bold text-rose-600">- {formatCurrency(totalExpenses)}</span>
                </div>
                <div className="flex justify-between p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/50">
                  <span className="font-black text-slate-900 dark:text-white">Net Business Profit / (Loss)</span>
                  <span className="font-mono font-black text-[#0984E3]">{formatCurrency(netBusinessProfit)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Cash Flow Summary
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#182026]">
                  <span className="font-semibold">Total Customer Receipts (Cash / Bank Inflow)</span>
                  <span className="font-mono font-bold text-emerald-600">{formatCurrency(cashInflow)}</span>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#182026]">
                  <span className="font-semibold">Total Supplier &amp; Expense Outflows</span>
                  <span className="font-mono font-bold text-rose-600">- {formatCurrency(cashOutflow)}</span>
                </div>
                <div className="flex justify-between p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
                  <span className="font-black text-slate-900 dark:text-white">Net Cash Position</span>
                  <span className="font-mono font-black text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(cashInflow - cashOutflow)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="vy-view-container space-y-4 pb-10">
      {/* GST Registration Status & Composition Compliance Banner */}
      <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span
            className={`px-2.5 py-1 rounded-lg font-black uppercase tracking-wider text-[11px] ${
              isCompositionProfile
                ? 'bg-amber-500 text-white'
                : isUnregisteredProfile
                ? 'bg-slate-800 text-white'
                : 'bg-[#0984E3] text-white'
            }`}
          >
            {isCompositionProfile
              ? 'Composition Scheme Registered (Sec 10)'
              : isUnregisteredProfile
              ? 'Unregistered (Viewing Historical GST)'
              : 'Regular GST Registered'}
          </span>
          <span className="font-bold text-slate-700 dark:text-slate-200">
            GSTIN: <span className="font-mono text-[#0984E3]">{business.gstin || 'Not Assigned'}</span>
          </span>
          <span className="text-slate-400">•</span>
          <span className="text-slate-600 dark:text-slate-400">
            State: <strong>{business.state} ({business.stateCode || '27'})</strong>
          </span>
          {isCompositionProfile && (
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold text-[11px]">
              Returns: CMP-08 (Quarterly) &amp; GSTR-4 (Annual) • Turnover Tax Rate: {business.compositionRate ?? 1}% • No ITC Claimed
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isUnregisteredProfile && showHistoricalGstInUnregistered && (
            <button
              type="button"
              onClick={() => setShowHistoricalGstInUnregistered(false)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
            >
              Back to Non-GST Reports
            </button>
          )}
          <button
            type="button"
            onClick={openGstSettingsProfile}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#182026] text-slate-800 dark:text-white text-xs font-extrabold transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0984E3]" />
            <span>GST Registration Settings</span>
          </button>
        </div>
      </div>

      {/* Composition Scheme CMP-08 & GSTR-4 Summary Card */}
      {isCompositionProfile && (
        <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-4 space-y-3 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-amber-900 dark:text-amber-300">
                Composition Scheme Compliance Summary (Form CMP-08 &amp; GSTR-4)
              </h3>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                Outward supplies are billed via <strong>Bill of Supply</strong> without collecting tax from buyers. Interstate outward sales are restricted under Section 10(2)(c).
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-amber-200/60 dark:border-amber-800/40">
              <p className="text-[10px] font-bold uppercase text-slate-400">Outward Bill of Supply Turnover</p>
              <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(
                  reportPack.filteredInvoices.reduce((s, inv) => s + inv.grandTotal, 0)
                )}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-amber-200/60 dark:border-amber-800/40">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Composition Tax Rate
              </p>
              <p className="text-sm font-black text-amber-600 mt-0.5">
                {business.compositionRate ?? 1}% of Turnover
              </p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-amber-200/60 dark:border-amber-800/40">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Est. CMP-08 Self-Assessed Tax
              </p>
              <p className="text-sm font-black text-rose-600 mt-0.5">
                {formatCurrency(
                  (reportPack.filteredInvoices.reduce((s, inv) => s + inv.grandTotal, 0) *
                    (business.compositionRate ?? 1)) /
                    100
                )}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#182026] border border-amber-200/60 dark:border-amber-800/40">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Input Tax Credit (ITC)
              </p>
              <p className="text-sm font-black text-slate-500 mt-0.5">
                ₹0.00 (Ineligible u/s 10(4))
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. TOP HEADER, BREADCRUMB & PRIMARY EXPORT ACTIONS                    */}
      {/* ===================================================================== */}
      <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
              <span>VYAPARRISE</span>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => setActiveWorkspace('OVERVIEW')}
                className="text-[#0984E3] hover:underline cursor-pointer"
              >
                {tr('GST Reports & ITC', 'GST रिपोर्ट्स और ITC', 'GST Reports & ITC')}
              </button>
              {activeWorkspace !== 'OVERVIEW' && (
                <>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="text-slate-900 dark:text-white font-black">
                    {workspacePages.find((w) => w.id === activeWorkspace)?.label}
                  </span>
                </>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-[#0984E3]" />
              <span>
                {tr(
                  'GST Reports, ITC & CA Compliance',
                  'GST रिपोर्ट्स, ITC और CA अनुपालन केंद्र',
                  'GST Reports, ITC & CA Compliance'
                )}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#B2BEC3]">
              {tr(
                'Manage GST returns, reconcile Input Tax Credit and prepare reports for your CA — organized into 8 dedicated workspaces.',
                'अपने GST रिटर्न प्रबंधित करें, ITC का मिलान करें और अपने CA के लिए रिपोर्ट तैयार करें।',
                'Manage GST returns, reconcile Input Tax Credit and prepare reports for your CA.'
              )}
            </p>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeWorkspace !== 'OVERVIEW' && (
              <button
                type="button"
                onClick={() => setActiveWorkspace('OVERVIEW')}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#182026] dark:hover:bg-[#2A3642] text-slate-800 dark:text-white text-xs font-extrabold transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{tr('Back to GST Overview', 'GST ओवरव्यू पर वापस जाएं', 'Back to GST Overview')}</span>
              </button>
            )}

            {/* Multi-Sheet Excel (.xlsx) Button */}
            <button
              type="button"
              onClick={() =>
                requestConfirmedExport(
                  'EXCEL_XLSX',
                  '12-Sheet GST Master Excel Workbook (.xlsx)'
                )
              }
              className="flex items-center gap-1.5 h-9 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-xs transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{tr('Excel Workbook (.xlsx)', 'एक्सेल वर्कबुक (.xlsx)')}</span>
            </button>

            {/*CA PDF Button */}
            <button
              type="button"
              onClick={() =>
                requestConfirmedExport(
                  'PDF',
                  'CA Statutory GST Audit Dossier (PDF)',
                  undefined,
                  'CA_STATUTORY'
                )
              }
              className="flex items-center gap-1.5 h-9 px-3.5 bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold rounded-xl shadow-xs transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{tr('CA PDF Report', 'CA PDF रिपोर्ट')}</span>
            </button>

            {/* Complete CA ZIP Pack */}
            <button
              type="button"
              onClick={() =>
                requestConfirmedExport(
                  'ZIP',
                  'Complete CA Statutory Audit ZIP Pack (.xlsx + CSVs + PDF + JSON)'
                )
              }
              disabled={isZippingGst}
              className="flex items-center gap-1.5 h-9 px-3.5 bg-slate-900 hover:bg-slate-800 dark:bg-[#202B33] text-white text-xs font-extrabold rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {isZippingGst ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{zipProgress ? `${zipProgress}%` : 'Zipping...'}</span>
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" />
                  <span>{tr('CA ZIP Pack', 'CA ZIP पैक')}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Dedicated 8-Workspace Navigation Bar */}
        <div className="pt-3 border-t border-slate-200 dark:border-[#2A3642] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {workspacePages.map((page) => {
            const isActive = activeWorkspace === page.id;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => setActiveWorkspace(page.id)}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-[#182026] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#2A3642]'
                }`}
              >
                <span>{page.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {page.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status Notification Banner */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium print:hidden ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800/50 dark:text-emerald-300'
              : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-800/50 dark:text-amber-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="font-bold hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Subscription Entitlement Notice */}
      <EntitlementBanner feature="gst_filing" compact={true} />

      {/* ===================================================================== */}
      {/* PERSISTENT COMPACT FILTER BAR (Preserved Across All 8 GST Pages)      */}
      {/* ===================================================================== */}
      <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-3.5 flex flex-wrap items-end gap-2.5 shadow-xs print:hidden">
        {/* Company & GSTIN */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
            <Building2 className="w-3 h-3 text-[#0984E3]" /> {tr('Company & GSTIN', 'कंपनी और GSTIN')}
          </label>
          <div className="h-9 px-3 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-slate-50 dark:bg-[#182026] text-slate-800 dark:text-white text-xs font-bold flex items-center gap-1.5">
            <span>{business.name}</span>
            <span className="text-[10px] font-mono text-[#0984E3]">
              ({business.gstin || 'Unregistered'})
            </span>
          </div>
        </div>

        {/* Branch Selector */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
            <Store className="w-3 h-3 text-[#00CEC9]" /> {tr('Branch Scope', 'शाखा फ़िल्टर')}
          </label>
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="h-9 px-3 text-xs rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-800 dark:text-[#F5F6FA] font-bold"
          >
            <option value="ALL">{tr('All Branches (Consolidated)', 'सभी शाखाएं (समेकित)')}</option>
            {availableBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.branchName} ({b.branchCode})
              </option>
            ))}
          </select>
        </div>

        {/* Financial Year */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase">
            {tr('Financial Year', 'वित्तीय वर्ष')}
          </label>
          <select
            value={financialYear}
            onChange={(e) => {
              setFinancialYear(e.target.value);
              if (e.target.value === '2025-26') handlePresetChange('fy_2025_26');
              if (e.target.value === '2026-27') handlePresetChange('fy_2026_27');
            }}
            className="h-9 px-3 text-xs rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-slate-50 dark:bg-[#182026] text-slate-800 dark:text-[#F5F6FA] font-bold"
          >
            <option value="2024-25">FY 2024-25</option>
            <option value="2025-26">FY 2025-26</option>
            <option value="2026-27">FY 2026-27</option>
          </select>
        </div>

        {/* Tax Period */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3 text-[#0984E3]" /> {tr('Tax Period', 'टैक्स अवधि')}
          </label>
          <select
            value={datePreset}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="h-9 px-3 text-xs rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-slate-50 dark:bg-[#182026] text-slate-800 dark:text-[#F5F6FA] font-bold"
          >
            <option value="all_active">All Active Records (2025–2027)</option>
            <option value="feb_2026">February 2026</option>
            <option value="jan_2026">January 2026</option>
            <option value="aug_2024_check">August 2024 (B2CL ₹1L Rule Check)</option>
            <option value="q4_2026">Q4 (Jan – Mar 2026)</option>
            <option value="fy_2025_26">FY 2025-26 (Apr 2025 – Mar 2026)</option>
            <option value="fy_2026_27">FY 2026-27 (Apr 2026 – Mar 2027)</option>
            <option value="this_month">Current Calendar Month</option>
            <option value="custom">Custom Date Range</option>
          </select>
        </div>

        {/* Custom From Date */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase">
            {tr('From Date', 'शुरुआती तारीख')}
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setDatePreset('custom');
              setFromDate(e.target.value);
            }}
            className="h-9 px-3 text-xs font-mono rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-800 dark:text-[#F5F6FA] font-semibold"
          />
        </div>

        {/* Custom To Date */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase">
            {tr('To Date', 'अंतिम तारीख')}
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setDatePreset('custom');
              setToDate(e.target.value);
            }}
            className="h-9 px-3 text-xs font-mono rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-800 dark:text-[#F5F6FA] font-semibold"
          />
        </div>

        {/* Reset & Refresh Buttons */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={handleResetFilters}
            className="h-9 px-3 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-slate-50 hover:bg-slate-100 dark:bg-[#182026] text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{tr('Reset Filters', 'फ़िल्टर रीसेट')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              fetchBranchesList();
              setStatusMessage({
                type: 'success',
                text: tr(
                  `GST reports refreshed (${reportPack.filteredInvoices.length} Sales, ${reportPack.filteredPurchases.length} Purchases).`,
                  'GST रिपोर्ट्स रिफ्रेश की गईं।',
                  'GST reports refresh ho gayi.'
                ),
              });
            }}
            className="h-9 px-3 rounded-xl bg-[#0984E3]/10 hover:bg-[#0984E3]/20 text-[#0984E3] dark:text-[#00CEC9] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{tr('Refresh', 'रिफ्रेश')}</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* PAGE 1: GST OVERVIEW (FULL-SIZE PROFESSIONAL WORKSPACE)               */}
      {/* ===================================================================== */}
      {activeWorkspace === 'OVERVIEW' && (
        <div className="w-full min-h-[calc(100vh-14rem)] space-y-6">
          {/* 4 Full-Size Professional GST Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {/* Card 1: Output GST Liability */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 min-h-[215px]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[#0984E3]">
                    {tr('1. Output GST Liability', '1. आउटपुट GST देयता')}
                  </span>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#0984E3]/10 text-[#0984E3]">
                    {reportPack.gstr1.totals.invoiceCount} Bills
                  </span>
                </div>
                <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-2">
                  {formatCurrency(reportPack.gstr1.totals.netTotalTax)}
                </p>
                <p className="text-xs font-semibold text-slate-500 mt-1">
                  {tr('Net Taxable Sales:', 'नेट टैक्सेबल बिक्री:')}{' '}
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {formatCurrency(reportPack.gstr1.totals.netTaxableValue)}
                  </span>
                </p>
                <div className="grid grid-cols-3 gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono">
                  <div>
                    <span className="text-slate-400 text-[10px] font-sans font-bold uppercase block">CGST</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {formatCurrency(reportPack.gstr1.totals.netCgst, false)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] font-sans font-bold uppercase block">SGST</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {formatCurrency(reportPack.gstr1.totals.netSgst, false)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] font-sans font-bold uppercase block">IGST</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {formatCurrency(reportPack.gstr1.totals.netIgst, false)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveWorkspace('GSTR-1');
                  setGstr1SubTab('B2B');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-[#0984E3] hover:text-white dark:bg-[#182026] text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>{tr('View Details (GSTR-1)', 'विवरण देखें (GSTR-1)')}</span>
              </button>
            </div>

            {/* Card 2: Eligible Input Tax Credit */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 min-h-[215px]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-600">
                    {tr('2. Eligible Input Tax Credit', '2. पात्र इनपुट टैक्स क्रेडिट (ITC)')}
                  </span>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600">
                    Table 4C
                  </span>
                </div>
                <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-2">
                  {formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}
                </p>
                <div className="space-y-1.5 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{tr('Eligible Purchase Bills:', 'पात्र खरीद बिल:')}</span>
                    <span className="font-mono font-bold text-emerald-600">
                      {eligiblePurchaseBillsCount} Bills
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{tr('Blocked / Pending ITC:', 'ब्लॉक / लंबित ITC:')}</span>
                    <span className="font-mono font-bold text-amber-600">
                      {blockedOrPendingItcCount} Bills (
                      {formatCurrency(
                        reportPack.gstr3b.table4
                          .filter((r) => r.section === '4(B)(1)' || r.section === '4(D)(1)')
                          .reduce((acc, r) => acc + r.totalItc, 0),
                        false
                      )}
                      )
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveWorkspace('GSTR-3B')}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-emerald-600 hover:text-white dark:bg-[#182026] text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>{tr('View Details (GSTR-3B & ITC)', 'विवरण देखें (GSTR-3B)')}</span>
              </button>
            </div>

            {/* Card 3: Estimated Net Tax */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 min-h-[215px]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
                    {tr('3. Estimated Net Tax', '3. अनुमानित नेट टैक्स देयता')}
                  </span>
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    ESTIMATED
                  </span>
                </div>
                <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[#0984E3] dark:text-[#00CEC9] mt-2">
                  {formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}
                </p>
                <div className="space-y-1.5 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{tr('ITC Set-Off Applied:', 'ITC सेट-ऑफ लागू:')}</span>
                    <span className="font-mono font-bold text-emerald-600">
                      -{formatCurrency(
                        reportPack.gstr3b.table61.reduce((acc, r) => acc + r.totalItcUtilized, 0),
                        false
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{tr('Carry-Forward ITC:', 'कैरी-फ़ॉरवर्ड ITC:')}</span>
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                      {formatCurrency(reportPack.gstr3b.totals.totalItcCarryForward, false)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveWorkspace('GSTR-3B')}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-[#0984E3] hover:text-white dark:bg-[#182026] text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>{tr('View Details (Table 6.1)', 'विवरण देखें (Table 6.1)')}</span>
              </button>
            </div>

            {/* Card 4: Credit Notes */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 min-h-[215px]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                    {tr('4. Credit Notes', '4. क्रेडिट नोट्स (सेल्स रिटर्न)')}
                  </span>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600">
                    {reportPack.gstr1.totals.creditNoteCount} Notes
                  </span>
                </div>
                <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-rose-600 mt-2">
                  -{formatCurrency(reportPack.gstr1.totals.creditNoteTaxable)}
                </p>
                <div className="space-y-1.5 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{tr('Taxable Reduction:', 'टैक्सेबल कमी:')}</span>
                    <span className="font-mono font-bold text-rose-600">
                      -{formatCurrency(reportPack.gstr1.totals.creditNoteTaxable, false)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{tr('Tax Liability Reduction:', 'टैक्स देयता में कमी:')}</span>
                    <span className="font-mono font-bold text-rose-600">
                      -{formatCurrency(
                        reportPack.gstr1.totals.creditNoteCgst +
                          reportPack.gstr1.totals.creditNoteSgst +
                          reportPack.gstr1.totals.creditNoteIgst,
                        false
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveWorkspace('GSTR-1');
                  setGstr1SubTab('CDNR');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-rose-600 hover:text-white dark:bg-[#182026] text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>{tr('View Details (Credit Notes)', 'विवरण देखें (क्रेडिट नोट्स)')}</span>
              </button>
            </div>
          </div>

          {/* Dedicated 7-Workspace Launcher Grid (Full-Size Professional Cards) */}
          <div className="w-full bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2A3642] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    {tr(
                      'Dedicated GST & CA Compliance Workspaces',
                      'समर्पित GST और CA अनुपालन वर्कस्पेस',
                      'Dedicated GST & CA Compliance Workspaces'
                    )}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    {tr(
                      'Select any section below to open its dedicated full-screen workspace without page clutter.',
                      'किसी भी सेक्शन को फुल-स्क्रीन में खोलने के लिए नीचे क्लिक करें।',
                      'Select any section below to open its dedicated workspace.'
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {workspacePages
                .filter((p) => p.id !== 'OVERVIEW')
                .map((page) => (
                  <div
                    key={page.id}
                    className="p-5 sm:p-6 rounded-2xl bg-slate-50/70 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] hover:border-[#0984E3] hover:shadow-md transition flex flex-col justify-between gap-4 min-h-[175px]"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-black text-slate-900 dark:text-white">
                          {page.label}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-[#0984E3]/10 text-[#0984E3] font-mono text-xs font-bold">
                          {page.badge}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {page.shortDesc}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveWorkspace(page.id)}
                      className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-[#202B33] hover:bg-[#0984E3] hover:text-white border border-slate-200 dark:border-[#2A3642] text-slate-800 dark:text-white text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                    >
                      <span>{tr('Open Workspace', 'वर्कस्पेस खोलें', 'Open Workspace')}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PAGE 2: GSTR-1 WORKSPACE (5 SEPARATE SUB-PAGES)                       */}
      {/* ===================================================================== */}
      {activeWorkspace === 'GSTR-1' && (
        <div className="space-y-5">
          {/* 5 Separate GSTR-1 Sub-Pages Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] p-3.5 rounded-2xl">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                {
                  id: 'B2B' as const,
                  label: tr('1. B2B Invoices', '1. B2B चालान'),
                  count: reportPack.gstr1.b2b.length,
                },
                {
                  id: 'B2CL' as const,
                  label: tr('2. B2C Large', '2. B2C लार्ज'),
                  count: reportPack.gstr1.b2cLarge.length,
                },
                {
                  id: 'B2CS' as const,
                  label: tr('3. B2C Small', '3. B2C स्मॉल'),
                  count: reportPack.gstr1.b2cSmall.length,
                },
                {
                  id: 'CDNR' as const,
                  label: tr('4. Credit / Debit Notes', '4. क्रेडिट / डेबिट नोट्स'),
                  count: reportPack.gstr1.creditDebitNotes.length,
                },
                {
                  id: 'DOC-SUMMARY' as const,
                  label: tr('5. Documents Issued Summary', '5. जारी दस्तावेज़ सारांश'),
                  count: reportPack.gstr1.documentSummary.length,
                },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setGstr1SubTab(st.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    gstr1SubTab === st.id
                      ? 'bg-[#0984E3] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-[#182026] text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span>{st.label}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      gstr1SubTab === st.id
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                B2CL Rule:{' '}
                <strong className="font-mono text-[#0984E3]">
                  &gt; {formatCurrency(reportPack.b2cLargeThreshold || 100000, false)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  requestConfirmedExport('CSV', 'GSTR-1 Outward Supplies CSV', 'GSTR-1')
                }
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export GSTR-1 CSV</span>
              </button>
            </div>
          </div>

          {/* Sub-Page 1: B2B Invoices */}
          {gstr1SubTab === 'B2B' && (
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
                <div>
                  <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    Table 4A, 4B — B2B Outward Invoices (Registered Buyers with Valid GSTIN)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Invoice-level outward supplies made to registered GST taxpayers
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-[#0984E3]">
                  {reportPack.gstr1.b2b.length} Registered Invoices
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2.5 px-3">Invoice No.</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Customer Name</th>
                      <th className="py-2.5 px-3">Recipient GSTIN</th>
                      <th className="py-2.5 px-3">Place of Supply</th>
                      <th className="py-2.5 px-3 text-center">Rate</th>
                      <th className="py-2.5 px-3 text-right">Taxable Value</th>
                      <th className="py-2.5 px-3 text-right">CGST</th>
                      <th className="py-2.5 px-3 text-right">SGST</th>
                      <th className="py-2.5 px-3 text-right">IGST</th>
                      <th className="py-2.5 px-3 text-right">Invoice Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                    {reportPack.gstr1.b2b.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-8 text-center text-slate-400">
                          No B2B invoices found in the selected date range ({periodDisplayLabel}).
                        </td>
                      </tr>
                    ) : (
                      reportPack.gstr1.b2b.map((row) => (
                        <tr
                          key={row.invoiceId}
                          className="hover:bg-slate-50/60 dark:hover:bg-[#202B33]/50"
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">
                            {row.invoiceNo}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {formatDate(row.invoiceDate)}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                            {row.customerName}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {row.customerGstin}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {row.placeOfSupply}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold">
                            {row.applicableTaxRate}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.taxableValue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.cgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.sgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.igstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatCurrency(row.invoiceValue)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-Page 2: B2C Large Invoices */}
          {gstr1SubTab === 'B2CL' && (
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
                <div>
                  <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    Table 5A — B2C Large (Inter-State Unregistered Invoices &gt;{' '}
                    {formatCurrency(reportPack.b2cLargeThreshold || 100000, false)})
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Unregistered inter-state supplies exceeding the statutory B2CL threshold (₹1,00,000 from Aug 2024 onward; ₹2,50,000 for earlier periods)
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-[#0984E3]">
                  {reportPack.gstr1.b2cLarge.length} B2C Large Invoices
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2.5 px-3">Invoice No.</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Customer Name</th>
                      <th className="py-2.5 px-3">Place of Supply</th>
                      <th className="py-2.5 px-3 text-center">Rate</th>
                      <th className="py-2.5 px-3 text-right">Taxable Value</th>
                      <th className="py-2.5 px-3 text-right">IGST Amount</th>
                      <th className="py-2.5 px-3 text-right">Invoice Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                    {reportPack.gstr1.b2cLarge.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-400">
                          No Inter-State B2C Large invoices exceeding{' '}
                          {formatCurrency(reportPack.b2cLargeThreshold || 100000, false)} in this period.
                        </td>
                      </tr>
                    ) : (
                      reportPack.gstr1.b2cLarge.map((row) => (
                        <tr key={row.invoiceId}>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">
                            {row.invoiceNo}
                          </td>
                          <td className="py-2.5 px-3">{formatDate(row.invoiceDate)}</td>
                          <td className="py-2.5 px-3 font-semibold">{row.customerName}</td>
                          <td className="py-2.5 px-3">{row.placeOfSupply}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold">
                            {row.taxRate}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.taxableValue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-600">
                            {formatCurrency(row.igstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold">
                            {formatCurrency(row.invoiceValue)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-Page 3: B2C Small Consolidated Summary + Drill-Down */}
          {gstr1SubTab === 'B2CS' && (
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
                <div>
                  <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    Table 7 — B2C Small (B2CS) State &amp; Tax-Rate Consolidated Summary
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Click &ldquo;Inspect&rdquo; on any row to view the underlying retail invoices
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-600">
                  {reportPack.gstr1.b2cSmall.length} State / Rate Groups
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2.5 px-3">Place of Supply</th>
                      <th className="py-2.5 px-3 text-center">GST Rate</th>
                      <th className="py-2.5 px-3 text-center">Invoice Count</th>
                      <th className="py-2.5 px-3 text-right">Taxable Value</th>
                      <th className="py-2.5 px-3 text-right">CGST</th>
                      <th className="py-2.5 px-3 text-right">SGST</th>
                      <th className="py-2.5 px-3 text-right">IGST</th>
                      <th className="py-2.5 px-3 text-right">Total Value</th>
                      <th className="py-2.5 px-3 text-center">Invoice Drill-Down</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                    {reportPack.gstr1.b2cSmall.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-6 text-center text-slate-400">
                          No B2C Small retail supplies in this period.
                        </td>
                      </tr>
                    ) : (
                      reportPack.gstr1.b2cSmall.map((row) => (
                        <tr
                          key={row.key}
                          className="hover:bg-slate-50 dark:hover:bg-[#202B33]/50"
                        >
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-white">
                            {row.placeOfSupply}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-[#0984E3]">
                            {row.taxRate}%
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono">
                            {row.invoiceCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.taxableValue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.cgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.sgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.igstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatCurrency(row.totalValue)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setB2csDrillDownGroup({
                                  placeOfSupply: row.placeOfSupply,
                                  taxRate: row.taxRate,
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#0984E3]/10 text-[#0984E3] text-[11px] font-bold hover:bg-[#0984E3] hover:text-white transition cursor-pointer"
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-Page 4: Table 9B Credit / Debit Notes */}
          {gstr1SubTab === 'CDNR' && (
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
                <div>
                  <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    Table 9B — Credit / Debit Notes (CDNR &amp; CDNUR Sales Returns)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Taxable and GST liability adjustments from customer sales returns
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-rose-600">
                  {reportPack.gstr1.creditDebitNotes.length} Credit Notes
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2.5 px-3">Note No.</th>
                      <th className="py-2.5 px-3">Note Date</th>
                      <th className="py-2.5 px-3">Customer Name</th>
                      <th className="py-2.5 px-3">GSTIN</th>
                      <th className="py-2.5 px-3">Original Invoice</th>
                      <th className="py-2.5 px-3 text-right">Taxable Adj.</th>
                      <th className="py-2.5 px-3 text-right">CGST</th>
                      <th className="py-2.5 px-3 text-right">SGST</th>
                      <th className="py-2.5 px-3 text-right">IGST</th>
                      <th className="py-2.5 px-3">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                    {reportPack.gstr1.creditDebitNotes.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-6 text-center text-slate-400">
                          No sales return credit notes recorded in this period.
                        </td>
                      </tr>
                    ) : (
                      reportPack.gstr1.creditDebitNotes.map((cn) => (
                        <tr key={cn.noteId}>
                          <td className="py-2.5 px-3 font-mono font-bold text-rose-600">
                            {cn.noteNumber}
                          </td>
                          <td className="py-2.5 px-3">{formatDate(cn.noteDate)}</td>
                          <td className="py-2.5 px-3 font-semibold">{cn.customerName}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {cn.customerGstin || 'Unregistered'}
                          </td>
                          <td className="py-2.5 px-3 font-mono">{cn.originalInvoiceNo}</td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            -{formatCurrency(cn.taxableValue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            -{formatCurrency(cn.cgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            -{formatCurrency(cn.sgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            -{formatCurrency(cn.igstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">{cn.reason}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-Page 5: Table 13 Documents Issued Summary */}
          {gstr1SubTab === 'DOC-SUMMARY' && (
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
                <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Table 13 — Documents Issued Summary
                </h4>
                <p className="text-[11px] text-slate-400">
                  Serial number tracking of outward invoices and credit/debit notes issued during the period
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2.5 px-3">Nature of Document</th>
                      <th className="py-2.5 px-3">Serial No. From</th>
                      <th className="py-2.5 px-3">Serial No. To</th>
                      <th className="py-2.5 px-3 text-right">Total Number</th>
                      <th className="py-2.5 px-3 text-right">Cancelled</th>
                      <th className="py-2.5 px-3 text-right">Net Issued</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                    {reportPack.gstr1.documentSummary.map((doc, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-white">
                          {doc.natureOfDocument}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                          {doc.srNoFrom}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                          {doc.srNoTo}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{doc.totalNumber}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-rose-600">
                          {doc.cancelled}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                          {doc.netIssued}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PAGE 3: GSTR-3B & ITC WORKSPACE (DEDICATED STATUTORY TABLES)          */}
      {/* ===================================================================== */}
      {activeWorkspace === 'GSTR-3B' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                GSTR-3B Monthly / Quarterly Summary &amp; Input Tax Credit Set-Off
              </h3>
              <p className="text-xs text-slate-500">
                Table 3.1 Outward Taxable Supplies, Table 4 Eligible/Blocked ITC, and Table 6.1 Statutory Offset
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveWorkspace('GSTR-2B')}
                className="px-3.5 py-2 rounded-xl bg-[#0984E3]/10 text-[#0984E3] hover:bg-[#0984E3] hover:text-white text-xs font-extrabold transition cursor-pointer"
              >
                Open GSTR-2B Reconciliation &amp; Classify Purchase ITC →
              </button>
              <button
                type="button"
                onClick={() =>
                  requestConfirmedExport('CSV', 'GSTR-3B & ITC Summary CSV', 'GSTR-3B')
                }
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export GSTR-3B CSV</span>
              </button>
            </div>
          </div>

          {/* Section A: Table 3.1 Outward Taxable Supplies */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              Section A • Table 3.1 — Outward Taxable Supplies (Net of Credit / Debit Note Adjustments)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Section</th>
                    <th className="py-2.5 px-3">Nature of Supplies</th>
                    <th className="py-2.5 px-3 text-right">Total Taxable Value</th>
                    <th className="py-2.5 px-3 text-right">Integrated Tax (IGST)</th>
                    <th className="py-2.5 px-3 text-right">Central Tax (CGST)</th>
                    <th className="py-2.5 px-3 text-right">State/UT Tax (SGST)</th>
                    <th className="py-2.5 px-3 text-right">Net Output Tax</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {reportPack.gstr3b.table31.map((row) => (
                    <tr key={row.code}>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">
                        {row.code}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-white">
                        {row.natureOfSupplies}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.totalTaxableValue)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.integratedTax)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.centralTax)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.stateUTTax)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(row.totalTax)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section B: Table 4 Input Tax Credit */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              Section B • Table 4 — Input Tax Credit (Eligible ITC, Reversed ITC &amp; Blocked Sec 17(5))
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Section</th>
                    <th className="py-2.5 px-3">Details</th>
                    <th className="py-2.5 px-3 text-right">Integrated Tax (IGST)</th>
                    <th className="py-2.5 px-3 text-right">Central Tax (CGST)</th>
                    <th className="py-2.5 px-3 text-right">State/UT Tax (SGST)</th>
                    <th className="py-2.5 px-3 text-right">Total ITC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {reportPack.gstr3b.table4.map((row) => (
                    <tr
                      key={row.section}
                      className={
                        row.section === '4(C)'
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 font-bold'
                          : ''
                      }
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {row.section}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-white">
                        {row.description}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.integratedTax)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.centralTax)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.stateUTTax)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {formatCurrency(row.totalItc)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section C: Table 6.1 Tax Payment and Offset */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              Section C • Table 6.1 — Tax Payment &amp; Statutory ITC Offset (IGST → CGST / SGST Cross-Utilization)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Tax Head</th>
                    <th className="py-2.5 px-3 text-right">Output Tax Liability</th>
                    <th className="py-2.5 px-3 text-right">ITC Used (IGST)</th>
                    <th className="py-2.5 px-3 text-right">ITC Used (CGST)</th>
                    <th className="py-2.5 px-3 text-right">ITC Used (SGST)</th>
                    <th className="py-2.5 px-3 text-right">Total ITC Utilised</th>
                    <th className="py-2.5 px-3 text-right">Estimated Net Cash Liability</th>
                    <th className="py-2.5 px-3 text-right">Remaining ITC Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {reportPack.gstr3b.table61.map((row) => (
                    <tr key={row.taxHead}>
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        {row.taxHead}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(row.netOutputTaxPayable)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-600">
                        {formatCurrency(row.itcUtilizedIgst)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-600">
                        {formatCurrency(row.itcUtilizedCgst)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-600">
                        {formatCurrency(row.itcUtilizedSgst)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-600">
                        -{formatCurrency(row.totalItcUtilized)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-[#0984E3] dark:text-[#00CEC9]">
                        {formatCurrency(row.netTaxPayableInCash)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                        {formatCurrency(row.remainingItcCarryForward)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PAGE 4: GSTR-2B RECONCILIATION & PURCHASE ITC CLASSIFICATION          */}
      {/* ===================================================================== */}
      {activeWorkspace === 'GSTR-2B' && (
        <div className="space-y-5">
          {/* Import Preview & Validation Banner (if user uploaded a file) */}
          {gstr2bPendingPreview && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-300 dark:border-amber-700 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500 text-white">
                    GSTR-2B Import Preview &amp; Validation
                  </span>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white mt-1">
                    File Ready: {gstr2bPendingPreview.fileName} ({gstr2bPendingPreview.records.length} Supplier Invoices)
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Validation Check:{' '}
                    {gstr2bPendingPreview.invalidGstinCount === 0
                      ? 'All supplier GSTINs & taxable amounts passed format validation.'
                      : `${gstr2bPendingPreview.invalidGstinCount} record(s) have missing or non-15-character GSTINs.`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setGstr2bPendingPreview(null)}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmGstr2bImport}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs cursor-pointer"
                  >
                    Confirm Import &amp; Run Reconciliation
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Reconciliation Table Card */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
              <div>
                <h4 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0984E3]" />
                  <span>
                    GSTR-2B vs Supplier Purchase Register Reconciliation (8-Status Engine)
                  </span>
                </h4>
                <p className="text-xs text-slate-500">
                  Upload your GSTR-2B JSON/CSV file to compare supplier bills and classify ITC eligibility. Every classification updates GSTR-3B Table 4 automatically.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={gstr2bFilterStatus}
                  onChange={(e) => setGstr2bFilterStatus(e.target.value)}
                  className="h-9 px-3 text-xs font-bold rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-slate-50 dark:bg-[#182026]"
                >
                  <option value="ALL">All Statuses ({reconciliationRows.length})</option>
                  <option value="Matched">1. Matched</option>
                  <option value="Missing in GSTR-2B">2. Missing in GSTR-2B</option>
                  <option value="Missing in Purchase Register">3. Missing in Purchase Register</option>
                  <option value="Mismatched GSTIN">4. Mismatched GSTIN</option>
                  <option value="Mismatched Invoice Number">5. Mismatched Invoice Number</option>
                  <option value="Mismatched Taxable Value">6. Mismatched Taxable Value</option>
                  <option value="Mismatched Tax Amount">7. Mismatched Tax Amount</option>
                  <option value="Pending Review">8. Pending Review</option>
                </select>

                <label className="h-9 px-3.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload GSTR-2B JSON / CSV</span>
                  <input
                    type="file"
                    accept=".json,.csv"
                    onChange={handleGstr2bFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Supplier Name &amp; GSTIN</th>
                    <th className="py-2.5 px-3">Bill # &amp; Date</th>
                    <th className="py-2.5 px-3 text-right">Register Taxable</th>
                    <th className="py-2.5 px-3 text-right">Register Input GST</th>
                    <th className="py-2.5 px-3 text-right">GSTR-2B GST</th>
                    <th className="py-2.5 px-3 text-center">Reconciliation Status</th>
                    <th className="py-2.5 px-3 text-center">ITC Classification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {reconciliationRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        No purchase bills match the selected reconciliation filter.
                      </td>
                    </tr>
                  ) : (
                    reconciliationRows.map((row) => {
                      const currentStatus: ItcEligibilityStatus = row.purchaseId
                        ? itcStatuses[row.purchaseId] || 'Available'
                        : 'Review Required';
                      return (
                        <tr key={row.id}>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-900 dark:text-white block">
                              {row.supplierName}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              GSTIN: {row.supplierGstin}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono font-bold block">{row.purchaseNo}</span>
                            <span className="text-[10px] text-slate-400">
                              {formatDate(row.billDate)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.registerTaxable)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                            {formatCurrency(row.registerTax)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {row.gstr2bTax !== null ? formatCurrency(row.gstr2bTax) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                row.matchStatus === 'Matched'
                                  ? 'bg-emerald-500/10 text-emerald-600'
                                  : row.matchStatus === 'Pending Review'
                                    ? 'bg-amber-500/10 text-amber-600'
                                    : 'bg-rose-500/10 text-rose-600'
                              }`}
                            >
                              {row.matchStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {row.purchaseId ? (
                              <select
                                value={currentStatus}
                                onChange={(e) =>
                                  handleUpdateItcStatus(
                                    row.purchaseId!,
                                    e.target.value as ItcEligibilityStatus,
                                    row.purchaseNo,
                                    row.supplierName
                                  )
                                }
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                              >
                                <option value="Available">Eligible (Claim ITC)</option>
                                <option value="Review Required">Pending Review</option>
                                <option value="Reversed">Reversed (Table 4B)</option>
                                <option value="Ineligible">Ineligible / Blocked Sec 17(5)</option>
                              </select>
                            ) : (
                              <span className="text-[10px] text-slate-400">Not in Register</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ITC Classification Change Audit History */}
          {itcAuditLog.length > 0 && (
            <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Purchase ITC Classification Audit History
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2 px-3">Bill No.</th>
                      <th className="py-2 px-3">Supplier</th>
                      <th className="py-2 px-3">Previous Status</th>
                      <th className="py-2 px-3">New Status</th>
                      <th className="py-2 px-3">Updated By</th>
                      <th className="py-2 px-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642]">
                    {itcAuditLog.slice(0, 10).map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 px-3 font-mono font-bold">{item.purchaseNo}</td>
                        <td className="py-2 px-3">{item.supplierName}</td>
                        <td className="py-2 px-3 text-slate-500">{item.previousStatus}</td>
                        <td className="py-2 px-3 font-bold text-[#0984E3]">{item.newStatus}</td>
                        <td className="py-2 px-3">{item.changedBy}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">
                          {formatDate(item.timestamp, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PAGE 5: HSN / SAC SUMMARY WORKSPACE                                   */}
      {/* ===================================================================== */}
      {activeWorkspace === 'HSN-SAC' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#0984E3]" />
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  GSTR-1 Table 12 — HSN / SAC Wise Summary (With May 2025+ B2B &amp; B2C Split)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Outward Sales HSN / SAC and Inward Purchase HSN / SAC with validation &amp; quick HSN correction
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#182026] p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setHsnDirection('outward')}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    hsnDirection === 'outward'
                      ? 'bg-[#0984E3] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Outward Sales HSN ({reportPack.outwardHsnSummary.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHsnDirection('inward')}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    hsnDirection === 'inward'
                      ? 'bg-[#0984E3] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Inward Purchase HSN ({reportPack.inwardHsnSummary.length})
                </button>
              </div>

              {hsnDirection === 'outward' && (
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#182026] p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setHsnTable12SplitMode('COMBINED')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      hsnTable12SplitMode === 'COMBINED'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Combined Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setHsnTable12SplitMode('B2B')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      hsnTable12SplitMode === 'B2B'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    B2B HSN Summary ({reportPack.outwardHsnB2B?.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHsnTable12SplitMode('B2C')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      hsnTable12SplitMode === 'B2C'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    B2C HSN Summary ({reportPack.outwardHsnB2C?.length || 0})
                  </button>
                </div>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search HSN or item..."
                  value={hsnSearch}
                  onChange={(e) => setHsnSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  requestConfirmedExport('CSV', 'Table 12 HSN/SAC Summary CSV', 'HSN-SAC')
                }
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export HSN CSV</span>
              </button>
            </div>
          </div>

          {invalidHsnCount > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                <strong>HSN Validation Warning:</strong> {invalidHsnCount} row(s) have missing/short HSN codes or fallback code{' '}
                <code className="font-mono font-bold">9999</code>. Click &ldquo;Fix HSN&rdquo; on any flagged row to update the product catalogue.
              </span>
            </div>
          )}

          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">HSN / SAC Code</th>
                    <th className="py-2.5 px-3">Description of Goods / Services</th>
                    <th className="py-2.5 px-3 text-center">UQC</th>
                    <th className="py-2.5 px-3 text-center">Total Qty</th>
                    <th className="py-2.5 px-3 text-center">GST Rate</th>
                    <th className="py-2.5 px-3 text-right">Taxable Value</th>
                    <th className="py-2.5 px-3 text-right">CGST</th>
                    <th className="py-2.5 px-3 text-right">SGST</th>
                    <th className="py-2.5 px-3 text-right">IGST</th>
                    <th className="py-2.5 px-3 text-right">Total Value</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {activeHsnRows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-slate-400">
                        No HSN/SAC records match the current filter.
                      </td>
                    </tr>
                  ) : (
                    activeHsnRows.map((row) => {
                      const isFallback = row.hsnCode === '9999' || row.hsnCode.length < 4;
                      return (
                        <tr
                          key={row.key}
                          className="hover:bg-slate-50/60 dark:hover:bg-[#202B33]/50"
                        >
                          <td className="py-2.5 px-3 font-mono font-black text-[#0984E3] dark:text-[#00CEC9]">
                            {row.hsnCode}
                            {isFallback && (
                              <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600">
                                Check HSN
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                            {row.description}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-[11px] text-slate-500">
                            {row.uqc}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold">
                            {row.totalQuantity}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold">
                            {row.gstRate}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.taxableValue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.cgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.sgstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(row.igstAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatCurrency(row.totalValue)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingHsnRow({
                                  originalHsn: row.hsnCode,
                                  description: row.description,
                                  newHsn: row.hsnCode === '9999' ? '' : row.hsnCode,
                                  newUqc: row.uqc || 'PCS',
                                })
                              }
                              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-[#0984E3] hover:text-white dark:bg-slate-800 text-[10px] font-bold transition cursor-pointer"
                            >
                              Edit HSN
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PAGE 6: TAX RATE SUMMARY WORKSPACE (0%, 3%, 5%, 12%, 18%, 28%)        */}
      {/* ===================================================================== */}
      {activeWorkspace === 'TAX-RATE' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Percent className="w-5 h-5 text-[#0984E3]" />
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Tax Rate-Wise GST Slab Summary (0%, 3%, 5%, 12%, 18%, 28%)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Outward Sales Tax Liability vs Eligible &amp; Ineligible Inward Purchase ITC across every standard GST slab
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#182026] p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTaxRateViewMode('BOTH')}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    taxRateViewMode === 'BOTH'
                      ? 'bg-[#0984E3] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Outward &amp; Inward
                </button>
                <button
                  type="button"
                  onClick={() => setTaxRateViewMode('OUTWARD')}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    taxRateViewMode === 'OUTWARD'
                      ? 'bg-[#0984E3] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Outward Sales Only
                </button>
                <button
                  type="button"
                  onClick={() => setTaxRateViewMode('INWARD')}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    taxRateViewMode === 'INWARD'
                      ? 'bg-[#0984E3] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Inward Purchases Only
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  requestConfirmedExport('CSV', 'Tax Rate-Wise Summary CSV', 'TAX-RATE')
                }
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Tax Rate CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">GST Rate Slab</th>
                    {taxRateViewMode !== 'INWARD' && (
                      <>
                        <th className="py-2.5 px-3 text-center">Sales Bills</th>
                        <th className="py-2.5 px-3 text-right">Outward Taxable</th>
                        <th className="py-2.5 px-3 text-right">Output CGST</th>
                        <th className="py-2.5 px-3 text-right">Output SGST</th>
                        <th className="py-2.5 px-3 text-right">Output IGST</th>
                        <th className="py-2.5 px-3 text-right">Total Output Tax</th>
                      </>
                    )}
                    {taxRateViewMode !== 'OUTWARD' && (
                      <>
                        <th className="py-2.5 px-3 text-right">Purchase Taxable</th>
                        <th className="py-2.5 px-3 text-right">Eligible ITC</th>
                        <th className="py-2.5 px-3 text-right">Blocked / Ineligible ITC</th>
                      </>
                    )}
                    {taxRateViewMode === 'BOTH' && (
                      <th className="py-2.5 px-3 text-right">Tax Difference</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {reportPack.taxRateSummary.map((row) => (
                    <tr
                      key={row.gstRate}
                      className={`hover:bg-slate-50/60 dark:hover:bg-[#202B33]/50 ${
                        row.outwardInvoiceCount > 0 || row.inwardBillCount > 0
                          ? 'font-semibold'
                          : 'opacity-65'
                      }`}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-[#0984E3] dark:text-[#00CEC9]">
                        {row.rateLabel}
                      </td>
                      {taxRateViewMode !== 'INWARD' && (
                        <>
                          <td className="py-3 px-3 text-center font-mono">
                            {row.outwardInvoiceCount}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(row.outwardTaxableValue)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(row.outwardCgst)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(row.outwardSgst)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(row.outwardIgst)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatCurrency(row.outwardTotalTax)}
                          </td>
                        </>
                      )}
                      {taxRateViewMode !== 'OUTWARD' && (
                        <>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(row.inwardTaxableValue)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-emerald-600 font-bold">
                            {formatCurrency(row.inwardTotalItc)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-amber-600">
                            {formatCurrency(0)}
                          </td>
                        </>
                      )}
                      {taxRateViewMode === 'BOTH' && (
                        <td
                          className={`py-3 px-3 text-right font-mono font-black ${
                            row.netTaxPayableForSlab > 0
                              ? 'text-rose-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {formatCurrency(row.netTaxPayableForSlab)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PAGE 7: CA REVIEW & EXPORT CENTRE                                     */}
      {/* ===================================================================== */}
      {activeWorkspace === 'CA-EXPORT' && (
        <div className="space-y-6">
          {/* Validation Summary & CA Sharing Bar */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 text-[10px] font-black uppercase">
                  Pre-Filing Validation Passed
                </span>
                <span className="text-xs font-mono text-slate-500">
                  {reportPack.filteredInvoices.length} Sales • {reportPack.filteredPurchases.length} Purchases
                </span>
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white">
                Chartered Accountant (CA) Review, Sharing &amp; Multi-Format Export Centre
              </h4>
              <p className="text-xs text-slate-500">
                Download the 12-sheet Excel Master Workbook (.xlsx), 6 specialized PDF reports, CSV schedules, GSTN JSON, or open WhatsApp/Email with prepared summaries.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsWhatsappModalOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Open WhatsApp with Prepared Message</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>Prepare Email Draft</span>
              </button>
            </div>
          </div>

          {/* Primary Export Cards (Excel .xlsx, Complete CA ZIP, CSVs, GSTN JSON) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Export 1: 12-Sheet Excel Master Workbook (.xlsx) */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E272E] border-2 border-emerald-500/40 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600">
                  Recommended for CA • 12 Separate Worksheets
                </span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  1. Excel Master Workbook (.xlsx)
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Single .xlsx spreadsheet with 12 separate tabs: GST Overview, GSTR-1 B2B, B2C Large, B2C Small, Credit Notes, Documents Issued, GSTR-3B, Eligible ITC, Purchase Register, GSTR-2B Recon, HSN Summary &amp; Tax Rate Summary.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  requestConfirmedExport(
                    'EXCEL_XLSX',
                    '12-Sheet GST Master Excel Workbook (.xlsx)'
                  )
                }
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download 12-Sheet Excel (.xlsx)</span>
              </button>
            </div>

            {/* Export 2: Complete CA ZIP Pack */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0984E3]">
                  All-in-One Archive • 8 Audit Files
                </span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  2. Complete CA ZIP Pack
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Bundles the 12-Sheet Excel Master Workbook (.xlsx), GSTR-1 CSV, GSTR-3B CSV, Table 12 HSN CSV, Tax Rate CSV, Full Audit CSV, CA Statutory Report, and GSTN JSON in one ZIP archive.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  requestConfirmedExport(
                    'ZIP',
                    'Complete CA Statutory Audit ZIP Pack (8 Files)'
                  )
                }
                className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Archive className="w-4 h-4" />
                <span>Download Complete CA ZIP Pack</span>
              </button>
            </div>

            {/* Export 3: GSTN-Compatible GSTR-1 JSON */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  Offline Return Utility Payload
                </span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  3. GSTN-Compatible GSTR-1 JSON
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Generates a validated GSTN Offline Tool JSON file containing B2B, B2CL, B2CS, CDNR, Document Summary, and Table 12 B2B/B2C HSN schedules for upload on gst.gov.in.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  requestConfirmedExport(
                    'GSTN_JSON',
                    'GSTN-Compatible GSTR-1 Offline JSON'
                  )
                }
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>Download GSTN JSON File</span>
              </button>
            </div>
          </div>

          {/* 6 Specialized PDF Reports Grid */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 space-y-4">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                6 Professional Printable / Downloadable PDF Reports
              </h4>
              <p className="text-xs text-slate-500">
                Generate clean, formatted A4 statutory PDF reports with company header, GSTIN, branch scope, and reporting period
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  kind: 'CA_STATUTORY' as GstPdfReportKind,
                  title: '1. CA Statutory GST Report (Complete)',
                  desc: 'All-in-one executive summary, GSTR-1, GSTR-3B, ITC & HSN dossier',
                },
                {
                  kind: 'GST_SUMMARY' as GstPdfReportKind,
                  title: '2. GST Summary Report',
                  desc: 'Output GST liability, Eligible ITC, Net Payable & Credit Notes summary',
                },
                {
                  kind: 'GSTR_3B_SUMMARY' as GstPdfReportKind,
                  title: '3. GSTR-3B Summary Report',
                  desc: 'Table 3.1 Outward Supplies, Table 4 ITC & Table 6.1 Tax Offset',
                },
                {
                  kind: 'ITC_RECONCILIATION' as GstPdfReportKind,
                  title: '4. ITC Reconciliation Report',
                  desc: 'Supplier Purchase Register vs GSTR-2B matching & ITC classification',
                },
                {
                  kind: 'HSN_SAC_SUMMARY' as GstPdfReportKind,
                  title: '5. HSN / SAC Summary Report',
                  desc: 'Table 12 commodity breakdown with UQC, Qty, Taxable & GST heads',
                },
                {
                  kind: 'TAX_RATE_SUMMARY' as GstPdfReportKind,
                  title: '6. Tax Rate Summary Report',
                  desc: '0%, 3%, 5%, 12%, 18% & 28% slab comparison for Sales & Purchases',
                },
              ].map((pdf) => (
                <div
                  key={pdf.kind}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-black text-slate-900 dark:text-white">
                      {pdf.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{pdf.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirmedExport('PDF', pdf.title, undefined, pdf.kind)
                    }
                    className="w-full py-2 px-3 rounded-lg bg-white dark:bg-[#202B33] hover:bg-[#0984E3] hover:text-white border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Generate PDF</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Individual CSV Schedules */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Individual UTF-8 CSV Schedule Exports
            </h4>
            <div className="flex flex-wrap items-center gap-2.5">
              {[
                { sec: 'GSTR-1' as const, label: 'GSTR-1 Outward CSV' },
                { sec: 'GSTR-3B' as const, label: 'GSTR-3B & ITC CSV' },
                { sec: 'HSN-SAC' as const, label: 'Table 12 HSN / SAC CSV' },
                { sec: 'TAX-RATE' as const, label: 'Tax Rate Slab CSV' },
                { sec: 'FULL-CA-PACK' as const, label: 'Full CA Master CSV' },
              ].map((item) => (
                <button
                  key={item.sec}
                  type="button"
                  onClick={() => requestConfirmedExport('CSV', item.label, item.sec)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-600 hover:text-white dark:bg-[#182026] text-slate-800 dark:text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* CA Contact Book */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-white">
                  Chartered Accountant (CA) Contact Book
                </h3>
                <p className="text-xs text-slate-500">
                  Manage your CA contacts and set your Primary CA for one-click WhatsApp &amp; Email draft preparation
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingCaId(null);
                  setNewCa({
                    name: '',
                    email: '',
                    phone: '',
                    firmName: '',
                    notes: '',
                    isDefault: false,
                  });
                  setIsCaModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0984E3] text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add CA Contact
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {caContacts.map((c) => (
                <div
                  key={c.id}
                  className={`p-4 rounded-xl border flex flex-col justify-between relative ${
                    c.isDefault
                      ? 'border-[#0984E3] bg-[#0984E3]/5 dark:bg-[#00CEC9]/10'
                      : 'border-[#DFE6E9] dark:border-[#2A3642] bg-slate-50/50 dark:bg-[#182026]'
                  }`}
                >
                  {c.isDefault && (
                    <span className="absolute top-3 right-3 text-[9px] font-black uppercase tracking-wider bg-[#0984E3] text-white px-2 py-0.5 rounded-md">
                      PRIMARY CA
                    </span>
                  )}
                  <div className="space-y-1">
                    <p className="text-xs font-black text-slate-800 dark:text-white">{c.name}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{c.firmName}</p>
                    <div className="space-y-0.5 pt-2 text-[11px] text-slate-500 font-medium">
                      <p className="flex items-center gap-1 text-indigo-600 dark:text-[#00CEC9]">
                        <Mail className="w-3 h-3" /> {c.email}
                      </p>
                      <p className="flex items-center gap-1 text-emerald-600 font-mono">
                        <Phone className="w-3 h-3" /> {c.phone}
                      </p>
                    </div>
                    {c.notes && (
                      <p className="text-[10px] text-slate-400 italic mt-1">Note: {c.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-3 mt-3 border-t border-[#DFE6E9] dark:border-[#2A3642]">
                    {!c.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleSetDefaultCa(c.id)}
                        className="text-[10px] font-bold text-[#0984E3] hover:underline cursor-pointer"
                      >
                        Set Primary CA
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEditCa(c)}
                      className="text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCa(c.id)}
                      className="text-[10px] font-bold text-red-600 hover:underline ml-auto flex items-center gap-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PAGE 8: GST EXPORT HISTORY WORKSPACE                                  */}
      {/* ===================================================================== */}
      {activeWorkspace === 'EXPORT-HISTORY' && (
        <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-[#0984E3]" />
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  GST Export &amp; CA Preparation History
                </h3>
                <p className="text-xs text-slate-500">
                  Traceable audit trail of every GST workbook, PDF, CSV, JSON, and CA communication prepared
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-[#0984E3]">
              {reportHistory.length} Export Records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                  <th className="py-2.5 px-3">Export ID</th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Company</th>
                  <th className="py-2.5 px-3">Branch Scope</th>
                  <th className="py-2.5 px-3">Reporting Period</th>
                  <th className="py-2.5 px-3">File Type / Action</th>
                  <th className="py-2.5 px-3">Generated Date</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                {reportHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {h.id}
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{h.generatedBy}</td>
                    <td className="py-2.5 px-3 font-semibold">
                      {h.companyName || business.name}
                    </td>
                    <td className="py-2.5 px-3 text-[#0984E3] font-bold">
                      {h.branchScope || activeBranchLabel}
                    </td>
                    <td className="py-2.5 px-3 font-mono">{h.period}</td>
                    <td className="py-2.5 px-3 font-semibold">{h.actionType}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">
                      {formatDate(h.generatedOn, true)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {h.status || 'Completed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: PRE-EXPORT CONFIRMATION & VALIDATION DIALOG                    */}
      {/* ===================================================================== */}
      {preExportPrompt.isOpen && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#0984E3]" /> Confirm GST Export
              </h3>
              <button
                type="button"
                onClick={() => setPreExportPrompt((p) => ({ ...p, isOpen: false }))}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-bold text-slate-800 dark:text-white">{preExportPrompt.title}</p>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#182026] border border-[#DFE6E9] dark:border-[#2A3642] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Company &amp; GSTIN:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {business.name} ({business.gstin || 'Unregistered'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Branch Scope:</span>
                  <span className="font-bold text-[#0984E3]">{activeBranchLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Financial Year &amp; Period:</span>
                  <span className="font-mono font-bold">
                    FY {financialYear} ({periodDisplayLabel})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Records Included:</span>
                  <span className="font-mono font-bold">
                    {reportPack.filteredInvoices.length} Sales /{' '}
                    {reportPack.filteredPurchases.length} Purchases
                  </span>
                </div>
                <div className="h-px bg-slate-200 dark:bg-slate-700 my-1" />
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Output GST:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatCurrency(reportPack.gstr1.totals.netTotalTax)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Eligible ITC:</span>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimated Net Tax:</span>
                  <span className="font-mono font-black text-[#0984E3]">
                    {formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Validation Status:</span>
                  <span className="font-bold text-emerald-600">
                    {invalidHsnCount === 0
                      ? '✓ Verified Ready'
                      : `⚠ ${invalidHsnCount} HSN Notice(s)`}
                  </span>
                </div>
              </div>
              {preExportPrompt.exportType === 'GSTN_JSON' && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/40">
                  Important: Downloading the GSTN JSON file does not file your return automatically. Upload this file on the official GST Portal (gst.gov.in) to complete filing.
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPreExportPrompt((p) => ({ ...p, isOpen: false }))}
                className="w-1/2 py-2.5 text-xs font-bold bg-slate-100 dark:bg-[#182026] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedExport}
                className="w-1/2 py-2.5 text-xs font-bold bg-[#0984E3] hover:bg-[#0770C2] text-white rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Confirm &amp; Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: AUTHORIZED HSN / UQC CORRECTION                                */}
      {/* ===================================================================== */}
      {editingHsnRow && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Update Product HSN / SAC Code
              </h3>
              <button
                type="button"
                onClick={() => setEditingHsnRow(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveHsnCorrection} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-500 mb-1">Item Description</label>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#182026] font-semibold">
                  {editingHsnRow.description}
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Correct 4/6/8-Digit HSN / SAC Code *
                </label>
                <input
                  type="text"
                  value={editingHsnRow.newHsn}
                  onChange={(e) =>
                    setEditingHsnRow({ ...editingHsnRow, newHsn: e.target.value })
                  }
                  placeholder="e.g. 8517 or 997331"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Standard UQC (Unit Quantity Code)
                </label>
                <select
                  value={editingHsnRow.newUqc}
                  onChange={(e) =>
                    setEditingHsnRow({ ...editingHsnRow, newUqc: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] font-bold"
                >
                  <option value="PCS">PCS — Pieces</option>
                  <option value="NOS">NOS — Numbers</option>
                  <option value="KGS">KGS — Kilograms</option>
                  <option value="BOX">BOX — Boxes</option>
                  <option value="MTR">MTR — Meters</option>
                  <option value="LTR">LTR — Litres</option>
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingHsnRow(null)}
                  className="w-1/2 py-2 rounded-xl bg-slate-100 dark:bg-[#182026] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 rounded-xl bg-[#0984E3] text-white font-bold"
                >
                  Save HSN Code
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: B2C SMALL DRILL-DOWN INVOICES                                  */}
      {/* ===================================================================== */}
      {b2csDrillDownGroup && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  B2C Small Invoice Drill-Down — {b2csDrillDownGroup.placeOfSupply} (
                  {b2csDrillDownGroup.taxRate}% Slab)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Unregistered retail invoices contributing to this B2CS summary row
                </p>
              </div>
              <button
                type="button"
                onClick={() => setB2csDrillDownGroup(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2 px-3">Invoice No.</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Customer</th>
                    <th className="py-2 px-3 text-right">Taxable</th>
                    <th className="py-2 px-3 text-right">GST</th>
                    <th className="py-2 px-3 text-right">Grand Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {b2csDrillDownInvoices.map((inv) => {
                    const invTax =
                      (inv.cgstAmount || 0) + (inv.sgstAmount || 0) + (inv.igstAmount || 0);
                    return (
                      <tr key={inv.id}>
                        <td className="py-2 px-3 font-mono font-bold text-[#0984E3]">
                          {inv.invoiceNo}
                        </td>
                        <td className="py-2 px-3">{formatDate(inv.createdAt)}</td>
                        <td className="py-2 px-3 font-semibold">{inv.customerName}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {formatCurrency(inv.taxableAmount || inv.grandTotal - invTax)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          {formatCurrency(invTax)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {formatCurrency(inv.grandTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Prepare Email Draft for CA */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-lg p-5">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-600" /> Prepare GST Email Draft for CA
              </h3>
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePrepareEmailDraft} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  CA / Accountant Email Address
                </label>
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Subject Line
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Message &amp; Statutory Summary
                </label>
                <textarea
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="saveCaCheck"
                  checked={saveCaEmail}
                  onChange={(e) => setSaveCaEmail(e.target.checked)}
                />
                <label
                  htmlFor="saveCaCheck"
                  className="text-[11px] text-slate-600 dark:text-slate-300 font-medium"
                >
                  Save this email to CA Contact Book
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="w-1/2 py-2.5 text-xs font-bold bg-slate-100 dark:bg-[#182026] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl flex items-center justify-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" /> Open in Email App
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Open WhatsApp with Formatted GST Summary */}
      {isWhatsappModalOpen && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-lg p-5">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-green-600" /> Open WhatsApp with GST Summary
              </h3>
              <button
                type="button"
                onClick={() => setIsWhatsappModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendWhatsApp} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  CA WhatsApp Number
                </label>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026] font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Formatted WhatsApp Message
                </label>
                <textarea
                  value={whatsappMessage}
                  onChange={(e) => setWhatsappMessage(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="attachPdfWa"
                  checked={attachPdfWithWhatsapp}
                  onChange={(e) => setAttachPdfWithWhatsapp(e.target.checked)}
                />
                <label
                  htmlFor="attachPdfWa"
                  className="text-[11px] text-slate-600 dark:text-slate-300 font-medium"
                >
                  Also download CA Statutory PDF report to attach in WhatsApp
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWhatsappModalOpen(false)}
                  className="w-1/2 py-2.5 text-xs font-bold bg-slate-100 dark:bg-[#182026] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 text-xs font-bold bg-green-600 hover:bg-green-700 text-white rounded-xl flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Open WhatsApp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit CA Contact */}
      {isCaModalOpen && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-md p-5">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                {editingCaId ? 'Edit CA Contact' : 'Add CA Contact'}
              </h3>
              <button
                type="button"
                onClick={() => setIsCaModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCa} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">CA Name *</label>
                <input
                  type="text"
                  value={newCa.name}
                  onChange={(e) => setNewCa({ ...newCa, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Firm Name *</label>
                <input
                  type="text"
                  value={newCa.firmName}
                  onChange={(e) => setNewCa({ ...newCa, firmName: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Email Address *</label>
                <input
                  type="email"
                  value={newCa.email}
                  onChange={(e) => setNewCa({ ...newCa, email: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">WhatsApp / Mobile Number *</label>
                <input
                  type="tel"
                  value={newCa.phone}
                  onChange={(e) => setNewCa({ ...newCa, phone: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="defaultCaCheck"
                  checked={newCa.isDefault}
                  onChange={(e) => setNewCa({ ...newCa, isDefault: e.target.checked })}
                />
                <label htmlFor="defaultCaCheck" className="font-semibold">
                  Set as Primary CA Contact
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCaModalOpen(false)}
                  className="w-1/2 py-2.5 rounded-xl bg-slate-100 dark:bg-[#182026] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 rounded-xl bg-[#0984E3] text-white font-bold"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isWhatsAppHubOpen && (
        <WhatsAppCommunicationModal
          isOpen={isWhatsAppHubOpen}
          onClose={() => setIsWhatsAppHubOpen(false)}
          business={business}
          customers={customers}
          suppliers={suppliers}
          invoices={invoices}
          purchases={purchases}
          initialPayload={whatsAppHubPayload}
        />
      )}
    </div>
  );
};

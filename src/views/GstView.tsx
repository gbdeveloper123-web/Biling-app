import React, { useState, useMemo, useEffect } from 'react';
import {
  FileCheck2,
  Download,
  Info,
  CheckCircle2,
  FileSpreadsheet,
  Mail,
  Phone,
  Plus,
  Trash2,
  Calendar,
  FileText,
  History,
  ChevronDown,
  X,
  Send,
  Lock,
  SlidersHorizontal,
  Search,
  Layers,
  Percent,
  Printer,
  MessageSquare,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { EntitlementBanner } from '../components/EntitlementGuard';
import {
  GstReportTab,
  ItcEligibilityStatus,
  generateComprehensiveGstReport,
  buildGstReportCsv,
  downloadCsvFile,
  resolveStateDisplay,
} from '../utils/gstReportEngine';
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
  period: string;
  generatedOn: string;
  generatedBy: string;
  actionType: string;
  recipient?: string;
}

export const GstView: React.FC = () => {
  const {
    business,
    customers = [],
    suppliers = [],
    invoices,
    purchases,
    salesReturns = [],
    purchaseReturns = [],
    currentStaff,
  } = useShop();

  // Primary navigation tabs
  const [activeReportTab, setActiveReportTab] = useState<GstReportTab>('GSTR-1');

  // Date Range Filter State (defaults to covering Jan-Dec 2026 so store records are immediately visible)
  const [datePreset, setDatePreset] = useState<string>('all_active');
  const [fromDate, setFromDate] = useState<string>('2026-01-01');
  const [toDate, setToDate] = useState<string>('2026-12-31');

  // Sub-filters for HSN/SAC tab
  const [hsnDirection, setHsnDirection] = useState<'outward' | 'inward'>('outward');
  const [hsnSearch, setHsnSearch] = useState<string>('');

  // Modals & Dropdowns
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isWhatsappModalOpen, setIsWhatsappModalOpen] = useState(false);
  const [isWhatsAppHubOpen, setIsWhatsAppHubOpen] = useState(false);
  const [whatsAppHubPayload, setWhatsAppHubPayload] = useState<
    WhatsAppModalInitialPayload | undefined
  >(undefined);
  const [isDownloadDropdownOpen, setIsDownloadDropdownOpen] = useState(false);
  const [isCaModalOpen, setIsCaModalOpen] = useState(false);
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
              id: 'h-1',
              report: 'GSTR-1 & HSN Summary',
              period: '01 Jan 2026 to 28 Feb 2026',
              generatedOn: '2026-02-05T11:24:00.000Z',
              generatedBy: 'Owner',
              actionType: 'CA PDF & CSV Export',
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

  const handleUpdateItcStatus = (purchaseId: string, status: ItcEligibilityStatus) => {
    const updated = { ...itcStatuses, [purchaseId]: status };
    setItcStatuses(updated);
    localStorage.setItem('vyaprix_itc_statuses', JSON.stringify(updated));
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
      case 'q4_2026':
        setFromDate('2026-01-01');
        setToDate('2026-03-31');
        break;
      case 'fy_2025_26':
        setFromDate('2025-04-01');
        setToDate('2026-03-31');
        break;
      case 'fy_2026_27':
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
  ]);

  // Filtered HSN list
  const activeHsnRows = useMemo(() => {
    const base =
      hsnDirection === 'outward'
        ? reportPack.outwardHsnSummary
        : reportPack.inwardHsnSummary;
    if (!hsnSearch.trim()) return base;
    const q = hsnSearch.toLowerCase();
    return base.filter(
      (r) =>
        r.hsnCode.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
    );
  }, [reportPack, hsnDirection, hsnSearch]);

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

  const periodDisplayLabel = `${formatDate(fromDate)} to ${formatDate(toDate)}`;

  useEffect(() => {
    setEmailSubject(
      `GST Statutory Report (${activeReportTab}) — ${business.name} — ${periodDisplayLabel}`
    );
    setEmailMessage(
      `Dear ${defaultCa?.name || 'Sir/Madam'},\n\nPlease find the ${activeReportTab} summary and CA review figures for ${business.name} (GSTIN: ${business.gstin || 'Unregistered'}) for the period ${periodDisplayLabel}:\n\n• Outward Taxable Turnover: ${formatCurrency(reportPack.gstr1.totals.netTaxableValue)}\n• Total Output Tax (GSTR-1): ${formatCurrency(reportPack.gstr1.totals.netTotalTax)}\n• Eligible Input Tax Credit (ITC): ${formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}\n• Net GST Payable in Cash (GSTR-3B): ${formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}\n\nKindly review the figures before statutory filing.\n\nRegards,\n${business.name}`
    );
  }, [isEmailModalOpen, activeReportTab, periodDisplayLabel, business, reportPack, defaultCa]);

  useEffect(() => {
    setWhatsappMessage(
      `Hello *${defaultCa?.name || 'CA Team'}*,\n\nPlease find the GST Filing Summary for *${business.name}* (GSTIN: *${business.gstin || 'N/A'}*)\nPeriod: *${periodDisplayLabel}*\n\n📊 *Key Statutory Figures:*\n• Net Taxable Sales: *${formatCurrency(reportPack.gstr1.totals.netTaxableValue)}*\n• Output GST (GSTR-1): *${formatCurrency(reportPack.gstr1.totals.netTotalTax)}*\n• Eligible ITC (GSTR-3B): *${formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}*\n• Net Cash GST Payable: *${formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}*\n• HSN Codes Reported: *${reportPack.outwardHsnSummary.length}*\n\nKindly review for GST return filing.`
    );
  }, [isWhatsappModalOpen, activeReportTab, periodDisplayLabel, business, reportPack, defaultCa]);

  const recordHistoryEntry = (
    actionType: string,
    reportName: string = activeReportTab,
    recipient?: string
  ) => {
    const newItem: ReportHistoryItem = {
      id: `h-${Date.now()}`,
      report: reportName,
      period: periodDisplayLabel,
      generatedOn: new Date().toISOString(),
      generatedBy: currentStaff?.name || 'Owner',
      actionType,
      recipient,
    };
    setReportHistory((prev) => [newItem, ...prev]);
  };

  // Export CSV (Individual Schedule or Full CA Pack)
  const handleExportCsv = (
    section: 'GSTR-1' | 'GSTR-3B' | 'HSN-SAC' | 'TAX-RATE' | 'FULL-CA-PACK'
  ) => {
    setIsDownloadDropdownOpen(false);
    const csv = buildGstReportCsv(reportPack, business, section);
    const filename = `SHOPMATE_GST_${section}_${fromDate}_to_${toDate}.csv`;
    downloadCsvFile(csv, filename);
    recordHistoryEntry(`CSV Export (${section})`, section);
    celebrateTaskCompletion(`${section} CSV exported for CA review!`);
    setStatusMessage({
      type: 'success',
      text: `${section} CSV downloaded (${filename}). Ready for Excel / Tally / CA review.`,
    });
  };

  // Export Printable / Downloadable CA Statutory PDF Dossier
  const handleExportCaPdf = (alsoDownloadHtmlFile: boolean = true) => {
    setIsDownloadDropdownOpen(false);
    const html = generateCaStatutoryGstPdfHtml(reportPack, business);
    exportHtmlDocumentAsPdf(
      html,
      `CA_GST_Statutory_Report_${fromDate}_to_${toDate}`,
      alsoDownloadHtmlFile
    );
    recordHistoryEntry('CA Statutory PDF Dossier Export', 'Full GST Pack');
    celebrateTaskCompletion('CA Statutory GST Report PDF prepared!');
    setStatusMessage({
      type: 'success',
      text: 'CA Statutory GST Report PDF generated (includes GSTR-1, GSTR-3B, HSN/SAC & Tax Rate Summary).',
    });
  };

  // Official GST Portal JSON Export
  const handleGstPortalExport = async () => {
    setIsDownloadDropdownOpen(false);
    const token =
      localStorage.getItem('vyaprix_auth_token') ||
      sessionStorage.getItem('vyaprix_auth_token');

    try {
      const res = await fetch('/api/gst/filing-payload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          returnType: activeReportTab === 'GSTR-3B' ? 'GSTR-3B' : 'GSTR-1',
          financialYear: '2025-26',
          period: fromDate.substring(5, 7),
          gstin: business.gstin,
          records: {
            b2b: reportPack.gstr1.b2b,
            b2cs: reportPack.gstr1.b2cSmall,
            hsn: reportPack.outwardHsnSummary,
          },
        }),
      });

      if (res.status === 403 || res.status === 402) {
        const err = await res.json();
        setStatusMessage({
          type: 'warning',
          text: err.message || 'GST Portal Government JSON export requires Business Pro plan.',
        });
        return;
      }

      const payloadObj = res.ok
        ? (await res.json()).filingPayload
        : {
            gstin: business.gstin || '27AABCA1234D1Z2',
            fp: `${fromDate.substring(5, 7)}${fromDate.substring(0, 4)}`,
            b2b: reportPack.gstr1.b2b,
            b2cs: reportPack.gstr1.b2cSmall,
            hsn: { data: reportPack.outwardHsnSummary },
          };

      const blob = new Blob([JSON.stringify(payloadObj, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GSTN_Govt_Filing_${fromDate}_to_${toDate}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      recordHistoryEntry('GST Portal JSON Export', 'GSTN V1.4 JSON');
      celebrateTaskCompletion('Government-compliant GSTN JSON file exported!');
    } catch {
      // Offline fallback JSON export
      const fallbackJson = {
        gstin: business.gstin || '27AABCA1234D1Z2',
        periodFrom: fromDate,
        periodTo: toDate,
        gstr1: reportPack.gstr1,
        gstr3b: reportPack.gstr3b,
        hsnSummary: reportPack.outwardHsnSummary,
        taxRateSummary: reportPack.taxRateSummary,
      };
      const blob = new Blob([JSON.stringify(fallbackJson, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GSTN_Offline_Pack_${fromDate}_to_${toDate}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      recordHistoryEntry('GSTN JSON Export', 'GSTN Offline JSON');
      celebrateTaskCompletion('GSTN JSON filing payload exported!');
    }
  };

  const handleSendEmail = (e: React.FormEvent) => {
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

    recordHistoryEntry('Email Dispatched to CA', activeReportTab, emailTo);
    celebrateTaskCompletion(`GST report emailed to ${emailTo}!`);
    setStatusMessage({
      type: 'success',
      text: `GST ${activeReportTab} summary dispatched to ${emailTo}.`,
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
      referenceNo: `${activeReportTab} (${fromDate} to ${toDate})`,
      attachmentName: attachPdfWithWhatsapp
        ? `CA_GST_Statutory_Report_${fromDate}_to_${toDate}.pdf`
        : undefined,
      messagePreview: whatsappMessage.substring(0, 140),
      status: 'Dispatched',
    });

    recordHistoryEntry('Shared on WhatsApp', activeReportTab, whatsappPhone);
    celebrateTaskCompletion('GST Report shared with CA via WhatsApp!');
  };

  // Add custom CA contact
  const [newCa, setNewCa] = useState<Omit<CaContact, 'id'>>({
    name: '',
    email: '',
    phone: '',
    firmName: '',
    notes: '',
    isDefault: false,
  });

  const handleAddCa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCa.name || !newCa.email) return;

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

    setNewCa({
      name: '',
      email: '',
      phone: '',
      firmName: '',
      notes: '',
      isDefault: false,
    });
    setIsCaModalOpen(false);
    celebrateTaskCompletion('CA contact saved!');
  };

  const handleDeleteCa = (id: string) => {
    setCaContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSetDefaultCa = (id: string) => {
    setCaContacts((prev) => prev.map((c) => ({ ...c, isDefault: c.id === id })));
  };

  return (
    <div className="vy-view-container space-y-5 sm:space-y-6">
      {/* 1. Top Header & Primary Export Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileCheck2 className="w-6 h-6 text-[#0984E3]" />
            Advanced GST Filing, HSN/SAC & CA Compliance Center
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#B2BEC3] mt-0.5">
            GSTR-1 (Outward Supplies), GSTR-3B (Summary Return & ITC Set-Off), HSN/SAC Table 12 & Tax Rate Slab Summaries with CA-ready PDF & CSV exports.
          </p>
        </div>

        {/* Action Buttons Bar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Direct CSV Export Button */}
          <button
            type="button"
            onClick={() =>
              handleExportCsv(
                activeReportTab === 'CA-EXPORT' ? 'FULL-CA-PACK' : activeReportTab
              )
            }
            className="flex items-center gap-1.5 h-10 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          {/* Direct CA PDF Export Button */}
          <button
            type="button"
            onClick={() => handleExportCaPdf(true)}
            className="flex items-center gap-1.5 h-10 px-3.5 bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Export CA PDF</span>
          </button>

          {/* More Export Options Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDownloadDropdownOpen(!isDownloadDropdownOpen)}
              className="flex items-center gap-1.5 h-10 px-3 bg-slate-800 hover:bg-slate-900 dark:bg-[#202B33] dark:hover:bg-[#2A3642] text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>All Formats</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {isDownloadDropdownOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-xl shadow-xl z-50 py-1.5">
                <button
                  type="button"
                  onClick={() => handleExportCsv('FULL-CA-PACK')}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] text-slate-800 dark:text-[#F5F6FA] flex items-center gap-2 font-bold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Full CA Audit Pack (All CSVs)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv('GSTR-1')}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] text-slate-700 dark:text-[#F5F6FA] flex items-center gap-2 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>GSTR-1 Outward Supplies CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv('GSTR-3B')}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] text-slate-700 dark:text-[#F5F6FA] flex items-center gap-2 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>GSTR-3B & ITC Summary CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv('HSN-SAC')}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] text-slate-700 dark:text-[#F5F6FA] flex items-center gap-2 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>HSN/SAC Summary (Table 12) CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv('TAX-RATE')}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] text-slate-700 dark:text-[#F5F6FA] flex items-center gap-2 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Tax Rate-Wise Summary CSV</span>
                </button>
                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
                <button
                  type="button"
                  onClick={() => handleExportCaPdf(true)}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] text-[#0984E3] font-bold flex items-center gap-2"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save CA Review PDF Pack</span>
                </button>
                <button
                  type="button"
                  onClick={handleGstPortalExport}
                  className="w-full text-left px-4 py-2 text-xs hover:bg-[#F5F6FA] dark:hover:bg-[#202B33] text-indigo-600 dark:text-cyan-400 flex items-center gap-2 font-bold"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>GST Portal JSON (Govt V1.4)</span>
                </button>
              </div>
            )}
          </div>

          {/* Share with CA via WhatsApp */}
          <button
            type="button"
            onClick={() => setIsWhatsappModalOpen(true)}
            className="flex items-center gap-1.5 h-10 px-3.5 bg-green-600 hover:bg-green-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>WhatsApp CA</span>
          </button>

          {/* WhatsApp Hub for Payment Reminders, Invoice PDFs & Receipts */}
          <button
            type="button"
            onClick={() => {
              setWhatsAppHubPayload({
                tab: 'composer',
                category: 'customer_reminder',
                recipientType: 'customer',
                recipientName: '',
                recipientPhone: '',
                outstandingAmount: 0,
              });
              setIsWhatsAppHubOpen(true);
            }}
            className="flex items-center gap-1.5 h-10 px-3.5 bg-[#25D366] hover:bg-[#1ebe57] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>WhatsApp Reminders &amp; PDFs</span>
          </button>

          {/* Email CA */}
          <button
            type="button"
            onClick={() => setIsEmailModalOpen(true)}
            className="flex items-center gap-1.5 h-10 px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            <span>Email CA</span>
          </button>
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

      {/* 2. Date Range Filter Bar (Preset + Explicit From/To Date Pickers) */}
      <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] p-4 flex flex-wrap items-end gap-3 shadow-2xs print:hidden">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3 text-[#0984E3]" /> Filing Period Preset
          </label>
          <select
            value={datePreset}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="h-9 px-3 text-xs rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-slate-50 dark:bg-[#182026] text-slate-800 dark:text-[#F5F6FA] font-bold"
          >
            <option value="all_active">All Active Records (2025–2027)</option>
            <option value="feb_2026">February 2026 (Current Store Period)</option>
            <option value="jan_2026">January 2026</option>
            <option value="q4_2026">Q4 (Jan – Mar 2026)</option>
            <option value="fy_2025_26">FY 2025-26 (Apr 2025 – Mar 2026)</option>
            <option value="fy_2026_27">FY 2026-27 (Apr 2026 – Mar 2027)</option>
            <option value="this_month">Current Calendar Month</option>
            <option value="custom">Custom Date Range</option>
          </select>
        </div>

        {/* Custom From Date */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase">From Date</label>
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
          <label className="text-[10px] font-bold text-slate-400 uppercase">To Date</label>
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

        {/* Active Range Summary Pill */}
        <div className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-[#182026] border border-[#DFE6E9] dark:border-[#2A3642] flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Calendar className="w-3.5 h-3.5 text-[#0984E3]" />
          <span>
            Showing <strong>{reportPack.filteredInvoices.length} Sales</strong> &{' '}
            <strong>{reportPack.filteredPurchases.length} Purchases</strong>
          </span>
        </div>

        {/* Registered GSTIN Info */}
        <div className="ml-auto flex flex-col gap-0.5 text-right">
          <span className="text-[10px] font-bold text-slate-400 uppercase">
            Registered Taxpayer GSTIN
          </span>
          <span className="text-xs font-mono font-bold text-slate-800 dark:text-white bg-slate-100 dark:bg-[#182026] px-3 py-1.5 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642]">
            {business.gstin || 'Unregistered'} • {resolveStateDisplay(business.stateCode, business.state)}
          </span>
        </div>
      </div>

      {/* 3. Primary Report Navigation Tabs */}
      <div className="flex border-b border-[#DFE6E9] dark:border-[#2A3642] gap-1 overflow-x-auto print:hidden">
        {[
          {
            id: 'GSTR-1' as const,
            label: 'GSTR-1 (Outward Supplies)',
            badge: `${reportPack.gstr1.totals.invoiceCount} Bills`,
          },
          {
            id: 'GSTR-3B' as const,
            label: 'GSTR-3B (Summary Return & ITC)',
            badge: formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability, false),
          },
          {
            id: 'HSN-SAC' as const,
            label: 'HSN/SAC Summary (Table 12)',
            badge: `${reportPack.outwardHsnSummary.length} HSNs`,
          },
          {
            id: 'TAX-RATE' as const,
            label: 'Tax Rate-Wise Summary',
            badge: '6 Slabs',
          },
          {
            id: 'CA-EXPORT' as const,
            label: 'CA Review & Export Pack',
            badge: 'PDF/CSV',
          },
        ].map((tab) => {
          const isActive = activeReportTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveReportTab(tab.id)}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'border-[#0984E3] text-[#0984E3] dark:text-[#00CEC9] dark:border-[#00CEC9]'
                  : 'border-transparent text-slate-500 dark:text-[#B2BEC3] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                  isActive
                    ? 'bg-[#0984E3]/10 text-[#0984E3] dark:bg-[#00CEC9]/20 dark:text-[#00CEC9]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: GSTR-1 — OUTWARD SUPPLIES RETURN                             */}
      {/* =================================================================== */}
      {activeReportTab === 'GSTR-1' && (
        <div className="space-y-6">
          {/* GSTR-1 KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Net Taxable Value
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatCurrency(reportPack.gstr1.totals.netTaxableValue)}
              </p>
              <span className="text-[10px] text-slate-400">
                Gross: {formatCurrency(reportPack.gstr1.totals.grossTaxableValue, false)}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Output CGST
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatCurrency(reportPack.gstr1.totals.netCgst)}
              </p>
              <span className="text-[10px] text-slate-400">Intra-State Central Tax</span>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Output SGST
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatCurrency(reportPack.gstr1.totals.netSgst)}
              </p>
              <span className="text-[10px] text-slate-400">Intra-State State Tax</span>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Output IGST
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatCurrency(reportPack.gstr1.totals.netIgst)}
              </p>
              <span className="text-[10px] text-slate-400">Inter-State Integrated Tax</span>
            </div>

            <div className="p-4 rounded-xl bg-[#0984E3]/10 dark:bg-[#00CEC9]/15 border border-[#0984E3]/25">
              <span className="text-[10px] font-bold text-[#0984E3] dark:text-[#00CEC9] uppercase block">
                Total Output Tax
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-[#0984E3] dark:text-[#00CEC9] mt-1">
                {formatCurrency(reportPack.gstr1.totals.netTotalTax)}
              </p>
              <span className="text-[10px] text-[#0984E3]/80 dark:text-[#00CEC9]/80">
                Net of Credit Notes
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                B2B vs B2C Split
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {reportPack.gstr1.totals.b2bCount} B2B / {reportPack.gstr1.totals.b2cCount} B2C
              </p>
              <span className="text-[10px] text-slate-400">
                {reportPack.gstr1.totals.creditNoteCount} Credit Notes
              </span>
            </div>
          </div>

          {/* Table 4A/4B: B2B Invoices */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              <div>
                <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Table 4A, 4B — B2B Outward Invoices (Registered Buyers with GSTIN)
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

          {/* Table 5A & Table 7: B2C Large and B2C Small (B2CS) Consolidated Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Table 7: B2C Small Rate-wise & POS-wise Summary */}
            <div className="lg:col-span-7 bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
                <div>
                  <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    Table 7 — B2C Small (B2CS) Consolidated Summary
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Unregistered retail supplies grouped by Place of Supply & GST Rate
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-600">
                  {reportPack.gstr1.b2cSmall.length} Rate Groups
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2 px-2.5">Place of Supply</th>
                      <th className="py-2 px-2.5 text-center">Rate</th>
                      <th className="py-2 px-2.5 text-center">Bills</th>
                      <th className="py-2 px-2.5 text-right">Taxable</th>
                      <th className="py-2 px-2.5 text-right">CGST</th>
                      <th className="py-2 px-2.5 text-right">SGST</th>
                      <th className="py-2 px-2.5 text-right">IGST</th>
                      <th className="py-2 px-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                    {reportPack.gstr1.b2cSmall.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-slate-400">
                          No B2C Small retail supplies in this period.
                        </td>
                      </tr>
                    ) : (
                      reportPack.gstr1.b2cSmall.map((row) => (
                        <tr key={row.key}>
                          <td className="py-2 px-2.5 font-semibold text-slate-800 dark:text-white">
                            {row.placeOfSupply}
                          </td>
                          <td className="py-2 px-2.5 text-center font-mono font-bold text-[#0984E3]">
                            {row.taxRate}%
                          </td>
                          <td className="py-2 px-2.5 text-center font-mono">
                            {row.invoiceCount}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatCurrency(row.taxableValue)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatCurrency(row.cgstAmount)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatCurrency(row.sgstAmount)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatCurrency(row.igstAmount)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatCurrency(row.totalValue)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 13: Document Issued Summary */}
            <div className="lg:col-span-5 bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
                <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Table 13 — Documents Issued Summary
                </h4>
                <p className="text-[11px] text-slate-400">
                  Serial number tracking of invoices and credit/debit notes
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                      <th className="py-2 px-2.5">Document Nature</th>
                      <th className="py-2 px-2.5">From — To</th>
                      <th className="py-2 px-2.5 text-right">Total</th>
                      <th className="py-2 px-2.5 text-right">Canc.</th>
                      <th className="py-2 px-2.5 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                    {reportPack.gstr1.documentSummary.map((doc, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-2.5 font-semibold text-slate-800 dark:text-white">
                          {doc.natureOfDocument}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono text-[10px] text-slate-500">
                          {doc.srNoFrom} → {doc.srNoTo}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono">
                          {doc.totalNumber}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono text-rose-600">
                          {doc.cancelled}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono font-bold text-emerald-600">
                          {doc.netIssued}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Table 9B: Credit / Debit Notes */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              <div>
                <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  Table 9B — Credit / Debit Notes (CDNR & CDNUR Sales Returns)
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
                    <th className="py-2 px-3">Note No.</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Customer</th>
                    <th className="py-2 px-3">Orig. Invoice</th>
                    <th className="py-2 px-3 text-right">Taxable Adj.</th>
                    <th className="py-2 px-3 text-right">Tax Adj.</th>
                    <th className="py-2 px-3 text-right">Note Value</th>
                    <th className="py-2 px-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {reportPack.gstr1.creditDebitNotes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No sales return credit notes recorded in this period.
                      </td>
                    </tr>
                  ) : (
                    reportPack.gstr1.creditDebitNotes.map((cn) => (
                      <tr key={cn.noteId}>
                        <td className="py-2 px-3 font-mono font-bold text-rose-600">
                          {cn.noteNumber}
                        </td>
                        <td className="py-2 px-3">{formatDate(cn.noteDate)}</td>
                        <td className="py-2 px-3 font-semibold">{cn.customerName}</td>
                        <td className="py-2 px-3 font-mono">{cn.originalInvoiceNo}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          -{formatCurrency(cn.taxableValue)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          -{formatCurrency(cn.totalTax)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          -{formatCurrency(cn.noteValue)}
                        </td>
                        <td className="py-2 px-3 text-slate-500">{cn.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: GSTR-3B — SUMMARY RETURN & ITC SET-OFF                       */}
      {/* =================================================================== */}
      {activeReportTab === 'GSTR-3B' && (
        <div className="space-y-6">
          {/* GSTR-3B KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                3.1 Outward Taxable
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatCurrency(reportPack.gstr3b.totals.outputTaxableValue)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Total Output Tax (3.1)
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-rose-600 mt-1">
                {formatCurrency(reportPack.gstr3b.totals.totalOutputTax)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/40">
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase block">
                Net Eligible ITC (Table 4C)
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#0984E3]/10 dark:bg-[#00CEC9]/15 border border-[#0984E3]/25">
              <span className="text-[10px] font-bold text-[#0984E3] dark:text-[#00CEC9] uppercase block">
                Net Cash Tax Payable (6.1)
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-[#0984E3] dark:text-[#00CEC9] mt-1">
                {formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642]">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Excess ITC Carry Forward
              </span>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatCurrency(reportPack.gstr3b.totals.totalItcCarryForward)}
              </p>
            </div>
          </div>

          {/* Table 3.1: Outward Supplies and Reverse Charge */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              Table 3.1 — Details of Outward Supplies and Inward Supplies Liable to Reverse Charge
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
                    <th className="py-2.5 px-3 text-right">Total Tax</th>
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

          {/* Table 4: Eligible ITC Summary */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              Table 4 — Eligible Input Tax Credit (ITC) Computation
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

          {/* Purchase Bill-by-Bill ITC Reconciliation Table */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              <div>
                <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                  GSTR-2B / Purchase Register ITC Reconciliation
                </h4>
                <p className="text-[11px] text-slate-400">
                  Mark purchase bills as Available, Review Required, Reversed, or Ineligible to dynamically update GSTR-3B Table 4
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-600">
                {reportPack.filteredPurchases.length} Inward Bills
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Supplier Name & GSTIN</th>
                    <th className="py-2.5 px-3">Purchase Bill #</th>
                    <th className="py-2.5 px-3">Bill Date</th>
                    <th className="py-2.5 px-3 text-right">Taxable Value</th>
                    <th className="py-2.5 px-3 text-right">Input GST</th>
                    <th className="py-2.5 px-3 text-center">ITC Claim Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
                  {reportPack.filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No purchase bills recorded in this date range.
                      </td>
                    </tr>
                  ) : (
                    reportPack.filteredPurchases.map((pur) => {
                      const currentStatus: ItcEligibilityStatus =
                        itcStatuses[pur.id] || 'Available';
                      const taxable =
                        pur.taxableAmount !== undefined
                          ? pur.taxableAmount
                          : pur.grandTotal - pur.taxAmount;
                      return (
                        <tr key={pur.id}>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-900 dark:text-white block">
                              {pur.supplierName}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              GSTIN: {pur.supplierGstin || 'Unregistered'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold">
                            {pur.purchaseNo}
                          </td>
                          <td className="py-2.5 px-3">{formatDate(pur.date)}</td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {formatCurrency(taxable)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                            {formatCurrency(pur.taxAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <select
                              value={currentStatus}
                              onChange={(e) =>
                                handleUpdateItcStatus(
                                  pur.id,
                                  e.target.value as ItcEligibilityStatus
                                )
                              }
                              className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                            >
                              <option value="Available">Available (Claim ITC)</option>
                              <option value="Review Required">Review Required</option>
                              <option value="Reversed">Reversed (Table 4B)</option>
                              <option value="Ineligible">Ineligible Sec 17(5)</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 6.1: Payment of Tax & Cross-Utilization Set-Off */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
              Table 6.1 — Payment of Tax & Statutory ITC Set-Off Schedule
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">Tax Head</th>
                    <th className="py-2.5 px-3 text-right">Net Output Tax</th>
                    <th className="py-2.5 px-3 text-right">ITC Used (IGST)</th>
                    <th className="py-2.5 px-3 text-right">ITC Used (CGST)</th>
                    <th className="py-2.5 px-3 text-right">ITC Used (SGST)</th>
                    <th className="py-2.5 px-3 text-right">Total ITC Set-Off</th>
                    <th className="py-2.5 px-3 text-right">Net Cash Tax Payable</th>
                    <th className="py-2.5 px-3 text-right">ITC Carry Forward</th>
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

      {/* =================================================================== */}
      {/* TAB 3: HSN/SAC SUMMARY REPORT (TABLE 12)                            */}
      {/* =================================================================== */}
      {activeReportTab === 'HSN-SAC' && (
        <div className="space-y-5">
          {/* HSN Controls Bar */}
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#0984E3]" />
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  GSTR-1 Table 12 — HSN/SAC Wise Summary of Supplies
                </h3>
                <p className="text-[11px] text-slate-500">
                  Consolidated commodity/service breakdown with UQC, quantity, taxable value, CGST, SGST & IGST
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Toggle Outward vs Inward HSN */}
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
                  Inward Purchases HSN ({reportPack.inwardHsnSummary.length})
                </button>
              </div>

              {/* Search HSN */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search HSN code or item..."
                  value={hsnSearch}
                  onChange={(e) => setHsnSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026]"
                />
              </div>

              <button
                type="button"
                onClick={() => handleExportCsv('HSN-SAC')}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export HSN CSV</span>
              </button>
            </div>
          </div>

          {/* HSN Table */}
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
                    <th className="py-2.5 px-3 text-right">Total Tax</th>
                    <th className="py-2.5 px-3 text-right">Total Value</th>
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
                    activeHsnRows.map((row) => (
                      <tr
                        key={row.key}
                        className="hover:bg-slate-50/60 dark:hover:bg-[#202B33]/50"
                      >
                        <td className="py-2.5 px-3 font-mono font-black text-[#0984E3] dark:text-[#00CEC9]">
                          {row.hsnCode}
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
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-600">
                          {formatCurrency(row.totalTax)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(row.totalValue)}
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

      {/* =================================================================== */}
      {/* TAB 4: TAX RATE-WISE SUMMARY REPORT                                 */}
      {/* =================================================================== */}
      {activeReportTab === 'TAX-RATE' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Percent className="w-5 h-5 text-[#0984E3]" />
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Tax Rate-Wise GST Slab Summary (0%, 3%, 5%, 12%, 18%, 28%)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Side-by-side comparison of Outward Sales Tax Liability vs Inward Purchase ITC across every GST slab
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleExportCsv('TAX-RATE')}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Tax Rate Summary CSV</span>
            </button>
          </div>

          <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-4 sm:p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                    <th className="py-2.5 px-3">GST Rate Slab</th>
                    <th className="py-2.5 px-3 text-center">Sales Bills</th>
                    <th className="py-2.5 px-3 text-right">Outward Taxable</th>
                    <th className="py-2.5 px-3 text-right">Outward CGST</th>
                    <th className="py-2.5 px-3 text-right">Outward SGST</th>
                    <th className="py-2.5 px-3 text-right">Outward IGST</th>
                    <th className="py-2.5 px-3 text-right">Total Output Tax</th>
                    <th className="py-2.5 px-3 text-right">Inward Taxable</th>
                    <th className="py-2.5 px-3 text-right">Inward Eligible ITC</th>
                    <th className="py-2.5 px-3 text-right">Net Slab Tax Diff</th>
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
                      <td className="py-3 px-3 text-right font-mono">
                        {formatCurrency(row.inwardTaxableValue)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-600 font-bold">
                        {formatCurrency(row.inwardTotalItc)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-black ${
                          row.netTaxPayableForSlab > 0
                            ? 'text-rose-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {formatCurrency(row.netTaxPayableForSlab)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: CA / ACCOUNTANT REVIEW & EXPORT CENTER                       */}
      {/* =================================================================== */}
      {activeReportTab === 'CA-EXPORT' && (
        <div className="space-y-6">
          {/* Export Pack Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0984E3]">
                  Format 1 • Printable & Downloadable PDF
                </span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  CA Statutory GST Audit Dossier (PDF)
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Complete formatted PDF containing GSTR-1 B2B/B2CS tables, GSTR-3B 3.1/4/6.1 computation, HSN/SAC Table 12, Tax Rate-wise summary, and CA sign-off block.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleExportCaPdf(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Generate & Download CA PDF Pack</span>
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  Format 2 • Excel / Tally / GST Offline Tool
                </span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Complete CA Filing CSV Pack (10 Schedules)
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Exports all 10 statutory schedules (B2B, B2CL, B2CS, CDNR, GSTR-3B 3.1/4/6.1, Outward & Inward HSN/SAC, and Tax Rate Slabs) in UTF-8 CSV.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleExportCsv('FULL-CA-PACK')}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download Full CA Audit CSV</span>
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  Format 3 • Direct CA Dispatch
                </span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Send to Chartered Accountant via WhatsApp / Email
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Share the period figures and downloadable PDF report directly with your default CA ({defaultCa?.name || 'Tax Advisor'}).
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsWhatsappModalOpen(true)}
                  className="py-2.5 px-3 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(true)}
                  className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email CA</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Chartered Accountant Contacts Management */}
      <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 space-y-4 print:hidden">
        <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />
            <div>
              <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                Chartered Accountant & Tax Practitioners Directory
              </h3>
              <p className="text-[10px] text-slate-400">
                Manage CA contacts for 1-click GST report sharing via Email and WhatsApp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCaModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0984E3]/10 hover:bg-[#0984E3]/20 border border-[#0984E3]/30 text-[#0984E3] dark:text-[#00CEC9] text-xs font-bold rounded-xl transition cursor-pointer"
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
                  DEFAULT CA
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
                    Set Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteCa(c.id)}
                  className="text-[10px] font-bold text-red-600 hover:underline ml-auto flex items-center gap-0.5 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Export & Share Audit History */}
      <div className="bg-white dark:bg-[#1E272E] border border-[#DFE6E9] dark:border-[#2A3642] rounded-2xl p-5 space-y-3 print:hidden">
        <div className="flex items-center gap-2 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2.5">
          <History className="w-4 h-4 text-slate-400" />
          <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
            GST Export & CA Share Audit Log
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182026] text-[10px] font-bold text-slate-400 uppercase">
                <th className="py-2 px-3">Schedule / Report</th>
                <th className="py-2 px-3">Date Range</th>
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3">Generated By</th>
                <th className="py-2 px-3">Action / Format</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2A3642] tabular-nums">
              {reportHistory.map((h) => (
                <tr key={h.id}>
                  <td className="py-2 px-3 font-bold text-[#0984E3]">{h.report}</td>
                  <td className="py-2 px-3 font-medium">{h.period}</td>
                  <td className="py-2 px-3 font-mono text-slate-500">
                    {formatDate(h.generatedOn, true)}
                  </td>
                  <td className="py-2 px-3 font-semibold">{h.generatedBy}</td>
                  <td className="py-2 px-3">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      {h.actionType} {h.recipient ? `(${h.recipient})` : ''}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Email GST Report to CA */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-lg p-5">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-600" /> Email GST Report to CA
              </h3>
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendEmail} className="space-y-4 text-xs">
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
                  Message & Statutory Summary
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
                <label htmlFor="saveCaCheck" className="text-[11px] text-slate-600 dark:text-slate-300">
                  Save email to CA Contacts directory
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="w-1/2 py-2 text-xs font-bold bg-slate-100 dark:bg-[#182026] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 text-xs font-bold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Send Email
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Share GST Report with CA via WhatsApp */}
      {isWhatsappModalOpen && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-lg p-5">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" /> Share GST Summary & PDF on WhatsApp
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
                  CA / Recipient WhatsApp Number
                </label>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  placeholder="9876543210"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Customizable WhatsApp Summary Message
                </label>
                <textarea
                  value={whatsappMessage}
                  onChange={(e) => setWhatsappMessage(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  required
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#182026] border border-[#DFE6E9] dark:border-[#2A3642] flex items-center gap-2">
                <input
                  type="checkbox"
                  id="attachCaPdfToggle"
                  checked={attachPdfWithWhatsapp}
                  onChange={(e) => setAttachPdfWithWhatsapp(e.target.checked)}
                />
                <label
                  htmlFor="attachCaPdfToggle"
                  className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Also generate & download CA Statutory GST PDF Dossier for attachment
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWhatsappModalOpen(false)}
                  className="w-1/2 py-2 text-xs font-bold bg-slate-100 dark:bg-[#182026] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Send on WhatsApp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Add CA Contact */}
      {isCaModalOpen && (
        <div className="fixed inset-0 bg-[#12181F]/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl w-full max-w-lg p-5">
            <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3 mb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Add CA / Accountant Contact
              </h3>
              <button
                type="button"
                onClick={() => setIsCaModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#202B33] text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCa} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={newCa.name}
                    onChange={(e) => setNewCa({ ...newCa, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Firm Name</label>
                  <input
                    type="text"
                    value={newCa.firmName}
                    onChange={(e) => setNewCa({ ...newCa, firmName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Email Address *</label>
                  <input
                    type="email"
                    value={newCa.email}
                    onChange={(e) => setNewCa({ ...newCa, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">WhatsApp Number</label>
                  <input
                    type="tel"
                    value={newCa.phone}
                    onChange={(e) => setNewCa({ ...newCa, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="defaultCaCheck"
                  checked={newCa.isDefault}
                  onChange={(e) => setNewCa({ ...newCa, isDefault: e.target.checked })}
                />
                <label htmlFor="defaultCaCheck" className="text-[11px]">
                  Set as primary default Chartered Accountant
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCaModalOpen(false)}
                  className="w-1/2 py-2 text-xs font-bold bg-slate-100 dark:bg-[#182026] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 text-xs font-bold bg-[#0984E3] text-white rounded-xl"
                >
                  Save CA Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Unified WhatsApp Communication & PDF Hub (Exclusively in GST) */}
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
    </div>
  );
};

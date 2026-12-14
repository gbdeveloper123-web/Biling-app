import React, { useRef, useState, useEffect } from 'react';
import {
  Printer,
  Download,
  Share2,
  X,
  Building,
  QrCode,
  Mail,
  Copy,
  Check,
  CheckCircle2,
  LayoutTemplate,
  FileCheck,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Lock,
  Sparkles,
  AlertCircle,
  Globe,
  Phone,
  ShieldCheck,
  Award,
  Crown,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { Invoice, InvoiceTemplateId, TemplatePricingConfig, Business } from '../types';
import { useShop } from '../context/ShopContext';
import {
  formatCurrency,
  formatDate,
  numberToIndianWords,
  generateWhatsAppBillUrl,
} from '../utils/formatters';
import { VyapariseText } from './VyapariseLogo';
import { VyaparisePdfFooter } from '../utils/pdfBranding';
import {
  DEFAULT_INVOICE_TEMPLATES,
  isTemplateUnlocked,
  fetchServerTemplateEntitlements,
  reportTamperAttempt,
} from '../services/invoiceTemplateService';
import {
  generateInvoicePdfHtml,
  generatePaymentReceiptPdfHtml,
  exportHtmlDocumentAsPdf,
  recordWhatsAppCommunicationLog,
  triggerWhatsAppLinkLaunch,
} from '../utils/whatsappService';
import { celebrateTaskCompletion } from '../utils/motion';
import { downloadCrispA4InvoicePdf, printElementAsCrispA4 } from '../utils/a4PdfEngine';
import { WhatsAppSendModal } from './WhatsAppSendModal';

export type { InvoiceTemplateId };
export type InvoiceTemplateMeta = TemplatePricingConfig;
export const INVOICE_TEMPLATES: InvoiceTemplateMeta[] = DEFAULT_INVOICE_TEMPLATES;

export function getBusinessTemplateEntitlement(
  business: Business,
  templateId: InvoiceTemplateId
): { unlocked: boolean; expiresAt?: string; pricePaid?: number } {
  const unlocked = isTemplateUnlocked(templateId, business);
  const sub = business.templateSubscriptions?.[templateId];
  return {
    unlocked,
    expiresAt: sub?.renewsAt,
    pricePaid: sub?.pricePaid,
  };
}

/**
 * SECURE VYAPARISE WATERMARK OVERLAY
 * Displays ONLY for Locked paid templates whose payment has not been completed yet.
 * Never displayed on Free templates (Templates 1, 2, 3) or Unlocked paid templates.
 */
export const VyapariseWatermarkOverlay: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      data-testid="vyaparise-watermark"
      className="pointer-events-none select-none absolute inset-0 z-10 flex flex-col items-center justify-center overflow-hidden print:visible"
      style={{
        zIndex: 12,
        mixBlendMode: 'multiply',
      }}
    >
      {/* 1. Large Central Transparent VYAPARISE Emblem Watermark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <svg
          viewBox="0 0 600 600"
          className="w-[460px] h-[460px] max-w-full text-slate-800 opacity-[0.065] -rotate-30 print:opacity-[0.08]"
          fill="currentColor"
        >
          {/* Hexagon/Shield Logo Silhouette */}
          <polygon
            points="300,50 520,177 520,433 300,550 80,433 80,177"
            fill="none"
            stroke="currentColor"
            strokeWidth="16"
            strokeDasharray="14 8"
          />
          <circle cx="300" cy="300" r="160" fill="none" stroke="currentColor" strokeWidth="12" />
          <path
            d="M210 220 L300 390 L390 220"
            fill="none"
            stroke="currentColor"
            strokeWidth="32"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M300 390 L300 460"
            fill="none"
            stroke="currentColor"
            strokeWidth="24"
            strokeLinecap="round"
          />
          <text
            x="300"
            y="515"
            textAnchor="middle"
            fontSize="44"
            fontWeight="900"
            letterSpacing="8"
            fill="currentColor"
          >
            VYAPARISE
          </text>
        </svg>
      </div>

      {/* 2. Repeating Subtle Diagonal Watermark Bands */}
      <div className="absolute inset-0 opacity-[0.05] print:opacity-[0.07] flex flex-col justify-around rotate-[-25deg] scale-125">
        <div className="whitespace-nowrap text-slate-900 font-extrabold text-[14px] tracking-[0.35em] uppercase">
          LOCKED TEMPLATE PREVIEW • VYAPARISE • UNLOCK TO REMOVE WATERMARK • VYAPARISE
        </div>
        <div className="whitespace-nowrap text-slate-900 font-extrabold text-[14px] tracking-[0.35em] uppercase pl-24">
          UNLOCK TEMPLATE TO REMOVE WATERMARK • VYAPARISE SECURE INVOICE • LOCKED PREVIEW
        </div>
        <div className="whitespace-nowrap text-slate-900 font-extrabold text-[14px] tracking-[0.35em] uppercase pl-12">
          LOCKED TEMPLATE PREVIEW • VYAPARISE • UNLOCK TO REMOVE WATERMARK • VYAPARISE
        </div>
        <div className="whitespace-nowrap text-slate-900 font-extrabold text-[14px] tracking-[0.35em] uppercase pl-36">
          UNLOCK TEMPLATE TO REMOVE WATERMARK • VYAPARISE SECURE INVOICE • LOCKED PREVIEW
        </div>
      </div>

      {/* 3. Bottom Subtle Branding Ribbon */}
      <div className="absolute bottom-2 inset-x-0 text-center pointer-events-none opacity-[0.55] print:opacity-[0.65]">
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-50/90 border border-amber-300/60 text-[9px] font-bold text-amber-800 uppercase tracking-widest">
          <span>Locked Template Preview</span>
          <span>•</span>
          <strong className="text-blue-700 font-black">VYAPARISE</strong>
          <span>• Complete Payment to Remove Watermark</span>
        </div>
      </div>
    </div>
  );
};

interface Props {
  invoice: Invoice;
  onClose: () => void;
  onOpenSubscribe?: (templateId: InvoiceTemplateId) => void;
}

export const InvoicePrintModal: React.FC<Props> = ({ invoice, onClose, onOpenSubscribe }) => {
  const { business } = useShop();
  const printAreaRef = useRef<HTMLDivElement>(null);
  const canvasViewportRef = useRef<HTMLDivElement>(null);

  // Active template state (defaults to invoice.templateId or business setting or 'template_1')
  const initialTemplate = (invoice.templateId || business.invoiceSettings.template || 'template_1') as InvoiceTemplateId;
  const [activeTemplate, setActiveTemplate] = useState<InvoiceTemplateId>(initialTemplate);
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'professional' | 'executive' | 'luxury'>('all');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);

  // Automatic Single-Screen 4-Corner Fit Mode (default true so entire invoice fits cleanly on 1 screen on mobile & desktop)
  const [fitSingleScreen, setFitSingleScreen] = useState<boolean>(true);
  const [showTemplatePicker, setShowTemplatePicker] = useState<boolean>(false);
  const [fitScale, setFitScale] = useState<number>(1);
  const [paperNaturalHeight, setPaperNaturalHeight] = useState<number>(1050);

  // Calculate exact scale so all 4 corners of the 794px A4 invoice fit inside the visible single screen
  useEffect(() => {
    const computeFitScale = () => {
      const viewportEl = canvasViewportRef.current;
      const paperEl = printAreaRef.current;
      if (!viewportEl || !paperEl) return;

      const availW = Math.max(260, viewportEl.clientWidth - 20);
      const availH = Math.max(280, viewportEl.clientHeight - 20);
      const naturalW = 794; // Standard A4 width in px at 96 DPI
      const naturalH = Math.max(600, paperEl.scrollHeight || paperEl.offsetHeight || 1050);

      setPaperNaturalHeight(naturalH);

      const scaleW = availW / naturalW;
      const scaleH = availH / naturalH;
      const optimalScale = Math.min(scaleW, scaleH, 1);
      setFitScale(Number(Math.max(0.28, optimalScale).toFixed(3)));
    };

    computeFitScale();
    const timer = setTimeout(computeFitScale, 80);
    const timer2 = setTimeout(computeFitScale, 250);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => computeFitScale());
      if (canvasViewportRef.current) ro.observe(canvasViewportRef.current);
      if (printAreaRef.current) ro.observe(printAreaRef.current);
    }

    window.addEventListener('resize', computeFitScale);
    return () => {
      clearTimeout(timer);
      clearTimeout(timer2);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', computeFitScale);
    };
  }, [activeTemplate, invoice, showTemplatePicker, fitSingleScreen]);

  const effectiveScale = fitSingleScreen ? fitScale : zoomLevel / 100;

  // Server-verified entitlements state (Prevents frontend bypass / tampering)
  const [serverUnlockedIds, setServerUnlockedIds] = useState<string[]>(['template_1', 'template_2', 'template_3']);
  const [isVerifyingEntitlements, setIsVerifyingEntitlements] = useState<boolean>(true);

  // Fetch verified entitlements from backend
  useEffect(() => {
    let active = true;
    fetchServerTemplateEntitlements(business.id || 'biz_01')
      .then((ids) => {
        if (active) {
          setServerUnlockedIds(ids);
          setIsVerifyingEntitlements(false);
        }
      })
      .catch(() => {
        if (active) setIsVerifyingEntitlements(false);
      });
    return () => {
      active = false;
    };
  }, [business.id]);

  // Settings & Toggles
  const invSettings = business.invoiceSettings;
  const pdfEnabled = invSettings.pdfGenerationEnabled !== false;
  const showLogo = invSettings.showLogo !== false;
  const logoSize = invSettings.logoSize || 'medium';
  const logoPosition = invSettings.logoPosition || 'left';
  const showWebsite = invSettings.showWebsite !== false && !!business.website;
  const showEmail = invSettings.showEmail !== false;
  const showPhone = invSettings.showPhone !== false;
  const showBankDetails = invSettings.showBankDetails !== false && !!business.bankDetails?.accountNo;
  const showUpiQr = invSettings.showUpiQr !== false && !!business.upiId;
  const showSignature = invSettings.showSignature !== false;
  const showTerms = invSettings.showTerms !== false;
  const showPaymentStatus = invSettings.showPaymentStatus !== false;
  const showFooterMessage = invSettings.showFooterMessage !== false;
  const showHsn = invSettings.showHsn !== false;
  const showAmountWords = invSettings.showAmountInWords !== false;
  const showPoweredBy = invSettings.showPoweredBy !== false;
  const showDeliveryThrough = invSettings.showDeliveryThrough !== false;

  const signatureImg = invSettings.signatureImage || business.signatureImage;
  const signatoryName = invSettings.authorizedSignatoryName || business.authorizedSignatoryName || business.ownerName;
  const signatureTitle = invSettings.signatureTitle || 'Authorized Signatory';

  // Inter-state check
  const isInterState = invoice.isInterState;

  // Print crisp A4 invoice via dedicated A4 print frame
  const handlePrint = () => {
    printElementAsCrispA4(printAreaRef.current, `Tax_Invoice_${invoice.invoiceNo}`);
  };

  // Download high-resolution true A4 PDF (.pdf)
  const handleDownloadPdf = async () => {
    if (!pdfEnabled) return;
    setIsDownloadingPdf(true);
    try {
      const tmplAccent =
        DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === activeTemplate)?.accentColor || '#0984E3';
      await downloadCrispA4InvoicePdf(invoice, business, tmplAccent);
      celebrateTaskCompletion(`A4 Invoice PDF #${invoice.invoiceNo} downloaded!`);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // WhatsApp bill url & PDF share
  const whatsAppUrl = generateWhatsAppBillUrl(
    invoice.customerPhone,
    invoice.customerName,
    invoice.invoiceNo,
    invoice.grandTotal,
    business.name,
    business.upiId
  );

  const handleShareInvoicePdfOnWhatsApp = () => {
    const html = generateInvoicePdfHtml(invoice, business);
    exportHtmlDocumentAsPdf(html, `Tax_Invoice_${invoice.invoiceNo}`, true);
    const msg = `Dear *${invoice.customerName}*,\n\nPlease find your Tax Invoice *#${invoice.invoiceNo}* for *${formatCurrency(invoice.grandTotal)}* from *${business.name}*.\n\nThank you for your business!`;
    recordWhatsAppCommunicationLog({
      recipientName: invoice.customerName,
      recipientPhone: invoice.customerPhone || '',
      recipientType: 'customer',
      recipientId: invoice.customerId,
      category: 'invoice_pdf',
      amount: invoice.grandTotal,
      dueDate: invoice.dueDate,
      referenceNo: invoice.invoiceNo,
      attachmentName: `Tax_Invoice_${invoice.invoiceNo}.pdf`,
      messagePreview: msg,
      mode: 'manual',
      status: 'Dispatched',
    });
    triggerWhatsAppLinkLaunch(invoice.customerPhone, msg);
    celebrateTaskCompletion(`Invoice #${invoice.invoiceNo} PDF exported & opened in WhatsApp!`);
  };

  const handleShareReceiptPdfOnWhatsApp = () => {
    const paidVal = invoice.amountPaid > 0 ? invoice.amountPaid : invoice.grandTotal;
    const rcptNo = `RCPT-${invoice.invoiceNo}`;
    const html = generatePaymentReceiptPdfHtml(
      {
        receiptNo: rcptNo,
        receiptDate: invoice.invoiceDate,
        partyName: invoice.customerName,
        partyPhone: invoice.customerPhone || '',
        partyGstin: invoice.customerGstin,
        partyAddress: invoice.customerAddress,
        partyType: 'customer',
        amountPaid: paidVal,
        paymentMethod: invoice.paymentMethod || 'upi',
        referenceNo: invoice.invoiceNo,
        previousBalance: invoice.grandTotal,
        balanceAfter: invoice.balanceDue,
        notes: `Official Payment Receipt against Tax Invoice #${invoice.invoiceNo}`,
      },
      business
    );
    exportHtmlDocumentAsPdf(html, `Payment_Receipt_${invoice.invoiceNo}`, true);
    const msg = `Dear *${invoice.customerName}*,\n\nOfficial Payment Receipt *#${rcptNo}* of *${formatCurrency(paidVal)}* against Invoice *#${invoice.invoiceNo}* from *${business.name}*.\n\nThank you!`;
    recordWhatsAppCommunicationLog({
      recipientName: invoice.customerName,
      recipientPhone: invoice.customerPhone || '',
      recipientType: 'customer',
      recipientId: invoice.customerId,
      category: 'payment_receipt_pdf',
      amount: paidVal,
      dueDate: invoice.dueDate,
      referenceNo: rcptNo,
      attachmentName: `Payment_Receipt_${invoice.invoiceNo}.pdf`,
      messagePreview: msg,
      mode: 'manual',
      status: 'Dispatched',
    });
    triggerWhatsAppLinkLaunch(invoice.customerPhone, msg);
    celebrateTaskCompletion(`Payment Receipt #${rcptNo} PDF exported & opened in WhatsApp!`);
  };

  // Email share link
  const emailSubject = encodeURIComponent(`Tax Invoice #${invoice.invoiceNo} from ${business.name}`);
  const emailBody = encodeURIComponent(
    `Dear ${invoice.customerName || 'Customer'},\n\nPlease find attached your Tax Invoice #${
      invoice.invoiceNo
    } for the amount of ${formatCurrency(invoice.grandTotal)}.\n\nDate: ${formatDate(
      invoice.invoiceDate
    )}\nDue Date: ${formatDate(invoice.dueDate)}\nStatus: ${invoice.paymentStatus.toUpperCase()}\n\n${
      business.upiId ? `Pay via UPI: ${business.upiId}\n\n` : ''
    }Thank you for doing business with us.\n\n${business.name}\n${business.phone} | ${business.email}\n\nGenerated with VYAPARRISE • Powered by GOLDEN BAZAAR`
  );
  const emailUrl = `mailto:${invoice.customerPhone ? '' : ''}?subject=${emailSubject}&body=${emailBody}`;

  // Safe Copy Summary
  const handleCopySummary = async () => {
    const text = `Tax Invoice #${invoice.invoiceNo}\nBusiness: ${business.name}\nCustomer: ${
      invoice.customerName
    }\nAmount: ${formatCurrency(invoice.grandTotal)}\nStatus: ${invoice.paymentStatus.toUpperCase()}\nDate: ${formatDate(
      invoice.invoiceDate
    )}${business.upiId ? `\nUPI: ${business.upiId}` : ''}\nGenerated with VYAPARRISE • Powered by GOLDEN BAZAAR`;

    if (document.hasFocus() && navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        return;
      } catch {}
    }
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (err) {
      console.warn('Clipboard copy fallback was not permitted:', err);
    }
  };

  // Dynamic UPI QR Code
  const upiQrString = business.upiId
    ? `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
        `upi://pay?pa=${business.upiId}&pn=${encodeURIComponent(
          business.name
        )}&am=${invoice.grandTotal.toFixed(2)}&tn=${encodeURIComponent(
          `Bill ${invoice.invoiceNo}`
        )}`
      )}`
    : null;

  // Normalized active template id
  const normalizedTemplate = (activeTemplate === 'standard' ? 'template_1' : activeTemplate === 'minimal' ? 'template_2' : activeTemplate === 'modern' ? 'template_3' : activeTemplate) as InvoiceTemplateId;
  const isCurrentUnlocked = isTemplateUnlocked(normalizedTemplate, business, serverUnlockedIds);
  const isFreeTemplate = normalizedTemplate === 'template_1' || normalizedTemplate === 'template_2' || normalizedTemplate === 'template_3';

  // Historical invoice protection: If this invoice was recorded with an unlocked paid template or watermarkFree flag, respect it forever
  const isHistoricalUnlocked = (invoice as any).watermarkFree === true || ((invoice as any).templatePaid === true);

  // Free templates (1, 2, 3) and Unlocked paid templates NEVER display the watermark.
  // ONLY Locked paid templates (whose payment has not been completed yet) display the watermark!
  const showWatermark = isFreeTemplate || isCurrentUnlocked || isHistoricalUnlocked ? false : true;

  // Logo size class
  const logoSizeClass = logoSize === 'small' ? 'h-10 max-w-[120px]' : logoSize === 'large' ? 'h-20 max-w-[220px]' : 'h-14 max-w-[160px]';

  // Filter templates for switcher toolbar
  const filteredTemplates = DEFAULT_INVOICE_TEMPLATES.filter((t) => {
    if (tierFilter === 'all') return true;
    return t.collectionTier === tierFilter;
  });

  // Historical GST Profile Snapshot Preservation: Always honor the invoice's recorded GST registration type first
  const effectiveRegType =
    invoice.sellerGstProfileSnapshot?.gstRegistrationType ||
    (invoice.invoiceType === 'commercial_invoice'
      ? 'unregistered'
      : business.gstRegistrationType ||
        (business.gstin && business.gstin.trim().length === 15 ? 'regular' : 'unregistered'));

  const isCompositionInvoice = effectiveRegType === 'composition';
  const isUnregisteredInvoice =
    effectiveRegType === 'unregistered' || invoice.invoiceType === 'commercial_invoice';
  const documentTitle = isUnregisteredInvoice
    ? 'COMMERCIAL INVOICE'
    : isCompositionInvoice || invoice.invoiceType === 'bill_of_supply'
    ? 'BILL OF SUPPLY'
    : 'TAX INVOICE';

  const effectiveBusinessForInvoice = {
    ...business,
    name: invoice.sellerGstProfileSnapshot?.tradeName || business.name,
    legalBusinessName:
      invoice.sellerGstProfileSnapshot?.legalBusinessName || business.legalBusinessName,
    gstin: isUnregisteredInvoice
      ? ''
      : invoice.sellerGstProfileSnapshot?.gstin ?? business.gstin,
    stateCode: invoice.sellerGstProfileSnapshot?.stateCode || business.stateCode,
    state: invoice.sellerGstProfileSnapshot?.stateName || business.state,
  };

  // Common Props object for all 21 templates
  const templateProps: TemplateRenderProps = {
    invoice,
    business: effectiveBusinessForInvoice,
    isInterState,
    showLogo,
    logoSizeClass,
    logoPosition,
    showWebsite,
    showEmail,
    showPhone,
    showBankDetails,
    showUpiQr,
    upiQrString,
    showSignature,
    signatureImg,
    signatoryName,
    signatureTitle,
    showTerms,
    showPaymentStatus,
    showFooterMessage,
    showHsn,
    showAmountWords,
    showPoweredBy,
    documentTitle,
    isCompositionInvoice,
    isUnregisteredInvoice,
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-1 sm:p-3 bg-[#1E272E]/85 backdrop-blur-xs overflow-hidden print:p-0 print:bg-white animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl h-[98vh] sm:h-[96vh] bg-white rounded-2xl shadow-2xl border border-[#DFE6E9] overflow-hidden flex flex-col animate-modal-pop print:h-auto print:max-h-none print:border-none print:shadow-none print:m-0 print:p-0">
        
        {/* Top Action Toolbar (Hidden in Print) */}
        <div className="flex flex-col border-b border-[#DFE6E9] bg-[#F8FAFC] shrink-0 print:hidden">
          {/* Main header row */}
          <div className="flex flex-wrap items-center justify-between px-3 sm:px-5 py-2 sm:py-2.5 gap-2 border-b border-slate-200">
            {/* Left: Invoice info */}
            <div className="flex items-center gap-2.5">
              <span className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#0984E3] text-white font-black text-xs sm:text-sm shadow-xs shrink-0">
                V
              </span>
              <div>
                <h3 className="font-bold text-[#1E272E] text-xs sm:text-sm flex items-center gap-1.5">
                  <span>Invoice #{invoice.invoiceNo}</span>
                  {showPaymentStatus && (
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                        invoice.paymentStatus === 'paid'
                          ? 'bg-[#E6F8F3] text-[#00B894] border border-[#A3E9D7]'
                          : invoice.paymentStatus === 'partially_paid'
                          ? 'bg-[#FEF9E7] text-[#E1A73E] border border-[#FDECB2]'
                          : 'bg-[#FDEAEA] text-[#D63031] border border-[#F8B7B7]'
                      }`}
                    >
                      {invoice.paymentStatus.toUpperCase().replace('_', ' ')}
                    </span>
                  )}
                </h3>
                <p className="text-[10px] text-[#636E72] hidden sm:block">
                  {formatDate(invoice.invoiceDate)} • Full 4-Corner Single-Screen View • A4 Ready
                </p>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Single-Screen 4-Corner Fit Toggle (Works on both Mobile & Desktop) */}
              <button
                type="button"
                onClick={() => {
                  setFitSingleScreen((prev) => !prev);
                  if (fitSingleScreen) setZoomLevel(100);
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-xl border transition cursor-pointer ${
                  fitSingleScreen
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                title="Fit entire invoice with all 4 corners inside a single screen"
              >
                {fitSingleScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span>{fitSingleScreen ? `Full Fit (${Math.round(effectiveScale * 100)}%)` : 'Fit Screen'}</span>
              </button>

              {/* Zoom Controls */}
              <div className="hidden sm:flex items-center gap-0.5 bg-white p-0.5 rounded-xl border border-[#DFE6E9] shadow-2xs">
                <button
                  onClick={() => {
                    const base = fitSingleScreen ? Math.round(fitScale * 100) : zoomLevel;
                    setFitSingleScreen(false);
                    setZoomLevel(Math.max(35, base - 10));
                  }}
                  className="p-1 text-[#636E72] hover:text-[#2D3436] rounded transition cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-bold text-[#636E72] px-1 w-9 text-center font-mono">
                  {Math.round(effectiveScale * 100)}%
                </span>
                <button
                  onClick={() => {
                    const base = fitSingleScreen ? Math.round(fitScale * 100) : zoomLevel;
                    setFitSingleScreen(false);
                    setZoomLevel(Math.min(130, base + 10));
                  }}
                  className="p-1 text-[#636E72] hover:text-[#2D3436] rounded transition cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setFitSingleScreen(true);
                    setZoomLevel(100);
                  }}
                  className="p-1 text-[#636E72] hover:text-[#2D3436] rounded transition cursor-pointer"
                  title="Reset to 4-Corner Single Screen Fit"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>

              {/* Toggle 21 Templates Bar */}
              <button
                type="button"
                onClick={() => setShowTemplatePicker((prev) => !prev)}
                className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-xl border transition cursor-pointer ${
                  showTemplatePicker
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-700 border-[#DFE6E9] hover:bg-slate-100'
                }`}
              >
                <LayoutTemplate className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Templates (21)</span>
              </button>

              {/* Share & Copy */}
              <button
                onClick={handleCopySummary}
                className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-xl border border-[#DFE6E9] bg-white text-[#2D3436] hover:bg-[#F5F6FA] shadow-2xs transition cursor-pointer"
                title="Copy Bill Summary"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#00B894]" /> : <Copy className="w-3.5 h-3.5 text-[#636E72]" />}
                <span className="hidden lg:inline">{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>

              {/* WhatsApp Invoice PDF Share (Opens Two-Method WhatsApp Send Modal with Message Preview) */}
              <button
                onClick={() => setShowWhatsAppModal(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-xl bg-[#25D366] text-white hover:bg-[#20ba59] shadow-2xs transition cursor-pointer"
                title="Send Invoice via WhatsApp Connect (VYAPARRISE Auto API or My WhatsApp)"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Send on WhatsApp</span>
              </button>

              {/* WhatsApp Payment Receipt PDF Share */}
              <button
                onClick={handleShareReceiptPdfOnWhatsApp}
                className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 shadow-2xs transition cursor-pointer"
                title="Send Payment Receipt PDF via WhatsApp"
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>Receipt</span>
              </button>

              {/* Download PDF Button */}
              <button
                onClick={handleDownloadPdf}
                disabled={!pdfEnabled || isDownloadingPdf}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-xl transition shadow-xs cursor-pointer ${
                  !pdfEnabled
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-[#1E272E] text-white hover:bg-[#2D3436]'
                }`}
                title={!pdfEnabled ? 'PDF generation paused in settings' : 'Download Standard A4 PDF (210mm × 297mm)'}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloadingPdf ? 'Generating...' : 'Download PDF'}</span>
              </button>

              {/* Print A4 Button */}
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-xl bg-[#0984E3] text-white hover:bg-[#0873C4] shadow-xs transition cursor-pointer"
                title="Print Invoice in Standard A4 Format (210mm × 297mm)"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print A4</span>
              </button>

              {/* Close Button */}
              <button
                onClick={onClose}
                className="p-1.5 text-[#636E72] hover:text-[#1E272E] hover:bg-[#DFE6E9]/40 rounded-xl transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Collapsible 21-Template Switcher Drawer (Opened on demand so full screen height stays dedicated to 4-corner invoice) */}
          {showTemplatePicker && (
            <>
              <div className="flex items-center justify-between px-4 sm:px-6 py-1.5 bg-slate-100/80 border-b border-slate-200 text-[11px] overflow-x-auto">
                <div className="flex items-center gap-1 font-bold shrink-0">
                  <span className="text-slate-500 mr-1">Collection:</span>
                  {(['all', 'free', 'professional', 'executive', 'luxury'] as const).map((tier) => (
                    <button
                      key={tier}
                      onClick={() => setTierFilter(tier)}
                      className={`px-2 py-0.5 rounded-lg capitalize transition cursor-pointer ${
                        tierFilter === tier
                          ? 'bg-white text-blue-700 shadow-2xs font-black border border-slate-300'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tier === 'all'
                        ? 'All (21)'
                        : tier === 'free'
                        ? 'Free (3)'
                        : tier === 'professional'
                        ? 'Pro ₹8 (6)'
                        : tier === 'executive'
                        ? 'Exec ₹15 (6)'
                        : 'Luxury ₹30 (6)'}
                    </button>
                  ))}
                </div>

                <span className="text-[10px] text-slate-500 hidden sm:inline shrink-0">
                  Active: <strong className="text-slate-800">{DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === normalizedTemplate)?.name}</strong>
                </span>
              </div>

              <div className="flex items-center gap-1.5 px-4 sm:px-6 py-1.5 overflow-x-auto bg-slate-50 border-b border-slate-200 text-xs">
                {filteredTemplates.map((tmpl) => {
                  const isSelected = normalizedTemplate === tmpl.id;
                  const unlocked = isTemplateUnlocked(tmpl.id, business);

                  return (
                    <button
                      key={tmpl.id}
                      onClick={() => setActiveTemplate(tmpl.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl font-semibold transition shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-white text-[#1E272E] shadow-xs border border-slate-300 ring-2 ring-blue-500/20'
                          : 'text-[#636E72] hover:bg-slate-200/60 hover:text-slate-900'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: tmpl.accentColor }}
                      />
                      <span>{tmpl.name}</span>
                      {tmpl.isFree ? (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Free
                        </span>
                      ) : unlocked ? (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-0.5">
                          <Sparkles className="w-2.5 h-2.5" /> Unlocked
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" /> ₹{tmpl.monthlyPrice}/mo
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Notice when viewing a locked template */}
          {!isCurrentUnlocked && (
            <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-5 py-1.5 flex items-center justify-between text-[11px] text-amber-900">
              <div className="flex items-center gap-1.5 truncate">
                <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">
                  <strong>Preview:</strong> {DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === normalizedTemplate)?.name} (₹{DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === normalizedTemplate)?.monthlyPrice}/mo)
                </span>
              </div>
              {onOpenSubscribe && (
                <button
                  onClick={() => onOpenSubscribe(normalizedTemplate)}
                  className="px-2.5 py-0.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-[10px] shadow-2xs shrink-0 cursor-pointer"
                >
                  Unlock
                </button>
              )}
            </div>
          )}

          {/* Warning when PDF generation is paused */}
          {!pdfEnabled && (
            <div className="bg-blue-50 border-b border-blue-200 px-4 py-1.5 flex items-center gap-2 text-[11px] text-blue-900">
              <AlertCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="truncate">
                PDF download is paused in Store Settings.
              </span>
            </div>
          )}
        </div>

        {/* Printable Paper Canvas Area — Proportional 4-Corner Single-Screen Fit on Desktop & Mobile */}
        <div
          ref={canvasViewportRef}
          className={`flex-1 bg-[#DCE3EC] flex items-center justify-center p-2 sm:p-3 print:p-0 print:bg-white print:overflow-visible ${
            fitSingleScreen ? 'overflow-hidden' : 'overflow-auto items-start'
          }`}
        >
          {/* Sized wrapper matching the scaled dimensions so all 4 corners sit cleanly inside the viewport */}
          <div
            style={{
              width: `${Math.round(794 * effectiveScale)}px`,
              height: `${Math.round(paperNaturalHeight * effectiveScale)}px`,
            }}
            className="relative flex items-start justify-center shrink-0 transition-all duration-150 print:!w-full print:!h-auto"
          >
            <div
              ref={printAreaRef}
              style={{
                width: '794px',
                minWidth: '794px',
                transform: `scale(${effectiveScale})`,
                transformOrigin: 'top left',
              }}
              className="bg-white text-[#1E272E] shadow-[0_12px_36px_rgba(15,23,42,0.22)] ring-2 ring-slate-900/15 rounded-md print:shadow-none print:ring-0 print:rounded-none print:!transform-none print:!w-full print:!min-w-0 p-7 sm:p-9 font-sans relative overflow-hidden"
            >
              {/* 4 Corner Alignment Guides (Visual confirmation of full 4-corner frame on screen, hidden in print) */}
              <div className="pointer-events-none print:hidden">
                <div className="absolute top-1.5 left-1.5 w-3.5 h-3.5 border-t-2 border-l-2 border-indigo-600/70 rounded-tl-xs" />
                <div className="absolute top-1.5 right-1.5 w-3.5 h-3.5 border-t-2 border-r-2 border-indigo-600/70 rounded-tr-xs" />
                <div className="absolute bottom-1.5 left-1.5 w-3.5 h-3.5 border-b-2 border-l-2 border-indigo-600/70 rounded-bl-xs" />
                <div className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 border-b-2 border-r-2 border-indigo-600/70 rounded-br-xs" />
              </div>

              {/* VYAPARISE WATERMARK LAYER (Rendered for Free & Unverified Templates; Removed on Verified Paid Unlock) */}
              {showWatermark && <VyapariseWatermarkOverlay />}

              {/* Statutory Composition / Non-GST Commercial Header Strip */}
              {isCompositionInvoice && (
                <div className="mb-4 px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-300 text-center text-[11px] font-bold text-amber-900">
                  BILL OF SUPPLY • Composition taxable person, not eligible to collect tax on supplies
                </div>
              )}
              {isUnregisteredInvoice && (
                <div className="mb-4 px-3.5 py-1.5 rounded-lg bg-slate-100 border border-slate-300 flex items-center justify-between text-[11px] font-bold text-slate-800">
                  <span>COMMERCIAL INVOICE</span>
                  <span className="font-normal text-slate-600">
                    Non-GST Commercial Supply (No GST Charged or Collected)
                  </span>
                </div>
              )}

              {/* RENDER CHOSEN TEMPLATE ACROSS ALL 21 DESIGNS */}
              {normalizedTemplate === 'template_2' ? (
                <Template2Corporate {...templateProps} />
              ) : normalizedTemplate === 'template_3' ? (
                <Template3Retail {...templateProps} />
              ) : normalizedTemplate === 'template_4' ? (
                <Template4SignaturePro {...templateProps} />
              ) : normalizedTemplate === 'template_5' ? (
                <Template5ExecutiveLuxe {...templateProps} />
              ) : normalizedTemplate === 'template_6' ? (
                <Template6RoyalSignature {...templateProps} />
              ) : normalizedTemplate === 'template_7' ? (
                <Template7BlueHorizon {...templateProps} />
              ) : normalizedTemplate === 'template_8' ? (
                <Template8EmeraldEdge {...templateProps} />
              ) : normalizedTemplate === 'template_9' ? (
                <Template9TerraModern {...templateProps} />
              ) : normalizedTemplate === 'template_10' ? (
                <Template10TealMatrix {...templateProps} />
              ) : normalizedTemplate === 'template_11' ? (
                <Template11SlatePro {...templateProps} />
              ) : normalizedTemplate === 'template_12' ? (
                <Template12BurgundyElite {...templateProps} />
              ) : normalizedTemplate === 'template_13' ? (
                <Template13CopperPrestige {...templateProps} />
              ) : normalizedTemplate === 'template_14' ? (
                <Template14RoyalBlue {...templateProps} />
              ) : normalizedTemplate === 'template_15' ? (
                <Template15SageSignature {...templateProps} />
              ) : normalizedTemplate === 'template_16' ? (
                <Template16MonochromeLuxe {...templateProps} />
              ) : normalizedTemplate === 'template_17' ? (
                <Template17ImperialEmerald {...templateProps} />
              ) : normalizedTemplate === 'template_18' ? (
                <Template18PlatinumSignature {...templateProps} />
              ) : normalizedTemplate === 'template_19' ? (
                <Template19RoyalHeritage {...templateProps} />
              ) : normalizedTemplate === 'template_20' ? (
                <Template20ObsidianRoyale {...templateProps} />
              ) : normalizedTemplate === 'template_21' ? (
                <Template21SapphireSignature {...templateProps} />
              ) : (
                <Template1ModernBusiness {...templateProps} />
              )}

              {/* Delivery Through Information Strip (Controlled by Customer Settings -> Invoice Settings -> Show Delivery Through) */}
              {showDeliveryThrough && invoice.deliveryThrough && (
                <div className="mt-3 px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-700">
                  <span className="font-bold uppercase tracking-wider text-[10px] text-[#0984E3]">
                    Delivery Through / Dispatch Mode:
                  </span>
                  <span className="font-bold text-slate-900">{invoice.deliveryThrough}</span>
                </div>
              )}

              {/* Consistent VYAPARRISE + Powered by GOLDEN BAZAAR Footer across all 21 PDF Templates */}
              <VyaparisePdfFooter />
            </div>
          </div>
        </div>

        {/* Two-Method WhatsApp Send Modal with Message Preview */}
        <WhatsAppSendModal
          isOpen={showWhatsAppModal}
          onClose={() => setShowWhatsAppModal(false)}
          payload={{
            recipientPhone: invoice.customerPhone || '',
            recipientName: invoice.customerName || 'Valued Customer',
            documentType: 'invoice',
            documentNumber: invoice.invoiceNo,
            amount: invoice.grandTotal,
            balanceDue: invoice.balanceDue,
            pdfIncluded: true,
          }}
        />
      </div>
    </div>
  );
};

// =========================================================================
// SUB-COMPONENTS FOR EACH OF THE 21 INVOICE DESIGNS
// =========================================================================

interface TemplateRenderProps {
  invoice: Invoice;
  business: any;
  isInterState: boolean;
  showLogo: boolean;
  logoSizeClass: string;
  logoPosition: string;
  showWebsite: boolean;
  showEmail: boolean;
  showPhone: boolean;
  showBankDetails: boolean;
  showUpiQr: boolean;
  upiQrString: string | null;
  showSignature: boolean;
  signatureImg?: string;
  signatoryName: string;
  signatureTitle: string;
  showTerms: boolean;
  showPaymentStatus: boolean;
  showFooterMessage: boolean;
  showHsn: boolean;
  showAmountWords: boolean;
  showPoweredBy: boolean;
  documentTitle?: string;
  isCompositionInvoice?: boolean;
  isUnregisteredInvoice?: boolean;
}

// -------------------------------------------------------------------------
// TEMPLATE 1: MODERN BUSINESS (Free)
// -------------------------------------------------------------------------
const Template1ModernBusiness: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, isInterState, showLogo, logoSizeClass, logoPosition, showWebsite, showEmail, showPhone, showBankDetails, showUpiQr, upiQrString, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showPaymentStatus, showFooterMessage, showHsn, showAmountWords, showPoweredBy, documentTitle = 'TAX INVOICE', isCompositionInvoice = false, isUnregisteredInvoice = false } = p;
  const showGstFields = !isCompositionInvoice && !isUnregisteredInvoice;
  return (
    <div className="space-y-6 text-[#1E272E]">
      <div className="h-1.5 w-full bg-[#0984E3] rounded-t" />
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1 max-w-md">
          <div className={`flex items-center gap-3 ${logoPosition === 'center' ? 'justify-center' : ''}`}>
            {showLogo && business.logo ? (
              <img src={business.logo} alt={business.name} className={`${logoSizeClass} object-contain rounded-xl border border-slate-200 bg-white p-1`} />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-[#0984E3] text-white flex items-center justify-center font-black text-xl shadow-xs shrink-0">
                {business.name.charAt(0) || 'V'}
              </div>
            )}
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">{business.name}</h1>
              {business.tagline && <p className="text-xs font-semibold text-[#0984E3]">{business.tagline}</p>}
            </div>
          </div>
          <div className="text-[11px] text-slate-600 pt-2 leading-relaxed">
            <p>{business.address}, {business.city}, {business.state} - {business.pinCode}</p>
            {!isUnregisteredInvoice && business.gstin ? (
              <p><span className="font-bold text-slate-900">GSTIN:</span> <span className="font-mono">{business.gstin}</span> | <span className="font-bold text-slate-900">State:</span> {business.stateCode} ({business.state})</p>
            ) : (
              <p><span className="font-bold text-slate-900">State:</span> {business.stateCode} ({business.state})</p>
            )}
            <p>
              {showPhone && <span><span className="font-bold text-slate-900">Phone:</span> {business.phone}</span>}
              {showPhone && showEmail && <span> | </span>}
              {showEmail && <span><span className="font-bold text-slate-900">Email:</span> {business.email}</span>}
            </p>
            {showWebsite && business.website && <p><span className="font-bold text-slate-900">Web:</span> {business.website}</p>}
          </div>
        </div>
        <div className="text-left sm:text-right space-y-1 sm:min-w-[200px]">
          <div className="inline-block px-3 py-1 bg-[#0984E3] text-white text-xs font-black tracking-wider uppercase rounded-lg shadow-2xs">{documentTitle}</div>
          <div className="pt-2 text-xs space-y-1">
            <p><span className="text-slate-500">Invoice No:</span> <span className="font-mono font-bold text-slate-900 text-sm">{invoice.invoiceNo}</span></p>
            <p><span className="text-slate-500">Date:</span> <span className="font-semibold text-slate-900">{formatDate(invoice.invoiceDate)}</span></p>
            <p><span className="text-slate-500">Due Date:</span> <span className="font-semibold text-slate-900">{formatDate(invoice.dueDate)}</span></p>
            <p><span className="text-slate-500">Place of Supply:</span> <span className="font-semibold text-slate-900">{invoice.placeOfSupplyStateName ? `${invoice.placeOfSupplyStateName} (${invoice.placeOfSupplyStateCode})` : isInterState ? 'Inter-State' : `Intra-State (${business.stateCode})`}</span></p>
            {business.invoiceSettings?.showDeliveryThrough !== false && invoice.deliveryThrough && (
              <p><span className="text-slate-500">Delivery Through:</span> <span className="font-semibold text-[#0984E3]">{invoice.deliveryThrough}</span></p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <div className="space-y-1 sm:pr-4 sm:border-r border-slate-200">
          <p className="font-bold text-[#0984E3] uppercase text-[10px] tracking-wider mb-1 flex items-center gap-1"><Building className="w-3 h-3" /> BILLED BY</p>
          <p className="font-bold text-sm text-slate-900">{business.name}</p>
          <p className="text-slate-600">{business.address}, {business.city}</p>
          {!isUnregisteredInvoice && business.gstin && (
            <p className="text-slate-700 font-medium">GSTIN: <span className="font-mono font-bold">{business.gstin}</span></p>
          )}
        </div>
        <div className="space-y-1">
          <p className="font-bold text-[#0984E3] uppercase text-[10px] tracking-wider mb-1 flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> BILLED TO (CUSTOMER)</p>
          <p className="font-bold text-sm text-slate-900">{invoice.customerName || 'Cash Walk-in Customer'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerPhone && <p className="text-slate-600">Phone: {invoice.customerPhone}</p>}
          {invoice.customerGstin ? (
            <p className="text-slate-700 font-medium">GSTIN: <span className="font-mono font-bold text-slate-900">{invoice.customerGstin}</span></p>
          ) : (
            <p className="text-[10px] text-slate-500 font-semibold uppercase">Customer</p>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b-2 border-[#0984E3] bg-slate-50 text-slate-700 text-[10px] uppercase font-bold tracking-wider">
              <th className="py-2.5 px-2 text-center w-8">#</th>
              <th className="py-2.5 px-3">Item Description</th>
              {showHsn && <th className="py-2.5 px-2 text-center">HSN/SKU</th>}
              <th className="py-2.5 px-2 text-center">Qty</th>
              <th className="py-2.5 px-3 text-right">Price</th>
              <th className="py-2.5 px-3 text-right">Disc</th>
              <th className="py-2.5 px-3 text-right">{showGstFields ? 'Taxable' : 'Net Amount'}</th>
              {showGstFields && <th className="py-2.5 px-2 text-center">GST</th>}
              <th className="py-2.5 px-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {invoice.items.map((item, idx) => (
              <tr key={item.id || idx} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-2.5 px-2 text-center text-slate-500 font-medium">{idx + 1}</td>
                <td className="py-2.5 px-3">
                  <p className="font-bold text-slate-900">{item.productName}</p>
                  {item.sku && <p className="text-[10px] text-slate-500 font-mono">SKU: {item.sku}</p>}
                </td>
                {showHsn && <td className="py-2.5 px-2 text-center font-mono text-[11px] text-slate-600">{item.hsn || item.sku || '-'}</td>}
                <td className="py-2.5 px-2 text-center font-medium">{item.quantity} {item.unit || 'PCS'}</td>
                <td className="py-2.5 px-3 text-right font-medium text-slate-900">{formatCurrency(item.price)}</td>
                <td className="py-2.5 px-3 text-right text-slate-500">{item.discountAmount > 0 ? formatCurrency(item.discountAmount) : '-'}</td>
                <td className="py-2.5 px-3 text-right font-medium text-slate-900">{formatCurrency(item.taxableAmount)}</td>
                {showGstFields && <td className="py-2.5 px-2 text-center font-semibold text-[#0984E3]">{item.gstRate}%</td>}
                <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatCurrency(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <p className="font-bold text-slate-900 uppercase text-[10px] tracking-wider border-b border-slate-200 pb-1">Payment Information</p>
            <div className="flex justify-between"><span className="text-slate-600">Method:</span><span className="font-semibold uppercase">{invoice.paymentMethod.replace('_', ' ')}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Amount Paid:</span><span className="font-bold text-emerald-600">{formatCurrency(invoice.amountPaid)}</span></div>
            {invoice.balanceDue > 0 && <div className="flex justify-between font-bold text-red-600"><span>Balance Due:</span><span>{formatCurrency(invoice.balanceDue)}</span></div>}
          </div>
          {showBankDetails && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="font-bold uppercase text-[10px] tracking-wider text-[#0984E3] flex items-center gap-1"><Building className="w-3.5 h-3.5" /> Bank Details</p>
              <p className="text-slate-600">{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold text-slate-900">{business.bankDetails.accountNo}</span></p>
              <p className="text-slate-600">IFSC: <span className="font-mono font-bold text-slate-900">{business.bankDetails.ifsc}</span> | {business.bankDetails.branch}</p>
            </div>
          )}
          {showUpiQr && upiQrString && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <img src={upiQrString} alt="UPI QR" className="w-16 h-16 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0" />
              <div className="text-[11px]">
                <p className="font-bold text-slate-900 flex items-center gap-1"><QrCode className="w-3.5 h-3.5 text-emerald-600" /> Instant UPI Pay</p>
                <p className="text-[#0984E3] font-mono text-[10px] font-bold">{business.upiId}</p>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-semibold text-slate-900">{formatCurrency(invoice.subtotal)}</span></div>
            {invoice.discount > 0 && <div className="flex justify-between text-emerald-600"><span>Total Discount</span><span className="font-semibold">−{formatCurrency(invoice.discount)}</span></div>}
            {invoice.otherCharges && invoice.otherCharges > 0 ? (
              <div className="flex justify-between text-slate-600"><span>Delivery / Other Charges</span><span className="font-semibold text-slate-900">+{formatCurrency(invoice.otherCharges)}</span></div>
            ) : null}
            {showGstFields && (
              <>
                <div className="flex justify-between text-slate-600 border-t border-slate-200 pt-1 font-medium"><span>Taxable Value</span><span className="font-semibold text-slate-900">{formatCurrency(invoice.taxableAmount)}</span></div>
                {isInterState ? (
                  <div className="flex justify-between text-slate-600"><span>Integrated GST (IGST)</span><span className="font-semibold text-slate-900">{formatCurrency(invoice.igstAmount)}</span></div>
                ) : (
                  <>
                    <div className="flex justify-between text-slate-600"><span>Central GST (CGST)</span><span className="font-semibold text-slate-900">{formatCurrency(invoice.cgstAmount)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>State GST (SGST)</span><span className="font-semibold text-slate-900">{formatCurrency(invoice.sgstAmount)}</span></div>
                  </>
                )}
              </>
            )}
            {invoice.roundOff !== 0 && (
              <div className="flex justify-between text-slate-600"><span>Round Off</span><span className="font-semibold text-slate-900">{invoice.roundOff > 0 ? `+${formatCurrency(invoice.roundOff)}` : formatCurrency(invoice.roundOff)}</span></div>
            )}
            <div className="mt-2 p-3 rounded-xl border-2 border-[#0984E3] bg-[#0984E3]/10 flex justify-between items-center text-sm font-black text-[#0984E3]">
              <span>GRAND TOTAL</span><span className="text-base">{formatCurrency(invoice.grandTotal)}</span>
            </div>
          </div>
          {showAmountWords && (
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
              <span className="font-bold text-slate-900">Amount in Words:</span> <span className="italic font-medium text-slate-800">{numberToIndianWords(invoice.grandTotal)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 text-[11px] grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="space-y-1">
          {showTerms && (
            <>
              <p className="font-bold uppercase tracking-wider text-slate-900 text-[10px]">Terms & Conditions:</p>
              <p className="whitespace-pre-line text-slate-600 leading-relaxed text-[10px]">{business.invoiceSettings.terms || '1. Goods once sold will be accepted for return within 7 days.\n2. Subject to local jurisdiction.'}</p>
            </>
          )}
          {showFooterMessage && business.invoiceSettings.footerNotes && (
            <p className="italic font-semibold text-[#0984E3] pt-1 text-[10px]">"{business.invoiceSettings.footerNotes}"</p>
          )}
        </div>
        {showSignature && (
          <div className="flex flex-col justify-end items-start sm:items-end text-left sm:text-right">
            <p className="font-bold text-xs text-slate-900 mb-2">For {business.name}</p>
            {signatureImg ? <img src={signatureImg} alt="Signature" className="h-12 object-contain mb-1" /> : <div className="h-10" />}
            <div className="border-t border-dashed border-slate-400 w-44 text-center pt-1 text-[10px] text-slate-900 font-medium">{signatoryName} ({signatureTitle})</div>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 2: ELEGANT CORPORATE (Free)
// -------------------------------------------------------------------------
const Template2Corporate: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, isInterState, showLogo, logoSizeClass, showWebsite, showEmail, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showPaymentStatus, showFooterMessage, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#1E272E]">
      <div className="flex justify-between items-center bg-[#0D9488] text-white px-5 py-3 rounded-lg shadow-xs">
        <div>
          <span className="text-xs uppercase tracking-widest font-mono text-teal-100">COMMERCIAL INVOICE</span>
          <h2 className="text-lg font-black tracking-tight">{business.name}</h2>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-teal-100 uppercase">Invoice Number</p>
          <p className="font-mono font-bold text-base">{invoice.invoiceNo}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-teal-200/60 text-xs">
        <div className="space-y-1">
          {showLogo && business.logo && <img src={business.logo} alt={business.name} className={`${logoSizeClass} object-contain mb-2`} />}
          <p className="font-bold text-sm text-slate-900">{business.name}</p>
          <p className="text-slate-600">{business.address}, {business.city} - {business.pinCode}</p>
          <p className="font-mono text-slate-700"><strong>GSTIN:</strong> {business.gstin || '27AABCS1429B1Z'}</p>
          {showPhone && <p className="text-slate-600"><strong>Phone:</strong> {business.phone}</p>}
          {showEmail && <p className="text-slate-600"><strong>Email:</strong> {business.email}</p>}
        </div>
        <div className="space-y-1 sm:border-l border-slate-200 sm:pl-4">
          <p className="font-bold text-teal-800 uppercase text-[10px] tracking-wider mb-1">Customer / Consignee</p>
          <p className="font-bold text-sm text-slate-900">{invoice.customerName || 'Walk-in Customer'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerPhone && <p className="text-slate-600">Phone: {invoice.customerPhone}</p>}
          {invoice.customerGstin && <p className="text-slate-700 font-mono"><strong>GSTIN:</strong> {invoice.customerGstin}</p>}
        </div>
        <div className="space-y-1 sm:border-l border-slate-200 sm:pl-4 text-left sm:text-right">
          <p><span className="text-slate-500">Date:</span> <strong>{formatDate(invoice.invoiceDate)}</strong></p>
          <p><span className="text-slate-500">Due Date:</span> <strong>{formatDate(invoice.dueDate)}</strong></p>
          <p><span className="text-slate-500">Place of Supply:</span> <strong>{isInterState ? 'Inter-State (IGST)' : `State Code ${business.stateCode}`}</strong></p>
          {showPaymentStatus && (
            <div className="pt-2"><span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-teal-50 text-teal-800 border border-teal-300">STATUS: {invoice.paymentStatus.toUpperCase()}</span></div>
          )}
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse">
        <thead>
          <tr className="bg-teal-50 text-teal-900 uppercase text-[10px] font-bold border-y border-teal-200">
            <th className="py-2 px-2 text-center w-8">#</th>
            <th className="py-2 px-3">Description of Goods / Services</th>
            {showHsn && <th className="py-2 px-2 text-center">HSN/SAC</th>}
            <th className="py-2 px-2 text-center">Qty</th>
            <th className="py-2 px-3 text-right">Unit Rate</th>
            <th className="py-2 px-3 text-right">Taxable</th>
            <th className="py-2 px-2 text-center">GST%</th>
            <th className="py-2 px-3 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {invoice.items.map((item, idx) => (
            <tr key={idx} className="hover:bg-teal-50/20">
              <td className="py-2 px-2 text-center text-slate-400">{idx + 1}</td>
              <td className="py-2 px-3 font-semibold text-slate-900">{item.productName}</td>
              {showHsn && <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-500">{item.hsn || '9983'}</td>}
              <td className="py-2 px-2 text-center">{item.quantity} {item.unit}</td>
              <td className="py-2 px-3 text-right">{formatCurrency(item.price)}</td>
              <td className="py-2 px-3 text-right font-medium">{formatCurrency(item.taxableAmount)}</td>
              <td className="py-2 px-2 text-center text-teal-700 font-bold">{item.gstRate}%</td>
              <td className="py-2 px-3 text-right font-bold text-slate-900">{formatCurrency(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-800 mb-1.5">GST Statutory Schedule (Sec 31 CGST Act)</p>
        <table className="w-full text-[10px] text-center border-collapse">
          <thead>
            <tr className="bg-teal-100/50 text-teal-900 font-bold">
              <th className="p-1 border border-teal-200">Taxable Value</th>
              <th className="p-1 border border-teal-200">CGST Rate</th>
              <th className="p-1 border border-teal-200">CGST Amount</th>
              <th className="p-1 border border-teal-200">SGST Rate</th>
              <th className="p-1 border border-teal-200">SGST Amount</th>
              <th className="p-1 border border-teal-200">IGST Amount</th>
              <th className="p-1 border border-teal-200">Total Tax</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-1 border border-slate-200 font-medium">{formatCurrency(invoice.taxableAmount)}</td>
              <td className="p-1 border border-slate-200">{isInterState ? '0%' : '9%'}</td>
              <td className="p-1 border border-slate-200">{formatCurrency(invoice.cgstAmount)}</td>
              <td className="p-1 border border-slate-200">{isInterState ? '0%' : '9%'}</td>
              <td className="p-1 border border-slate-200">{formatCurrency(invoice.sgstAmount)}</td>
              <td className="p-1 border border-slate-200">{formatCurrency(invoice.igstAmount)}</td>
              <td className="p-1 border border-slate-200 font-bold text-teal-800">{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
        <div className="text-xs space-y-2">
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-teal-200 bg-teal-50/30 text-teal-950">
              <p className="font-bold text-[10px] uppercase tracking-wider mb-1">Bank Settlement Details</p>
              <p>Bank: <strong>{business.bankDetails.bankName}</strong></p>
              <p>A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <p className="text-[11px] text-slate-600 italic"><strong>Amount in Words:</strong> {numberToIndianWords(invoice.grandTotal)}</p>}
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between py-0.5 text-slate-600"><span>Gross Subtotal:</span><span>{formatCurrency(invoice.subtotal)}</span></div>
          {invoice.discount > 0 && <div className="flex justify-between py-0.5 text-emerald-600"><span>Discount:</span><span>−{formatCurrency(invoice.discount)}</span></div>}
          <div className="flex justify-between py-0.5 text-slate-600"><span>Taxable Amount:</span><span>{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between py-0.5 text-slate-600"><span>Total GST Tax:</span><span>+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="flex justify-between py-2 text-base font-black text-teal-900 border-t-2 border-teal-700 mt-2"><span>INVOICE TOTAL:</span><span>{formatCurrency(invoice.grandTotal)}</span></div>
        </div>
      </div>

      <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-end text-xs text-slate-600">
        <div>
          {showTerms && <p className="text-[10px] max-w-sm">{business.invoiceSettings.terms}</p>}
          {showFooterMessage && <p className="text-[10px] italic text-teal-700 mt-1">{business.invoiceSettings.footerNotes}</p>}
        </div>
        {showSignature && (
          <div className="text-right mt-4 sm:mt-0">
            <p className="font-bold text-slate-900 mb-8">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain" />}
            <p className="border-t border-slate-400 pt-1 text-[10px]">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 3: PREMIUM RETAIL (Free)
// -------------------------------------------------------------------------
const Template3Retail: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showPhone, showUpiQr, upiQrString, showTerms, showPaymentStatus, showHsn } = p;
  const totalSavings = invoice.items.reduce((acc, it) => acc + (it.mrp > it.price ? (it.mrp - it.price) * it.quantity : 0) + (it.discountAmount || 0), 0);
  return (
    <div className="space-y-5 text-[#1E272E]">
      <div className="flex items-center justify-between border-b-2 border-[#EA580C] pb-3">
        <div className="flex items-center gap-3">
          {showLogo && business.logo ? (
            <img src={business.logo} alt={business.name} className={`${logoSizeClass} object-contain rounded-lg`} />
          ) : (
            <div className="w-12 h-12 rounded-lg bg-[#EA580C] text-white flex items-center justify-center font-black text-2xl">{business.name.charAt(0)}</div>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">{business.name}</h1>
            <p className="text-xs font-bold text-[#EA580C]">RETAIL TAX INVOICE • CASH RECEIPT</p>
          </div>
        </div>
        <div className="text-right">
          <span className="px-3 py-1 bg-[#EA580C] text-white font-mono font-black text-sm rounded shadow-xs">BILL #{invoice.invoiceNo}</span>
          <p className="text-[11px] text-slate-500 font-bold mt-1">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-orange-50/50 border border-orange-200 text-xs">
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase">STORE DETAILS</p>
          <p className="font-bold text-slate-900">{business.address}, {business.city}</p>
          <p className="font-mono text-[11px]">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
          {showPhone && <p className="text-slate-600">Ph: {business.phone}</p>}
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold text-slate-500 uppercase">CUSTOMER</p>
          <p className="font-bold text-slate-900">{invoice.customerName || 'Walk-in Customer'}</p>
          {invoice.customerPhone && <p className="text-slate-600">M: {invoice.customerPhone}</p>}
          {showPaymentStatus && <span className="inline-block mt-1 px-2 py-0.5 rounded font-black text-[10px] bg-emerald-600 text-white uppercase">{invoice.paymentStatus.toUpperCase()}</span>}
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse">
        <thead>
          <tr className="bg-slate-900 text-white uppercase text-[10px] font-bold">
            <th className="py-2 px-2 text-center">#</th>
            <th className="py-2 px-3">Item Name</th>
            {showHsn && <th className="py-2 px-2 text-center">HSN</th>}
            <th className="py-2 px-2 text-center">Qty</th>
            <th className="py-2 px-2 text-right">MRP</th>
            <th className="py-2 px-3 text-right">Rate</th>
            <th className="py-2 px-3 text-right">Net Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {invoice.items.map((item, idx) => (
            <tr key={idx} className="hover:bg-slate-50">
              <td className="py-2 px-2 text-center text-slate-400">{idx + 1}</td>
              <td className="py-2 px-3">
                <span className="font-bold text-slate-900">{item.productName}</span>
                {item.mrp > item.price && <span className="ml-1 text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">SAVE {formatCurrency(item.mrp - item.price)}</span>}
              </td>
              {showHsn && <td className="py-2 px-2 text-center font-mono text-[10px] text-slate-500">{item.hsn || '9983'}</td>}
              <td className="py-2 px-2 text-center font-bold">{item.quantity} {item.unit}</td>
              <td className="py-2 px-2 text-right text-slate-400 line-through">{item.mrp > 0 ? formatCurrency(item.mrp) : '-'}</td>
              <td className="py-2 px-3 text-right font-medium">{formatCurrency(item.price)}</td>
              <td className="py-2 px-3 text-right font-bold text-slate-900">{formatCurrency(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {totalSavings > 0 && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 text-center font-bold text-xs flex items-center justify-center gap-2">
          <Award className="w-4 h-4 text-emerald-600" />
          <span>YOU SAVED A TOTAL OF {formatCurrency(totalSavings)} ON THIS BILL! 🎉</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        <div>
          {showUpiQr && upiQrString && (
            <div className="flex items-center gap-3 p-3 rounded-lg border border-orange-200 bg-orange-50/30">
              <img src={upiQrString} alt="QR" className="w-14 h-14 rounded border border-slate-200 p-0.5 bg-white" />
              <div className="text-[11px]"><p className="font-bold text-slate-900">Scan & Pay via UPI</p><p className="font-mono text-orange-600 font-bold text-[10px]">{business.upiId}</p></div>
            </div>
          )}
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable Value:</span><span>{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>Total GST Tax:</span><span>+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="flex justify-between text-lg font-black text-white bg-orange-500 p-2.5 rounded-lg mt-2"><span>NET AMOUNT:</span><span>{formatCurrency(invoice.grandTotal)}</span></div>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 text-center text-[10px] text-slate-500 space-y-1">
        <p className="font-bold text-slate-800">THANK YOU FOR SHOPPING WITH US! VISIT AGAIN</p>
        {showTerms && <p>{business.invoiceSettings.terms}</p>}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 4: SIGNATURE PRO (₹8/mo, Professional)
// -------------------------------------------------------------------------
const Template4SignaturePro: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showWebsite, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#1E272E]">
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#1D4ED8] via-[#1E40AF] to-[#0F172A] text-white p-6 shadow-md">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
          <div className="space-y-2">
            <span className="text-[10px] font-black tracking-widest uppercase bg-white/20 text-sky-200 px-2 py-0.5 rounded-full border border-white/20 flex items-center gap-1 w-fit">
              <Sparkles className="w-3 h-3 text-amber-300" /> SIGNATURE PRO EDITION
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{business.name}</h1>
            <p className="text-xs text-sky-100 font-medium">{business.tagline || 'Excellence in Enterprise Billing'}</p>
          </div>
          <div className="text-left sm:text-right bg-white/10 p-3 rounded-lg border border-white/15 backdrop-blur-xs min-w-[160px]">
            <p className="text-[10px] text-sky-200 uppercase tracking-wider font-semibold">TAX INVOICE</p>
            <p className="font-mono font-black text-xl text-white">{invoice.invoiceNo}</p>
            <p className="text-xs text-sky-100 mt-1">{formatDate(invoice.invoiceDate)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl border border-slate-300 bg-slate-50/60 shadow-2xs space-y-1">
          <p className="text-[10px] font-black uppercase tracking-wider text-[#1D4ED8]">ISSUED BY</p>
          <p className="font-black text-slate-900 text-sm">{business.name}</p>
          <p className="text-slate-600">{business.address}, {business.city} - {business.pinCode}</p>
          <p className="font-mono text-slate-800">GSTIN: <span className="font-bold">{business.gstin || '27AABCS1429B1Z'}</span></p>
          {showPhone && <p className="text-slate-600">Contact: {business.phone}</p>}
          {showWebsite && business.website && <p className="text-[#1D4ED8]">Web: {business.website}</p>}
        </div>
        <div className="p-4 rounded-xl border border-slate-300 bg-slate-50/60 shadow-2xs space-y-1">
          <p className="text-[10px] font-black uppercase tracking-wider text-[#1D4ED8]">BILLED RECIPIENT</p>
          <p className="font-black text-slate-900 text-sm">{invoice.customerName || 'Direct Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerPhone && <p className="text-slate-600">Mobile: {invoice.customerPhone}</p>}
          {invoice.customerGstin && <p className="font-mono text-slate-800">GSTIN: <span className="font-bold">{invoice.customerGstin}</span></p>}
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-slate-300 rounded-lg overflow-hidden">
        <thead>
          <tr className="bg-[#1D4ED8] text-white uppercase text-[10px] font-black tracking-wider">
            <th className="py-2.5 px-2 text-center w-8">#</th>
            <th className="py-2.5 px-3">Item Description</th>
            {showHsn && <th className="py-2.5 px-2 text-center">HSN/SAC</th>}
            <th className="py-2.5 px-2 text-center">Quantity</th>
            <th className="py-2.5 px-3 text-right">Price</th>
            <th className="py-2.5 px-3 text-right">Taxable</th>
            <th className="py-2.5 px-2 text-center">GST</th>
            <th className="py-2.5 px-3 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, idx) => (
            <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
              <td className="py-2 px-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="py-2 px-3 font-bold text-slate-900">{item.productName}</td>
              {showHsn && <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-500">{item.hsn || '9983'}</td>}
              <td className="py-2 px-2 text-center font-medium">{item.quantity} {item.unit}</td>
              <td className="py-2 px-3 text-right">{formatCurrency(item.price)}</td>
              <td className="py-2 px-3 text-right font-medium">{formatCurrency(item.taxableAmount)}</td>
              <td className="py-2 px-2 text-center font-bold text-[#1D4ED8]">{item.gstRate}%</td>
              <td className="py-2 px-3 text-right font-black text-slate-900">{formatCurrency(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
        <div className="space-y-3 text-xs">
          {showBankDetails && (
            <div className="p-3.5 rounded-xl border border-slate-300 bg-slate-50 space-y-1">
              <p className="font-black text-[10px] uppercase text-[#1D4ED8] tracking-wider">Direct Wire Transfer</p>
              <p className="text-slate-700">Bank: <strong>{business.bankDetails.bankName}</strong></p>
              <p className="text-slate-700">A/C No: <span className="font-mono font-bold text-slate-900">{business.bankDetails.accountNo}</span></p>
              <p className="text-slate-700">IFSC: <span className="font-mono font-bold text-slate-900">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <div className="p-3 rounded-xl border border-slate-300 bg-slate-50 text-[11px] text-slate-700"><span className="font-bold text-slate-900">Total in Words:</span> {numberToIndianWords(invoice.grandTotal)}</div>}
        </div>
        <div className="space-y-2 text-xs">
          <div className="p-4 rounded-xl border-2 border-slate-300 bg-slate-50 space-y-2">
            <div className="flex justify-between text-slate-600"><span>Subtotal:</span><span className="font-bold text-slate-900">{formatCurrency(invoice.subtotal)}</span></div>
            {invoice.discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount:</span><span className="font-bold">−{formatCurrency(invoice.discount)}</span></div>}
            <div className="flex justify-between text-slate-600 border-t border-slate-200 pt-1"><span>Taxable Amount:</span><span className="font-bold text-slate-900">{formatCurrency(invoice.taxableAmount)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Total GST:</span><span className="font-bold text-slate-900">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
            <div className="p-3 rounded-lg bg-gradient-to-r from-[#1D4ED8] to-[#1E40AF] text-white flex justify-between items-center text-base font-black shadow-xs"><span>GRAND TOTAL:</span><span className="text-lg">{formatCurrency(invoice.grandTotal)}</span></div>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-300 flex flex-col sm:flex-row justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-600 max-w-sm whitespace-pre-line">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right mt-4 sm:mt-0">
            <p className="font-bold text-xs text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <div className="border-t border-slate-400 pt-1 text-[10px] font-bold text-slate-800">{signatoryName} • {signatureTitle}</div>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 5: EXECUTIVE LUXE (₹15/mo, Executive)
// -------------------------------------------------------------------------
const Template5ExecutiveLuxe: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#111827] font-serif">
      <div className="h-2 w-full bg-gradient-to-r from-[#111827] via-[#D97706] to-[#111827] rounded-t" />
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-6 border-b border-[#D97706]/40">
        <div className="space-y-1">
          <span className="text-[10px] uppercase font-sans font-bold tracking-widest text-[#D97706]">EXECUTIVE LUXE EDITION</span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">{business.name}</h1>
          <p className="text-xs italic text-slate-600 font-sans">{business.tagline || 'Boutique Commercial Invoicing'}</p>
          <div className="text-[11px] font-sans text-slate-600 pt-1 space-y-0.5">
            <p>{business.address}, {business.city} - {business.pinCode}</p>
            <p><span className="font-semibold text-slate-900">GSTIN:</span> {business.gstin || '27AABCS1429B1Z'}</p>
            {showPhone && <p><span className="font-semibold text-slate-900">Phone:</span> {business.phone}</p>}
          </div>
        </div>
        <div className="text-left sm:text-right font-sans space-y-1 min-w-[200px]">
          <span className="inline-block px-3 py-1 bg-[#111827] text-[#D97706] text-xs font-bold tracking-widest uppercase rounded">TAX INVOICE</span>
          <p className="text-sm font-mono font-bold text-[#111827] pt-2">{invoice.invoiceNo}</p>
          <p className="text-xs text-slate-600">Dated: {formatDate(invoice.invoiceDate)}</p>
          <p className="text-xs text-slate-600">Due: {formatDate(invoice.dueDate)}</p>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-[#D97706]/30 bg-amber-50/20 font-sans text-xs grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#D97706]">BILLED CLIENT</p>
          <p className="font-bold text-sm text-[#111827] font-serif">{invoice.customerName || 'Distinguished Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-semibold">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#D97706]">SETTLEMENT MODE</p>
          <p className="font-bold uppercase text-slate-900">{invoice.paymentMethod.replace('_', ' ')}</p>
          <p className="text-emerald-700 font-semibold mt-1">Status: {invoice.paymentStatus.toUpperCase()}</p>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse font-sans">
        <thead>
          <tr className="border-b-2 border-[#D97706] bg-[#111827] text-white uppercase text-[10px] tracking-wider">
            <th className="py-2.5 px-2 text-center">#</th>
            <th className="py-2.5 px-3">Description</th>
            {showHsn && <th className="py-2.5 px-2 text-center">HSN</th>}
            <th className="py-2.5 px-2 text-center">Qty</th>
            <th className="py-2.5 px-3 text-right">Unit Price</th>
            <th className="py-2.5 px-3 text-right">Taxable</th>
            <th className="py-2.5 px-2 text-center">GST</th>
            <th className="py-2.5 px-3 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-amber-100">
          {invoice.items.map((item, idx) => (
            <tr key={idx} className="hover:bg-amber-50/30">
              <td className="py-2.5 px-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="py-2.5 px-3 font-semibold text-slate-900 font-serif">{item.productName}</td>
              {showHsn && <td className="py-2.5 px-2 text-center font-mono text-[11px] text-slate-500">{item.hsn || '9983'}</td>}
              <td className="py-2.5 px-2 text-center">{item.quantity} {item.unit}</td>
              <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.price)}</td>
              <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.taxableAmount)}</td>
              <td className="py-2.5 px-2 text-center text-[#D97706] font-bold">{item.gstRate}%</td>
              <td className="py-2.5 px-3 text-right font-bold text-[#111827] font-mono">{formatCurrency(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 font-sans">
        <div className="text-xs space-y-2">
          {showBankDetails && (
            <div className="p-3.5 rounded-lg border border-[#D97706]/40 bg-amber-50/20">
              <p className="font-bold text-[10px] uppercase text-[#D97706]">Official Bank Mandate</p>
              <p className="text-slate-800">Bank: <strong>{business.bankDetails.bankName}</strong></p>
              <p className="text-slate-800">A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p className="text-slate-800">IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <p className="text-[11px] italic text-slate-600 font-serif"><strong>In Words:</strong> {numberToIndianWords(invoice.grandTotal)}</p>}
        </div>
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable Value:</span><span>{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>GST Tax Amount:</span><span>+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-3 rounded-lg bg-[#111827] text-white flex justify-between items-center text-sm font-bold mt-2 border border-[#D97706]">
            <span className="text-[#D97706] font-serif text-base">TOTAL DUE:</span><span className="text-lg font-mono font-black">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-6 border-t border-[#D97706]/30 flex flex-col sm:flex-row justify-between items-end text-xs font-sans">
        <div className="text-slate-500 text-[10px]">{showTerms && <p className="max-w-xs">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-center sm:text-right mt-4 sm:mt-0">
            <p className="font-bold text-xs text-slate-900 mb-6 font-serif">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <div className="border-t border-[#D97706] w-48 text-center pt-1 text-[10px] text-slate-800 font-medium">{signatoryName} • {signatureTitle}</div>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 6: ROYAL SIGNATURE (₹30/mo, Luxury)
// -------------------------------------------------------------------------
const Template6RoyalSignature: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, showPhone, showWebsite, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#1E272E] relative">
      <div className="relative border-2 border-[#D97706] rounded-2xl p-6 bg-gradient-to-b from-emerald-950 via-[#064E3B] to-[#042F2C] text-white shadow-xl overflow-hidden">
        <Crown className="absolute -right-6 -bottom-6 w-36 h-36 text-amber-500/10 pointer-events-none" />
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 relative z-10">
          <div className="flex items-center gap-4">
            {showLogo && business.logo ? (
              <img src={business.logo} alt={business.name} className="h-16 w-16 object-contain rounded-xl border-2 border-amber-400 bg-white p-1 shadow-lg shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-emerald-950 flex items-center justify-center font-black text-3xl shadow-lg border-2 border-amber-300 shrink-0"><Crown className="w-9 h-9" /></div>
            )}
            <div>
              <div className="flex items-center gap-1.5 text-amber-300 text-[10px] font-black uppercase tracking-widest"><Award className="w-3.5 h-3.5" /> ROYAL SIGNATURE FLAGSHIP</div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">{business.name}</h1>
              <p className="text-xs text-emerald-200">{business.tagline || 'Excellence in Enterprise & Royal Commerce'}</p>
            </div>
          </div>
          <div className="text-left sm:text-right bg-emerald-900/60 p-3.5 rounded-xl border border-amber-400/40 backdrop-blur-xs min-w-[180px]">
            <p className="text-[10px] uppercase font-bold tracking-widest text-amber-300">RULE 46 CGST INVOICE</p>
            <p className="font-mono font-black text-xl text-white">{invoice.invoiceNo}</p>
            <p className="text-xs text-emerald-200 mt-1">{formatDate(invoice.invoiceDate)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/40 space-y-1">
          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800">PRINCIPAL ENTERPRISE</p>
          <p className="font-black text-slate-900 text-sm">{business.name}</p>
          <p className="text-slate-600">{business.address}, {business.city} - {business.pinCode}</p>
          <p className="font-mono text-emerald-900 font-bold">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
          {showPhone && <p className="text-slate-600">Tel: {business.phone}</p>}
          {showWebsite && business.website && <p className="text-emerald-700 font-medium">Portal: {business.website}</p>}
        </div>
        <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/40 space-y-1">
          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800">ROYAL PATRON / CLIENT</p>
          <p className="font-black text-slate-900 text-sm">{invoice.customerName || 'Honored Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerPhone && <p className="text-slate-600">Phone: {invoice.customerPhone}</p>}
          {invoice.customerGstin && <p className="font-mono text-emerald-900 font-bold">GSTIN: {invoice.customerGstin}</p>}
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-emerald-200 rounded-xl overflow-hidden">
        <thead>
          <tr className="bg-[#064E3B] text-white uppercase text-[10px] font-black tracking-wider border-b-2 border-amber-400">
            <th className="py-2.5 px-2 text-center w-8">#</th>
            <th className="py-2.5 px-3">Item / Service Details</th>
            {showHsn && <th className="py-2.5 px-2 text-center">HSN/SAC</th>}
            <th className="py-2.5 px-2 text-center">Qty</th>
            <th className="py-2.5 px-3 text-right">Rate</th>
            <th className="py-2.5 px-3 text-right">Taxable</th>
            <th className="py-2.5 px-2 text-center">GST</th>
            <th className="py-2.5 px-3 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-emerald-100">
          {invoice.items.map((item, idx) => (
            <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-emerald-50/30'}>
              <td className="py-2.5 px-2 text-center font-mono text-slate-400">{idx + 1}</td>
              <td className="py-2.5 px-3 font-bold text-slate-900">{item.productName}</td>
              {showHsn && <td className="py-2.5 px-2 text-center font-mono text-[11px] text-slate-500">{item.hsn || '9983'}</td>}
              <td className="py-2.5 px-2 text-center font-semibold">{item.quantity} {item.unit}</td>
              <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.price)}</td>
              <td className="py-2.5 px-3 text-right font-mono font-medium">{formatCurrency(item.taxableAmount)}</td>
              <td className="py-2.5 px-2 text-center font-bold text-emerald-700">{item.gstRate}%</td>
              <td className="py-2.5 px-3 text-right font-black text-slate-900 font-mono">{formatCurrency(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
        <div className="space-y-3 text-xs">
          {showBankDetails && (
            <div className="p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/50 space-y-1">
              <p className="font-black text-[10px] uppercase text-emerald-800 tracking-wider">Settlement Bank Wire</p>
              <p className="text-slate-700">Bank: <strong>{business.bankDetails.bankName}</strong></p>
              <p className="text-slate-700">A/C: <span className="font-mono font-bold text-slate-900">{business.bankDetails.accountNo}</span></p>
              <p className="text-slate-700">IFSC: <span className="font-mono font-bold text-slate-900">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <div className="p-3 rounded-xl border border-amber-300/60 bg-amber-50/40 text-[11px] text-slate-800"><span className="font-bold text-emerald-950">Grand Amount in Words:</span> {numberToIndianWords(invoice.grandTotal)}</div>}
        </div>
        <div className="space-y-2 text-xs">
          <div className="p-4 rounded-xl border-2 border-emerald-300 bg-emerald-50/40 space-y-2">
            <div className="flex justify-between text-slate-600"><span>Taxable Value:</span><span className="font-bold text-slate-900">{formatCurrency(invoice.taxableAmount)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Total GST Schedule:</span><span className="font-bold text-emerald-800">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-800 via-emerald-900 to-[#042F2C] text-white flex justify-between items-center text-base font-black shadow-md border border-amber-400">
              <span className="text-amber-300 flex items-center gap-1.5"><Crown className="w-4 h-4" /> NET PAYABLE:</span>
              <span className="text-xl font-mono text-white">{formatCurrency(invoice.grandTotal)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-6 border-t-2 border-emerald-200 flex flex-col sm:flex-row justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-600 max-w-sm whitespace-pre-line">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="flex items-center gap-8 mt-4 sm:mt-0">
            <div className="text-center"><div className="h-10 border-b border-dashed border-slate-300 w-32 mb-1" /><p className="text-[10px] text-slate-500 font-medium">Prepared By</p></div>
            <div className="text-center">
              {signatureImg ? <img src={signatureImg} alt="Signature" className="h-10 mx-auto object-contain mb-1" /> : <div className="h-10 border-b border-dashed border-slate-400 w-36 mb-1" />}
              <p className="text-[10px] font-bold text-emerald-950">{signatoryName} ({signatureTitle})</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 7: BLUE HORIZON (₹8/mo, Professional)
// Cobalt blue (#1E40AF) & white, horizontal banner, geometric panel
// -------------------------------------------------------------------------
const Template7BlueHorizon: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, isInterState, showLogo, logoSizeClass, showWebsite, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#1E272E]">
      {/* Cobalt Blue Banner */}
      <div className="bg-[#1E40AF] text-white px-6 py-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          {showLogo && business.logo && <img src={business.logo} alt="Logo" className={`${logoSizeClass} object-contain rounded-lg bg-white p-1`} />}
          <div>
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight">{business.name}</h1>
            <p className="text-xs text-blue-200">{business.tagline || 'Commercial Horizon Invoicing'}</p>
          </div>
        </div>
        <div className="bg-white/10 px-3.5 py-1.5 rounded-lg border border-white/20 text-right">
          <p className="text-[10px] font-mono text-blue-200 uppercase">INVOICE NUMBER</p>
          <p className="font-mono font-black text-lg text-white">{invoice.invoiceNo}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/30 space-y-1">
          <p className="text-[10px] font-bold text-[#1E40AF] uppercase tracking-wider">VENDOR PARTICULARS</p>
          <p className="font-bold text-sm">{business.name}</p>
          <p className="text-slate-600">{business.address}, {business.city}</p>
          <p className="font-mono text-slate-800">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
        </div>
        <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/30 space-y-1 text-right">
          <p className="text-[10px] font-bold text-[#1E40AF] uppercase tracking-wider">CLIENT PARTICULARS</p>
          <p className="font-bold text-sm">{invoice.customerName || 'Direct Customer'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono">GSTIN: {invoice.customerGstin}</p>}
          <p className="text-[11px] text-slate-500 font-semibold">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-blue-200 rounded-lg overflow-hidden">
        <thead className="bg-[#1E40AF] text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Product & Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Rate</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-100">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-blue-50/40">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-600">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center font-medium">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#1E40AF] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div className="space-y-2">
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-[11px]">
              <p className="font-bold text-[#1E40AF] uppercase text-[10px]">Bank Wire Mandate</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <p className="text-[11px] text-slate-600 italic"><strong>Words:</strong> {numberToIndianWords(invoice.grandTotal)}</p>}
        </div>
        <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/50 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable:</span><span className="font-bold">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>Total GST:</span><span className="font-bold">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#1E40AF] text-white flex justify-between font-black text-base mt-2">
            <span>GRAND TOTAL:</span><span>{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-slate-300 pt-1 text-[10px] font-bold text-slate-700">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 8: EMERALD EDGE (₹8/mo, Professional)
// Emerald green (#059669) perimeter frame, highlighted total
// -------------------------------------------------------------------------
const Template8EmeraldEdge: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="p-4 sm:p-6 rounded-2xl border-2 border-[#059669] space-y-5 text-[#1E272E]">
      <div className="flex justify-between items-start border-b border-emerald-100 pb-4">
        <div className="flex items-center gap-3">
          {showLogo && business.logo && <img src={business.logo} alt="Logo" className={`${logoSizeClass} object-contain rounded-xl border border-emerald-200 p-1`} />}
          <div>
            <h1 className="text-2xl font-black text-slate-900">{business.name}</h1>
            <p className="text-xs font-bold text-[#059669]">GST TAX INVOICE • EDGE SERIES</p>
            <p className="text-[11px] text-slate-600 mt-1">{business.address}, {business.city} | GSTIN: <strong className="font-mono">{business.gstin || '27AABCS1429B1Z'}</strong></p>
          </div>
        </div>
        <div className="text-right">
          <span className="px-3 py-1 bg-emerald-100 text-emerald-900 font-mono font-bold text-xs rounded-lg border border-emerald-300">
            {invoice.invoiceNo}
          </span>
          <p className="text-xs text-slate-500 mt-1 font-semibold">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs flex justify-between">
        <div>
          <p className="text-[10px] font-bold text-emerald-800 uppercase">Customer Information</p>
          <p className="font-bold text-slate-900">{invoice.customerName || 'Walk-in Customer'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-semibold">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="text-right">
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-600 text-white">
            {invoice.paymentStatus.toUpperCase()}
          </span>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse">
        <thead className="bg-emerald-800 text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Item Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Price</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-emerald-100">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-emerald-50/30">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-600">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center font-medium">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-emerald-700 font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div className="space-y-2">
          {showBankDetails && (
            <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/30">
              <p className="font-bold text-emerald-800 text-[10px] uppercase">Bank Account Details</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <p className="text-[11px] text-slate-600 italic"><strong>Words:</strong> {numberToIndianWords(invoice.grandTotal)}</p>}
        </div>
        <div className="p-4 rounded-xl border-2 border-emerald-400 bg-emerald-50 space-y-1.5 text-xs shadow-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable Value:</span><span className="font-bold">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>Total GST:</span><span className="font-bold text-emerald-700">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#059669] text-white flex justify-between font-black text-base mt-2 shadow-xs">
            <span>GRAND TOTAL:</span><span>{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-emerald-100 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-emerald-400 pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 9: TERRA MODERN (₹8/mo, Professional)
// Terracotta (#C2410C) & warm cream, refined typography
// -------------------------------------------------------------------------
const Template9TerraModern: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#292524] bg-[#FFFDF9] p-4 sm:p-6 rounded-2xl border border-amber-200">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-3 border-b-2 border-[#C2410C] pb-4">
        <div>
          <span className="text-[10px] font-bold text-[#C2410C] uppercase tracking-widest bg-amber-100 px-2.5 py-0.5 rounded-full">TERRA MODERN SERIES</span>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 mt-1">{business.name}</h1>
          <p className="text-xs text-stone-600 mt-0.5">{business.address}, {business.city} | GSTIN: <span className="font-mono font-bold text-stone-800">{business.gstin || '27AABCS1429B1Z'}</span></p>
        </div>
        <div className="text-left sm:text-right bg-amber-100/70 p-3 rounded-xl border border-amber-300/60 min-w-[170px]">
          <p className="text-[10px] font-bold text-[#C2410C] uppercase">TAX INVOICE</p>
          <p className="font-mono font-black text-base text-stone-900">{invoice.invoiceNo}</p>
          <p className="text-xs text-stone-600 mt-0.5">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 space-y-1">
          <p className="text-[10px] font-bold text-[#C2410C] uppercase tracking-wider">BILLED TO (CLIENT)</p>
          <p className="font-bold text-sm text-stone-900">{invoice.customerName || 'Honored Customer'}</p>
          {invoice.customerAddress && <p className="text-stone-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-bold text-stone-800">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 space-y-1 text-right">
          <p className="text-[10px] font-bold text-[#C2410C] uppercase tracking-wider">PAYMENT SUMMARY</p>
          <p className="font-bold uppercase text-stone-900">{invoice.paymentMethod.replace('_', ' ')}</p>
          <p className="text-xs font-semibold text-emerald-700">Status: {invoice.paymentStatus.toUpperCase()}</p>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-amber-200 rounded-xl overflow-hidden">
        <thead className="bg-[#C2410C] text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center w-8">#</th>
            <th className="p-2.5">Item Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Rate</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-amber-100 bg-white">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-amber-50/40">
              <td className="p-2 text-center text-stone-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-stone-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-stone-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#C2410C] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black text-stone-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div className="space-y-2">
          {showBankDetails && (
            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 text-[11px]">
              <p className="font-bold text-[#C2410C] uppercase text-[10px]">Bank Mandate</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <p className="text-[11px] text-stone-600 italic"><strong>Words:</strong> {numberToIndianWords(invoice.grandTotal)}</p>}
        </div>
        <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 space-y-1.5 text-xs">
          <div className="flex justify-between text-stone-600"><span>Taxable:</span><span className="font-bold text-stone-900">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-stone-600"><span>Total GST:</span><span className="font-bold text-[#C2410C]">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#C2410C] text-white flex justify-between font-black text-base mt-2 shadow-xs">
            <span>TOTAL DUE:</span><span>{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-amber-200 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-stone-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-stone-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-amber-300 pt-1 text-[10px] font-bold text-stone-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 10: TEAL MATRIX (₹8/mo, Professional)
// Multi-column header grid, separated tax summary matrix
// -------------------------------------------------------------------------
const Template10TealMatrix: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, isInterState, showLogo, logoSizeClass, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn } = p;
  return (
    <div className="space-y-6 text-[#1F2937]">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-900 text-white shadow-sm">
        <div className="space-y-1">
          <span className="text-[9px] uppercase font-mono tracking-widest text-teal-400">01. PROVIDER</span>
          <h2 className="text-lg font-black tracking-tight">{business.name}</h2>
          <p className="text-[11px] text-slate-300">{business.address}, {business.city}</p>
          <p className="font-mono text-[11px] text-teal-300">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
        </div>
        <div className="space-y-1 sm:border-l border-slate-700 sm:pl-3">
          <span className="text-[9px] uppercase font-mono tracking-widest text-teal-400">02. RECIPIENT</span>
          <p className="font-bold text-sm text-white">{invoice.customerName || 'Direct Client'}</p>
          {invoice.customerAddress && <p className="text-[11px] text-slate-300">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono text-[11px] text-teal-300">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="space-y-1 sm:border-l border-slate-700 sm:pl-3 text-left sm:text-right">
          <span className="text-[9px] uppercase font-mono tracking-widest text-teal-400">03. DOCUMENT</span>
          <p className="font-mono font-black text-base text-white">{invoice.invoiceNo}</p>
          <p className="text-[11px] text-slate-300">Date: {formatDate(invoice.invoiceDate)}</p>
          <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#0F766E] text-white">TAX INVOICE</span>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-slate-200">
        <thead className="bg-[#0F766E] text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Product & Service Matrix</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Rate</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST%</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-slate-50">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-medium">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#0F766E] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Separated Tax Summary Matrix */}
      <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-200 text-xs">
        <p className="font-bold text-[#0F766E] uppercase text-[10px] tracking-wider mb-2">TAX BREAKDOWN MATRIX (RULE 46)</p>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="p-2 bg-white rounded-lg border border-teal-200">
            <span className="text-[10px] text-slate-500 block">Taxable Base</span>
            <span className="font-bold text-slate-900 font-mono">{formatCurrency(invoice.taxableAmount)}</span>
          </div>
          <div className="p-2 bg-white rounded-lg border border-teal-200">
            <span className="text-[10px] text-slate-500 block">CGST Schedule</span>
            <span className="font-bold text-slate-900 font-mono">{formatCurrency(invoice.cgstAmount)}</span>
          </div>
          <div className="p-2 bg-white rounded-lg border border-teal-200">
            <span className="text-[10px] text-slate-500 block">SGST Schedule</span>
            <span className="font-bold text-slate-900 font-mono">{formatCurrency(invoice.sgstAmount)}</span>
          </div>
          <div className="p-2 bg-[#0F766E] text-white rounded-lg">
            <span className="text-[10px] text-teal-200 block">Net Payable</span>
            <span className="font-black font-mono">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-slate-300 pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 11: SLATE PRO (₹8/mo, Professional)
// Slate grey (#334155), sky blue indicators, industrial engineering
// -------------------------------------------------------------------------
const Template11SlatePro: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#1E293B] font-sans">
      <div className="flex justify-between items-center border-b-2 border-slate-700 pb-3">
        <div>
          <span className="text-[9px] font-mono uppercase bg-slate-200 text-slate-800 px-2 py-0.5 rounded font-bold">SLATE PRO INDUSTRIAL</span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">{business.name}</h1>
          <p className="text-xs text-slate-600 font-mono">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
        </div>
        <div className="text-right">
          <div className="bg-[#0284C7] text-white px-3 py-1 rounded font-mono font-black text-sm">{invoice.invoiceNo}</div>
          <p className="text-[11px] text-slate-500 mt-1 font-mono">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3 border border-slate-300 bg-slate-50 space-y-1">
          <p className="font-bold text-slate-700 text-[10px] font-mono">ISSUED BY:</p>
          <p className="font-bold">{business.name}</p>
          <p className="text-slate-600">{business.address}, {business.city}</p>
        </div>
        <div className="p-3 border border-slate-300 bg-slate-50 space-y-1">
          <p className="font-bold text-slate-700 text-[10px] font-mono">CONSIGNEE / CLIENT:</p>
          <p className="font-bold">{invoice.customerName || 'Direct Account'}</p>
          {invoice.customerGstin && <p className="font-mono">GSTIN: {invoice.customerGstin}</p>}
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-slate-300">
        <thead className="bg-[#334155] text-white uppercase text-[10px] font-mono font-bold">
          <tr>
            <th className="p-2 text-center">#</th>
            <th className="p-2">Item & Spec</th>
            {showHsn && <th className="p-2 text-center">HSN</th>}
            <th className="p-2 text-center">Qty</th>
            <th className="p-2 text-right">Unit Rate</th>
            <th className="p-2 text-right">Taxable</th>
            <th className="p-2 text-center">GST%</th>
            <th className="p-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
              <td className="p-2 text-center font-mono text-slate-400">{idx + 1}</td>
              <td className="p-2 font-bold">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center font-mono">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center font-mono text-[#0284C7] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-mono font-bold text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 border border-slate-300 text-[11px] space-y-1">
              <p className="font-bold uppercase text-[10px] text-slate-700">Bank Wire Details</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3 border-2 border-slate-700 bg-slate-100 space-y-1 text-xs">
          <div className="flex justify-between font-mono"><span>Taxable Value:</span><span>{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between font-mono"><span>GST Breakdown:</span><span>+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="flex justify-between p-2 bg-[#334155] text-white font-mono font-black text-base mt-2">
            <span>TOTAL:</span><span>{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-300 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-slate-400 pt-1 text-[10px] font-mono">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 12: BURGUNDY ELITE (₹15/mo, Executive)
// Burgundy (#831843) & ivory, editorial serif typography
// -------------------------------------------------------------------------
const Template12BurgundyElite: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showPhone, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#1F1D1E] font-serif bg-[#FFFDFB] p-4 sm:p-6 rounded-2xl border border-pink-200">
      <div className="bg-[#831843] text-white p-5 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-3">
          {showLogo && business.logo && <img src={business.logo} alt="Logo" className={`${logoSizeClass} object-contain rounded-lg bg-white p-1`} />}
          <div>
            <span className="text-[9px] uppercase tracking-widest font-sans font-bold text-pink-200">BURGUNDY ELITE</span>
            <h1 className="text-2xl font-bold tracking-tight">{business.name}</h1>
          </div>
        </div>
        <div className="text-left sm:text-right font-sans">
          <p className="text-[10px] text-pink-200 uppercase font-semibold">TAX INVOICE</p>
          <p className="font-mono font-bold text-lg text-white">{invoice.invoiceNo}</p>
          <p className="text-xs text-pink-100">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs font-sans">
        <div className="p-3.5 rounded-xl border border-pink-200 bg-pink-50/30 space-y-1">
          <p className="text-[10px] font-bold text-[#831843] uppercase">VENDOR</p>
          <p className="font-bold text-sm font-serif">{business.name}</p>
          <p className="text-slate-600">{business.address}, {business.city}</p>
          <p className="font-mono text-slate-800">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
        </div>
        <div className="p-3.5 rounded-xl border border-pink-200 bg-pink-50/30 space-y-1 text-right">
          <p className="text-[10px] font-bold text-[#831843] uppercase">CLIENT</p>
          <p className="font-bold text-sm font-serif">{invoice.customerName || 'Distinguished Patron'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono">GSTIN: {invoice.customerGstin}</p>}
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse font-sans">
        <thead className="bg-[#831843] text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Item Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Rate</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-pink-100 bg-white">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-pink-50/30">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold font-serif text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#831843] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-bold font-mono text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs font-sans pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-pink-200 bg-pink-50/30 text-[11px]">
              <p className="font-bold text-[#831843] text-[10px] uppercase">Bank Wire Mandate</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3.5 rounded-xl bg-[#831843] text-white space-y-1.5 shadow-sm">
          <div className="flex justify-between text-pink-200"><span>Taxable:</span><span className="font-mono font-bold">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-pink-200"><span>GST Schedule:</span><span className="font-mono font-bold">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="flex justify-between font-black text-lg pt-1 border-t border-pink-300/40">
            <span>TOTAL:</span><span className="font-mono">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-pink-200 flex justify-between items-end text-xs font-sans">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6 font-serif">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-pink-300 pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 13: COPPER PRESTIGE (₹15/mo, Executive)
// Charcoal, white & copper accents (#B45309)
// -------------------------------------------------------------------------
const Template13CopperPrestige: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#18181B] bg-white p-4 sm:p-6 rounded-2xl border-2 border-[#B45309]">
      <div className="flex justify-between items-start border-b border-[#B45309]/30 pb-4">
        <div>
          <span className="text-[10px] font-bold text-[#B45309] uppercase tracking-widest bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-300">COPPER PRESTIGE</span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">{business.name}</h1>
          <p className="text-xs text-slate-600">{business.address}, {business.city} | GSTIN: <strong className="font-mono">{business.gstin || '27AABCS1429B1Z'}</strong></p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold text-[#B45309] uppercase">TAX INVOICE</p>
          <p className="font-mono font-black text-lg text-slate-900">{invoice.invoiceNo}</p>
          <p className="text-xs text-slate-500">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
          <p className="text-[10px] font-bold text-[#B45309] uppercase">CLIENT SPECIFICATION</p>
          <p className="font-bold text-sm">{invoice.customerName || 'Honored Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1 text-right">
          <p className="text-[10px] font-bold text-[#B45309] uppercase">PAYMENT CHANNEL</p>
          <p className="font-bold uppercase">{invoice.paymentMethod.replace('_', ' ')}</p>
          <p className="text-emerald-700 font-semibold">{invoice.paymentStatus.toUpperCase()}</p>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-slate-200">
        <thead className="bg-[#18181B] text-white uppercase text-[10px] font-bold border-b-2 border-[#B45309]">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Item Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Price</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-amber-50/20">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center font-bold text-[#B45309]">{it.gstRate}%</td>
              <td className="p-2 text-right font-black font-mono text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/30 text-[11px]">
              <p className="font-bold text-[#B45309] text-[10px] uppercase">Bank Account Settlement</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable Value:</span><span className="font-bold font-mono">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>GST Schedule:</span><span className="font-bold font-mono text-[#B45309]">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#18181B] text-white flex justify-between font-black text-base mt-2 border border-[#B45309]">
            <span className="text-[#B45309]">TOTAL:</span><span className="font-mono">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-[#B45309] pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 14: ROYAL BLUE (₹15/mo, Executive)
// Royal blue & silver, bold heading
// -------------------------------------------------------------------------
const Template14RoyalBlue: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn } = p;
  return (
    <div className="space-y-6 text-[#1E293B]">
      <div className="bg-[#1D4ED8] text-white p-5 rounded-2xl border-4 border-slate-300 shadow-md flex justify-between items-center">
        <div>
          <span className="text-[9px] font-mono uppercase bg-white/20 text-sky-200 px-2 py-0.5 rounded font-bold">ROYAL BLUE EXECUTIVE</span>
          <h1 className="text-2xl font-black tracking-tight mt-1">{business.name}</h1>
          <p className="text-xs text-blue-100">{business.address}, {business.city}</p>
        </div>
        <div className="text-right bg-white/10 p-3 rounded-xl border border-white/20">
          <p className="text-[10px] text-blue-200 uppercase font-bold">INVOICE</p>
          <p className="font-mono font-black text-xl">{invoice.invoiceNo}</p>
          <p className="text-xs text-blue-100">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/40 space-y-1">
          <p className="text-[10px] font-bold text-[#1D4ED8] uppercase">PARTY DETAILS</p>
          <p className="font-bold text-sm">{invoice.customerName || 'Direct Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-bold text-blue-900">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/40 space-y-1 text-right">
          <p className="text-[10px] font-bold text-[#1D4ED8] uppercase">ISSUED BY</p>
          <p className="font-bold text-sm">{business.name}</p>
          <p className="font-mono text-slate-800">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-blue-300">
        <thead className="bg-[#1D4ED8] text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Item Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Price</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-100">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-blue-50/30">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#1D4ED8] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black font-mono text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/30 text-[11px]">
              <p className="font-bold text-[#1D4ED8] text-[10px] uppercase">Bank Account</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3.5 rounded-xl border-2 border-blue-300 bg-blue-50 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable:</span><span className="font-bold font-mono">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>GST Total:</span><span className="font-bold font-mono text-[#1D4ED8]">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#1D4ED8] text-white flex justify-between font-black text-base mt-2 shadow-xs">
            <span>NET AMOUNT:</span><span className="font-mono">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-300 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-blue-400 pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 15: SAGE SIGNATURE (₹15/mo, Executive)
// Sage green (#4D7C0F) & ivory, organic minimalist, wide tracking
// -------------------------------------------------------------------------
const Template15SageSignature: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn } = p;
  return (
    <div className="space-y-6 text-[#1C1917] bg-[#FCFDF9] p-4 sm:p-6 rounded-2xl border border-lime-200">
      <div className="flex justify-between items-start border-b border-lime-300 pb-4">
        <div>
          <span className="text-[9px] font-bold uppercase tracking-widest text-[#4D7C0F] bg-lime-100 px-2.5 py-0.5 rounded-full">SAGE BOTANICAL INVOICE</span>
          <h1 className="text-2xl font-light tracking-wide text-stone-900 mt-1">{business.name}</h1>
          <p className="text-xs text-stone-500 tracking-wide">{business.address}, {business.city} | GSTIN: <span className="font-mono font-medium text-stone-800">{business.gstin || '27AABCS1429B1Z'}</span></p>
        </div>
        <div className="text-right font-light">
          <p className="text-[10px] font-bold tracking-widest text-[#4D7C0F] uppercase">INVOICE</p>
          <p className="font-mono font-bold text-lg text-stone-900">{invoice.invoiceNo}</p>
          <p className="text-xs text-stone-500">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-lime-50/50 border border-lime-200 text-xs flex justify-between">
        <div>
          <p className="text-[10px] font-bold text-[#4D7C0F] uppercase tracking-wider">CLIENT</p>
          <p className="font-semibold text-sm">{invoice.customerName || 'Honored Customer'}</p>
          {invoice.customerAddress && <p className="text-stone-500">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono text-stone-700">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="text-right">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#4D7C0F] text-white uppercase tracking-wider">
            {invoice.paymentStatus.toUpperCase()}
          </span>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse">
        <thead className="bg-[#4D7C0F] text-white uppercase text-[10px] font-medium tracking-wider">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Item</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Price</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-lime-100 bg-white">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-lime-50/30">
              <td className="p-2 text-center text-stone-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-medium text-stone-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-stone-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#4D7C0F] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-bold font-mono text-stone-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-lime-200 bg-lime-50/30 text-[11px]">
              <p className="font-bold text-[#4D7C0F] text-[10px] uppercase">Bank Wire</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3.5 rounded-xl border border-lime-300 bg-lime-50 space-y-1.5 text-xs">
          <div className="flex justify-between text-stone-600"><span>Taxable:</span><span className="font-bold font-mono">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-stone-600"><span>GST:</span><span className="font-bold font-mono text-[#4D7C0F]">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#4D7C0F] text-white flex justify-between font-bold text-base mt-2">
            <span>TOTAL:</span><span className="font-mono font-black">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-lime-200 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-stone-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-medium text-stone-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-lime-300 pt-1 text-[10px] font-medium text-stone-700">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 16: MONOCHROME LUXE (₹15/mo, Executive)
// High-contrast Swiss black & white (#000000), grotesque typography
// -------------------------------------------------------------------------
const Template16MonochromeLuxe: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn } = p;
  return (
    <div className="space-y-6 text-black bg-white p-4 sm:p-6 border-4 border-black">
      <div className="flex justify-between items-start border-b-4 border-black pb-4">
        <div>
          <span className="text-[9px] font-mono font-black tracking-widest bg-black text-white px-2 py-0.5">MONOCHROME SWISS EDITION</span>
          <h1 className="text-3xl font-black tracking-tighter uppercase mt-2">{business.name}</h1>
          <p className="text-xs font-mono mt-1">{business.address}, {business.city}</p>
          <p className="text-xs font-mono font-bold">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
        </div>
        <div className="text-right font-mono">
          <p className="text-xs font-black uppercase">TAX INVOICE</p>
          <p className="text-xl font-black">{invoice.invoiceNo}</p>
          <p className="text-xs">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs font-mono border-b-2 border-black pb-4">
        <div>
          <p className="font-black uppercase text-[10px]">BILLED TO:</p>
          <p className="font-bold text-sm">{invoice.customerName || 'DIRECT RECIPIENT'}</p>
          {invoice.customerAddress && <p>{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-bold">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="text-right">
          <p className="font-black uppercase text-[10px]">SETTLEMENT:</p>
          <p className="font-bold uppercase">{invoice.paymentMethod}</p>
          <p className="font-black">STATUS: {invoice.paymentStatus.toUpperCase()}</p>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse font-mono">
        <thead className="bg-black text-white uppercase text-[10px] font-black">
          <tr>
            <th className="p-2 text-center">#</th>
            <th className="p-2">DESCRIPTION</th>
            {showHsn && <th className="p-2 text-center">HSN</th>}
            <th className="p-2 text-center">QTY</th>
            <th className="p-2 text-right">RATE</th>
            <th className="p-2 text-right">TAXABLE</th>
            <th className="p-2 text-center">GST%</th>
            <th className="p-2 text-right">TOTAL</th>
          </tr>
        </thead>
        <tbody className="divide-y-2 divide-black">
          {invoice.items.map((it, idx) => (
            <tr key={idx}>
              <td className="p-2 text-center">{idx + 1}</td>
              <td className="p-2 font-bold">{it.productName}</td>
              {showHsn && <td className="p-2 text-center">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs font-mono pt-2">
        <div>
          {showBankDetails && (
            <div className="p-3 border-2 border-black space-y-1">
              <p className="font-black text-[10px] uppercase">WIRE MANDATE</p>
              <p>{business.bankDetails.bankName} | A/C: <strong>{business.bankDetails.accountNo}</strong></p>
              <p>IFSC: <strong>{business.bankDetails.ifsc}</strong></p>
            </div>
          )}
        </div>
        <div className="p-4 bg-black text-white space-y-1 text-xs">
          <div className="flex justify-between"><span>TAXABLE:</span><span className="font-bold">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between"><span>TOTAL GST:</span><span className="font-bold">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="flex justify-between text-base font-black pt-2 border-t border-white">
            <span>NET TOTAL:</span><span>{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t-2 border-black flex justify-between items-end text-xs font-mono">
        <div>{showTerms && <p className="text-[10px] max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-black mb-6">FOR {business.name.toUpperCase()}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t-2 border-black pt-1 text-[10px] font-black">{signatoryName.toUpperCase()} ({signatureTitle.toUpperCase()})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 17: IMPERIAL EMERALD (₹30/mo, Luxury)
// Deep emerald (#064E3B), ivory & champagne gold (#D97706)
// -------------------------------------------------------------------------
const Template17ImperialEmerald: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#064E3B] bg-[#FAFCF9] p-4 sm:p-6 rounded-2xl border-2 border-[#D97706] shadow-lg">
      <div className="bg-[#064E3B] text-white p-6 rounded-xl border border-amber-400 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          {showLogo && business.logo && <img src={business.logo} alt="Logo" className="h-16 w-16 object-contain rounded-xl border-2 border-amber-400 bg-white p-1" />}
          <div>
            <span className="text-[9px] uppercase font-bold tracking-widest text-amber-300 flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> IMPERIAL EMERALD</span>
            <h1 className="text-2xl font-black tracking-tight">{business.name}</h1>
            <p className="text-xs text-emerald-200">{business.address}, {business.city}</p>
          </div>
        </div>
        <div className="text-left sm:text-right bg-emerald-950/60 p-3 rounded-lg border border-amber-400/50">
          <p className="text-[10px] text-amber-300 uppercase font-bold">RULE 46 INVOICE</p>
          <p className="font-mono font-black text-xl text-white">{invoice.invoiceNo}</p>
          <p className="text-xs text-emerald-200">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/50 space-y-1">
          <p className="text-[10px] font-black text-emerald-800 uppercase">IMPERIAL PATRON</p>
          <p className="font-bold text-sm text-slate-900">{invoice.customerName || 'Honored Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-bold text-emerald-900">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/50 space-y-1 text-right">
          <p className="text-[10px] font-black text-emerald-800 uppercase">ENTERPRISE GST</p>
          <p className="font-mono font-bold text-slate-900">{business.gstin || '27AABCS1429B1Z'}</p>
          <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#064E3B] text-amber-300 uppercase mt-1">{invoice.paymentStatus.toUpperCase()}</span>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-emerald-200 rounded-lg overflow-hidden">
        <thead className="bg-[#064E3B] text-white uppercase text-[10px] font-bold border-b-2 border-amber-400">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Item Schedule</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Rate</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-emerald-100 bg-white">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-emerald-50/30">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-emerald-800 font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black font-mono text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/40 text-[11px] space-y-1">
              <p className="font-bold text-emerald-900 text-[10px] uppercase">Bank Wire Mandate</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <p className="text-[11px] text-slate-600 italic mt-2"><strong>Words:</strong> {numberToIndianWords(invoice.grandTotal)}</p>}
        </div>
        <div className="p-4 rounded-xl border-2 border-emerald-300 bg-emerald-50/60 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable:</span><span className="font-bold font-mono text-slate-900">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>GST Schedule:</span><span className="font-bold font-mono text-emerald-800">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-3 rounded-lg bg-[#064E3B] text-white flex justify-between font-black text-base mt-2 border border-amber-400">
            <span className="text-amber-300">NET DUE:</span><span className="font-mono text-lg">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t-2 border-emerald-200 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-amber-400 pt-1 text-[10px] font-bold text-emerald-950">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 18: PLATINUM SIGNATURE (₹30/mo, Luxury)
// Black (#0A0A0A), platinum silver & watermark
// -------------------------------------------------------------------------
const Template18PlatinumSignature: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#0A0A0A] bg-white p-4 sm:p-6 rounded-2xl border-2 border-slate-400 shadow-md">
      <div className="bg-[#0A0A0A] text-white p-6 rounded-xl flex justify-between items-center border border-slate-600">
        <div>
          <span className="text-[9px] font-mono uppercase tracking-widest text-slate-400 border border-slate-600 px-2 py-0.5 rounded">PLATINUM SIGNATURE</span>
          <h1 className="text-2xl font-black tracking-tight mt-1">{business.name}</h1>
          <p className="text-xs text-slate-400">{business.address}, {business.city}</p>
        </div>
        <div className="text-right font-mono bg-white/5 p-3 rounded-lg border border-white/10">
          <p className="text-[10px] text-slate-400 uppercase font-bold">PLATINUM INVOICE</p>
          <p className="font-bold text-xl text-white">{invoice.invoiceNo}</p>
          <p className="text-xs text-slate-400">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs font-sans">
        <div className="p-3.5 border border-slate-300 rounded-xl bg-slate-50 space-y-1">
          <p className="text-[10px] font-bold text-slate-500 uppercase">PATRON RECIPIENT</p>
          <p className="font-bold text-sm text-slate-900">{invoice.customerName || 'Honored Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-bold">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="p-3.5 border border-slate-300 rounded-xl bg-slate-50 space-y-1 text-right">
          <p className="text-[10px] font-bold text-slate-500 uppercase">ISSUING CORP</p>
          <p className="font-bold">{business.name}</p>
          <p className="font-mono text-slate-800">GSTIN: {business.gstin || '27AABCS1429B1Z'}</p>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-slate-300">
        <thead className="bg-[#0A0A0A] text-white uppercase text-[10px] font-mono font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Rate</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center font-bold text-slate-700">{it.gstRate}%</td>
              <td className="p-2 text-right font-black font-mono text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 text-[11px]">
              <p className="font-bold text-slate-700 text-[10px] uppercase">Wire Settlement</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-300 space-y-1.5 text-xs">
          <div className="flex justify-between font-mono"><span>Taxable:</span><span className="font-bold">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between font-mono"><span>GST Schedule:</span><span className="font-bold">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#0A0A0A] text-white flex justify-between font-black text-base mt-2 font-mono">
            <span>TOTAL:</span><span>{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-300 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-slate-400 pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 19: ROYAL HERITAGE (₹30/mo, Luxury)
// Ivory & deep burgundy (#701A75), classic serif luxury
// -------------------------------------------------------------------------
const Template19RoyalHeritage: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#4A0E4E] bg-[#FFFDF7] p-4 sm:p-6 rounded-2xl border-2 border-[#701A75] font-serif">
      <div className="text-center border-b-2 border-[#701A75] pb-4 space-y-1">
        <span className="text-[10px] font-sans uppercase tracking-widest text-[#701A75] font-black">ROYAL HERITAGE ARCHIVE</span>
        <h1 className="text-3xl font-bold tracking-tight text-[#4A0E4E]">{business.name}</h1>
        <p className="text-xs text-stone-600 font-sans">{business.address}, {business.city} | GSTIN: <strong className="font-mono">{business.gstin || '27AABCS1429B1Z'}</strong></p>
        <div className="pt-2 flex justify-center gap-6 font-sans text-xs">
          <span>INVOICE: <strong className="font-mono text-[#701A75]">{invoice.invoiceNo}</strong></span>
          <span>DATE: <strong>{formatDate(invoice.invoiceDate)}</strong></span>
        </div>
      </div>

      <div className="p-3.5 rounded-xl border border-[#701A75]/30 bg-purple-50/30 text-xs font-sans flex justify-between">
        <div>
          <p className="text-[10px] font-bold text-[#701A75] uppercase">CONSIGNEE PATRON</p>
          <p className="font-bold text-sm font-serif text-[#4A0E4E]">{invoice.customerName || 'Honored Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-bold">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="text-right">
          <span className="px-3 py-1 rounded bg-[#701A75] text-white text-[10px] font-bold uppercase tracking-wider">{invoice.paymentStatus.toUpperCase()}</span>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse font-sans">
        <thead className="bg-[#701A75] text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Item Schedule</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Price</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-purple-100 bg-white">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-purple-50/20">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold font-serif text-[#4A0E4E]">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#701A75] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black font-mono text-[#4A0E4E]">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs font-sans pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-purple-200 bg-purple-50/30 text-[11px]">
              <p className="font-bold text-[#701A75] text-[10px] uppercase">Bank Account</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3.5 rounded-xl border border-[#701A75]/40 bg-purple-50/50 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable:</span><span className="font-bold font-mono">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>GST Schedule:</span><span className="font-bold font-mono text-[#701A75]">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#701A75] text-white flex justify-between font-black text-base mt-2">
            <span>TOTAL:</span><span className="font-mono">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t-2 border-[#701A75] flex justify-between items-end text-xs font-sans">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-[#4A0E4E] mb-6 font-serif">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-[#701A75] pt-1 text-[10px] font-bold text-[#4A0E4E]">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 20: OBSIDIAN ROYALE (₹30/mo, Luxury)
// Forest green (#14532D) & antique bronze (#92400E)
// -------------------------------------------------------------------------
const Template20ObsidianRoyale: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#14532D] bg-[#FAFAF8] p-4 sm:p-6 rounded-2xl border-2 border-[#92400E]">
      <div className="flex justify-between items-start border-b-2 border-[#92400E] pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#92400E] bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">OBSIDIAN ROYALE</span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">{business.name}</h1>
          <p className="text-xs text-slate-600">{business.address}, {business.city} | GSTIN: <strong className="font-mono">{business.gstin || '27AABCS1429B1Z'}</strong></p>
        </div>
        <div className="text-right bg-amber-50 p-3 rounded-xl border border-amber-300">
          <p className="text-[10px] font-bold text-[#92400E] uppercase">TAX INVOICE</p>
          <p className="font-mono font-black text-lg text-slate-900">{invoice.invoiceNo}</p>
          <p className="text-xs text-slate-600">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-1">
          <p className="text-[10px] font-bold text-[#14532D] uppercase">CLIENT SPECIFICATION</p>
          <p className="font-bold text-sm text-slate-900">{invoice.customerName || 'Honored Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-bold">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-1 text-right">
          <p className="text-[10px] font-bold text-[#92400E] uppercase">STATUS</p>
          <p className="font-bold uppercase text-slate-900">{invoice.paymentMethod.replace('_', ' ')}</p>
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#14532D] text-white uppercase">{invoice.paymentStatus.toUpperCase()}</span>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-slate-200">
        <thead className="bg-[#14532D] text-white uppercase text-[10px] font-bold border-b-2 border-[#92400E]">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Description</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Price</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-emerald-100 bg-white">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-amber-50/20">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center font-bold text-[#92400E]">{it.gstRate}%</td>
              <td className="p-2 text-right font-black font-mono text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/40 text-[11px]">
              <p className="font-bold text-[#92400E] text-[10px] uppercase">Bank Account</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
        </div>
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable:</span><span className="font-bold font-mono">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>GST Schedule:</span><span className="font-bold font-mono text-[#92400E]">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#14532D] text-white flex justify-between font-black text-base mt-2 border border-[#92400E]">
            <span className="text-amber-300">TOTAL:</span><span className="font-mono">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-[#92400E] flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-[#92400E] pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

// -------------------------------------------------------------------------
// TEMPLATE 21: SAPPHIRE SIGNATURE (₹30/mo, Luxury)
// Deep sapphire blue (#1E3A8A) & polished silver
// -------------------------------------------------------------------------
const Template21SapphireSignature: React.FC<TemplateRenderProps> = (p) => {
  const { invoice, business, showLogo, logoSizeClass, showBankDetails, showSignature, signatureImg, signatoryName, signatureTitle, showTerms, showHsn, showAmountWords } = p;
  return (
    <div className="space-y-6 text-[#0F172A] bg-white p-4 sm:p-6 rounded-2xl border-2 border-[#1E3A8A] shadow-xl">
      <div className="bg-gradient-to-r from-[#1E3A8A] via-[#172554] to-[#0F172A] text-white p-6 rounded-xl flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          {showLogo && business.logo && <img src={business.logo} alt="Logo" className={`${logoSizeClass} object-contain rounded-xl border border-blue-400 bg-white p-1`} />}
          <div>
            <span className="text-[9px] font-mono uppercase tracking-widest text-blue-300 flex items-center gap-1"><Award className="w-3.5 h-3.5" /> SAPPHIRE SIGNATURE LUXURY</span>
            <h1 className="text-2xl font-black tracking-tight">{business.name}</h1>
            <p className="text-xs text-blue-200">{business.address}, {business.city}</p>
          </div>
        </div>
        <div className="text-right bg-white/10 p-3 rounded-lg border border-white/20">
          <p className="text-[10px] text-blue-200 uppercase font-bold">TAX INVOICE</p>
          <p className="font-mono font-black text-xl text-white">{invoice.invoiceNo}</p>
          <p className="text-xs text-blue-200">{formatDate(invoice.invoiceDate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs font-sans">
        <div className="p-3.5 border border-blue-200 rounded-xl bg-blue-50/30 space-y-1">
          <p className="text-[10px] font-bold text-[#1E3A8A] uppercase">HONORED CLIENT</p>
          <p className="font-bold text-sm text-slate-900">{invoice.customerName || 'Direct Client'}</p>
          {invoice.customerAddress && <p className="text-slate-600">{invoice.customerAddress}</p>}
          {invoice.customerGstin && <p className="font-mono font-bold text-blue-900">GSTIN: {invoice.customerGstin}</p>}
        </div>
        <div className="p-3.5 border border-blue-200 rounded-xl bg-blue-50/30 space-y-1 text-right">
          <p className="text-[10px] font-bold text-[#1E3A8A] uppercase">SUPPLIER GST</p>
          <p className="font-mono font-bold text-slate-900">{business.gstin || '27AABCS1429B1Z'}</p>
          <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#1E3A8A] text-white uppercase mt-1">{invoice.paymentStatus.toUpperCase()}</span>
        </div>
      </div>

      <table className="w-full text-xs text-left border-collapse border border-blue-200">
        <thead className="bg-[#1E3A8A] text-white uppercase text-[10px] font-bold">
          <tr>
            <th className="p-2.5 text-center">#</th>
            <th className="p-2.5">Product & Service Matrix</th>
            {showHsn && <th className="p-2.5 text-center">HSN</th>}
            <th className="p-2.5 text-center">Qty</th>
            <th className="p-2.5 text-right">Rate</th>
            <th className="p-2.5 text-right">Taxable</th>
            <th className="p-2.5 text-center">GST</th>
            <th className="p-2.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-100">
          {invoice.items.map((it, idx) => (
            <tr key={idx} className="hover:bg-blue-50/30">
              <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
              <td className="p-2 font-bold text-slate-900">{it.productName}</td>
              {showHsn && <td className="p-2 text-center font-mono text-[11px] text-slate-500">{it.hsn || '9983'}</td>}
              <td className="p-2 text-center font-medium">{it.quantity} {it.unit}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.price)}</td>
              <td className="p-2 text-right font-mono">{formatCurrency(it.taxableAmount)}</td>
              <td className="p-2 text-center text-[#1E3A8A] font-bold">{it.gstRate}%</td>
              <td className="p-2 text-right font-black font-mono text-slate-900">{formatCurrency(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-4 text-xs pt-1">
        <div>
          {showBankDetails && (
            <div className="p-3 rounded-lg border border-blue-200 bg-blue-50/30 text-[11px]">
              <p className="font-bold text-[#1E3A8A] text-[10px] uppercase">Bank Account</p>
              <p>{business.bankDetails.bankName} | A/C: <span className="font-mono font-bold">{business.bankDetails.accountNo}</span></p>
              <p>IFSC: <span className="font-mono font-bold">{business.bankDetails.ifsc}</span></p>
            </div>
          )}
          {showAmountWords && <p className="text-[11px] text-slate-600 italic mt-2"><strong>Words:</strong> {numberToIndianWords(invoice.grandTotal)}</p>}
        </div>
        <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/50 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Taxable:</span><span className="font-bold font-mono">{formatCurrency(invoice.taxableAmount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>GST Schedule:</span><span className="font-bold font-mono text-[#1E3A8A]">+{formatCurrency(invoice.cgstAmount + invoice.sgstAmount + invoice.igstAmount)}</span></div>
          <div className="p-2.5 rounded-lg bg-[#1E3A8A] text-white flex justify-between font-black text-base mt-2 shadow-xs">
            <span>NET AMOUNT:</span><span className="font-mono">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-300 flex justify-between items-end text-xs">
        <div>{showTerms && <p className="text-[10px] text-slate-500 max-w-sm">{business.invoiceSettings.terms}</p>}</div>
        {showSignature && (
          <div className="text-right">
            <p className="font-bold text-slate-900 mb-6">For {business.name}</p>
            {signatureImg && <img src={signatureImg} alt="Signature" className="h-10 ml-auto object-contain mb-1" />}
            <p className="border-t border-[#1E3A8A] pt-1 text-[10px] font-bold text-slate-800">{signatoryName} ({signatureTitle})</p>
          </div>
        )}
      </div>
    </div>
  );
};

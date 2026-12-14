import {
  Business,
  Customer,
  Supplier,
  Invoice,
  Quotation,
  Purchase,
  KhataEntry,
} from '../types';
import {
  formatCurrency,
  formatDate,
  cleanPhoneNumber,
  numberToIndianWords,
} from './formatters';
import { ComprehensiveGstReportPack, resolveStateDisplay } from './gstReportEngine';
import { getBusinessHeaderLogoHtml, getVyaparisePdfFooterHtml } from './pdfBranding';

export type WhatsAppMessageCategory =
  | 'customer_reminder'
  | 'supplier_reminder'
  | 'invoice_pdf'
  | 'quotation_pdf'
  | 'payment_receipt_pdf'
  | 'gst_ca_report';

export interface WhatsAppTemplatePreset {
  id: string;
  label: string;
  target: 'customer' | 'supplier' | 'both';
  category: WhatsAppMessageCategory;
  template: string;
}

export interface WhatsAppAutomationSettings {
  enabled: boolean;
  autoRemindCustomers: boolean;
  customerDaysBeforeDue: number;
  customerRemindOnDueDate: boolean;
  customerDaysAfterOverdue: number;
  minCustomerDueAmount: number;
  autoRemindSuppliers: boolean;
  supplierDaysBeforeDue: number;
  autoSendInvoicePdfOnCreate: boolean;
  autoSendReceiptOnPayment: boolean;
  defaultCustomerTemplateId: string;
  defaultSupplierTemplateId: string;
  customCustomerTemplate: string;
  customSupplierTemplate: string;
}

export interface WhatsAppCommunicationLogItem {
  id: string;
  timestamp: string;
  category: WhatsAppMessageCategory;
  mode: 'manual' | 'automated';
  recipientType: 'customer' | 'supplier' | 'ca';
  recipientId?: string;
  recipientName: string;
  recipientPhone: string;
  amount?: number;
  dueDate?: string;
  referenceNo?: string;
  attachmentName?: string;
  messagePreview: string;
  status: 'Dispatched' | 'Scheduled' | 'Delivered';
}

export interface PaymentReceiptData {
  receiptNo: string;
  receiptDate: string;
  partyType: 'customer' | 'supplier';
  partyName: string;
  partyPhone: string;
  partyGstin?: string;
  partyAddress?: string;
  amountPaid: number;
  paymentMethod: string;
  referenceNo?: string;
  previousBalance: number;
  balanceAfter: number;
  notes?: string;
}

export interface DueReminderCandidate {
  id: string;
  partyType: 'customer' | 'supplier';
  name: string;
  phone: string;
  gstin?: string;
  outstandingAmount: number;
  dueDate: string; // YYYY-MM-DD
  daysUntilDue: number; // negative = overdue, 0 = due today, positive = upcoming
  status: 'overdue' | 'due_today' | 'upcoming';
  referenceInvoiceNo?: string;
}

const WHATSAPP_SETTINGS_KEY = 'shopmate_whatsapp_automation_v1';
const WHATSAPP_LOGS_KEY = 'shopmate_whatsapp_logs_v1';
const CUSTOM_DUE_DATES_KEY = 'shopmate_party_due_dates_v1';

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplatePreset[] = [
  {
    id: 'cust_polite',
    label: 'Polite Payment Reminder (Standard)',
    target: 'customer',
    category: 'customer_reminder',
    template:
      'Dear *{name}*,\n\nGreetings from *{businessName}*!\n\nThis is a gentle reminder that an outstanding balance of *{amount}* (Ref: *{invoiceNo}*) is due on *{dueDate}*.\n\nKindly arrange the payment at your earliest convenience.\nUPI ID for instant payment: *{upiId}*\n\nThank you for your business!\n— *{businessName}*',
  },
  {
    id: 'cust_overdue',
    label: 'Overdue Payment Follow-Up (Urgent)',
    target: 'customer',
    category: 'customer_reminder',
    template:
      'Dear *{name}*,\n\nYour account with *{businessName}* has an overdue balance of *{amount}* which was due on *{dueDate}* (Ref: *{invoiceNo}*).\n\nWe request you to kindly clear this payment today via UPI (*{upiId}*) or bank transfer and share the confirmation.\n\nIf already paid, please ignore this message.\n— *{businessName}* ({phone})',
  },
  {
    id: 'cust_upcoming',
    label: 'Upcoming Due Date Notice',
    target: 'customer',
    category: 'customer_reminder',
    template:
      'Hello *{name}*,\n\nThis is an advance reminder from *{businessName}* regarding your upcoming payment of *{amount}* scheduled for *{dueDate}* (Invoice: *{invoiceNo}*).\n\nYou can pay seamlessly via UPI: *{upiId}*.\n\nThank you for your continued support!\n— *{businessName}*',
  },
  {
    id: 'supp_schedule',
    label: 'Supplier Payment Schedule / Remittance Notice',
    target: 'supplier',
    category: 'supplier_reminder',
    template:
      'Dear *{name}*,\n\nGreetings from *{businessName}*.\n\nRegarding our outstanding payable balance of *{amount}* (Bill Ref: *{invoiceNo}*), the scheduled due date is *{dueDate}*.\n\nKindly confirm the ledger balance and share bank/UPI details if updated so we can process the settlement smoothly.\n\nRegards,\n*{businessName}* ({phone})',
  },
  {
    id: 'supp_overdue_ack',
    label: 'Supplier Due Date Reminder & Confirmation',
    target: 'supplier',
    category: 'supplier_reminder',
    template:
      'Hello *{name}*,\n\nThis is a payment reminder note from *{businessName}* for the payable amount of *{amount}* due on *{dueDate}* (Ref: *{invoiceNo}*).\n\nOur accounts team has queued this bill for settlement. Please reply if any credit note adjustment applies.\n\nThank you,\n*{businessName}*',
  },
  {
    id: 'invoice_pdf_msg',
    label: 'Tax Invoice PDF Dispatch Message',
    target: 'customer',
    category: 'invoice_pdf',
    template:
      'Dear *{name}*,\n\nThank you for shopping with *{businessName}*!\n\nPlease find your GST Tax Invoice *#{invoiceNo}* for *{amount}*.\n• Due Date: *{dueDate}*\n• Instant UPI Pay: *{upiId}*\n\nThe Invoice PDF has been generated for your records.\n— *{businessName}*',
  },
  {
    id: 'receipt_pdf_msg',
    label: 'Official Payment Receipt Message',
    target: 'both',
    category: 'payment_receipt_pdf',
    template:
      'Dear *{name}*,\n\nPayment Receipt Confirmation from *{businessName}*:\n\n• Receipt Ref: *{invoiceNo}*\n• Amount Confirmed: *{amount}*\n• Date: *{dueDate}*\n\nThank you! Your updated ledger statement and PDF receipt are attached.\n— *{businessName}*',
  },
];

export const DEFAULT_WHATSAPP_AUTOMATION: WhatsAppAutomationSettings = {
  enabled: true,
  autoRemindCustomers: true,
  customerDaysBeforeDue: 3,
  customerRemindOnDueDate: true,
  customerDaysAfterOverdue: 7,
  minCustomerDueAmount: 100,
  autoRemindSuppliers: true,
  supplierDaysBeforeDue: 2,
  autoSendInvoicePdfOnCreate: false,
  autoSendReceiptOnPayment: true,
  defaultCustomerTemplateId: 'cust_polite',
  defaultSupplierTemplateId: 'supp_schedule',
  customCustomerTemplate: DEFAULT_WHATSAPP_TEMPLATES[0].template,
  customSupplierTemplate: DEFAULT_WHATSAPP_TEMPLATES[3].template,
};

/**
 * Interpolates placeholders in a WhatsApp message template:
 * {name}, {amount}, {dueDate}, {businessName}, {invoiceNo}, {upiId}, {phone}
 */
export function interpolateWhatsAppTemplate(
  template: string,
  variables: {
    name: string;
    amount: number | string;
    dueDate: string;
    businessName: string;
    invoiceNo?: string;
    upiId?: string;
    phone?: string;
  }
): string {
  const formattedAmt =
    typeof variables.amount === 'number'
      ? formatCurrency(variables.amount)
      : variables.amount;
  const formattedDue = variables.dueDate ? formatDate(variables.dueDate) : 'Immediate';

  return template
    .replace(/\{name\}/g, variables.name || 'Valued Partner')
    .replace(/\{amount\}/g, formattedAmt)
    .replace(/\{dueDate\}/g, formattedDue)
    .replace(/\{businessName\}/g, variables.businessName || 'SHOPMATE BUSINESS')
    .replace(/\{invoiceNo\}/g, variables.invoiceNo || 'Account Ledger')
    .replace(/\{upiId\}/g, variables.upiId || 'Registered Business UPI')
    .replace(/\{phone\}/g, variables.phone || '');
}

export function loadWhatsAppAutomationSettings(): WhatsAppAutomationSettings {
  try {
    const saved = localStorage.getItem(WHATSAPP_SETTINGS_KEY);
    if (saved) {
      return { ...DEFAULT_WHATSAPP_AUTOMATION, ...JSON.parse(saved) };
    }
  } catch {}
  return DEFAULT_WHATSAPP_AUTOMATION;
}

export function saveWhatsAppAutomationSettings(settings: WhatsAppAutomationSettings): void {
  try {
    localStorage.setItem(WHATSAPP_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}

export function loadPartyDueDates(): Record<string, string> {
  try {
    const saved = localStorage.getItem(CUSTOM_DUE_DATES_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

export function savePartyDueDate(partyId: string, dueDateYMD: string): Record<string, string> {
  const current = loadPartyDueDates();
  const updated = { ...current, [partyId]: dueDateYMD };
  try {
    localStorage.setItem(CUSTOM_DUE_DATES_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export function loadWhatsAppCommunicationLogs(): WhatsAppCommunicationLogItem[] {
  try {
    const saved = localStorage.getItem(WHATSAPP_LOGS_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return [
    {
      id: 'wa_log_seed_1',
      timestamp: '2026-02-05T10:15:00.000Z',
      category: 'customer_reminder',
      mode: 'automated',
      recipientType: 'customer',
      recipientId: 'cust_2',
      recipientName: 'Amit Verma (Verma Enterprises)',
      recipientPhone: '9819887766',
      amount: 12450,
      dueDate: '2026-02-19',
      referenceNo: 'INV-1040',
      messagePreview:
        'Automated payment reminder sent for ₹12,450.00 due on 19 Feb 2026 (Ref: INV-1040).',
      status: 'Delivered',
    },
    {
      id: 'wa_log_seed_2',
      timestamp: '2026-02-04T17:30:00.000Z',
      category: 'supplier_reminder',
      mode: 'manual',
      recipientType: 'supplier',
      recipientId: 'sup_1',
      recipientName: 'ABC Electronics Wholesalers',
      recipientPhone: '9820011223',
      amount: 18500,
      dueDate: '2026-02-16',
      referenceNo: 'PUR-2026-041',
      messagePreview:
        'Supplier payable schedule shared for ₹18,500.00 due on 16 Feb 2026 (Ref: PUR-2026-041).',
      status: 'Dispatched',
    },
  ];
}

export function recordWhatsAppCommunicationLog(
  entry: Omit<WhatsAppCommunicationLogItem, 'id' | 'timestamp'>
): WhatsAppCommunicationLogItem {
  const logs = loadWhatsAppCommunicationLogs();
  const newItem: WhatsAppCommunicationLogItem = {
    ...entry,
    id: `wa_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  const updated = [newItem, ...logs.slice(0, 99)];
  try {
    localStorage.setItem(WHATSAPP_LOGS_KEY, JSON.stringify(updated));
  } catch {}
  return newItem;
}

/**
 * Computes due date and reminder candidates across all Customers and Suppliers with outstanding balances.
 */
export function buildDueReminderCandidates(params: {
  customers: Customer[];
  suppliers: Supplier[];
  invoices: Invoice[];
  purchases: Purchase[];
  customDueDates?: Record<string, string>;
  referenceTodayYMD?: string;
}): DueReminderCandidate[] {
  const {
    customers,
    suppliers,
    invoices,
    purchases,
    customDueDates = {},
    referenceTodayYMD = '2026-02-05',
  } = params;

  const refTime = new Date(referenceTodayYMD + 'T00:00:00Z').getTime();
  const candidates: DueReminderCandidate[] = [];

  customers.forEach((c) => {
    if ((c.outstandingBalance || 0) <= 0) return;

    // Find unpaid invoice for customer
    const unpaidInv = invoices.find(
      (i) =>
        (i.customerId === c.id || i.customerName === c.name) &&
        i.paymentStatus !== 'cancelled' &&
        (i.balanceDue || 0) > 0
    );

    let dueYmd = customDueDates[c.id];
    if (!dueYmd) {
      if (unpaidInv?.dueDate) {
        dueYmd = unpaidInv.dueDate.substring(0, 10);
      } else if (c.lastPurchaseDate) {
        const d = new Date(c.lastPurchaseDate);
        d.setDate(d.getDate() + 15);
        dueYmd = d.toISOString().substring(0, 10);
      } else {
        dueYmd = '2026-02-15';
      }
    }

    const dueTime = new Date(dueYmd + 'T00:00:00Z').getTime();
    const diffDays = Math.round((dueTime - refTime) / (1000 * 60 * 60 * 24));
    const status: DueReminderCandidate['status'] =
      diffDays < 0 ? 'overdue' : diffDays === 0 ? 'due_today' : 'upcoming';

    candidates.push({
      id: c.id,
      partyType: 'customer',
      name: c.name,
      phone: c.phone,
      gstin: c.gstin,
      outstandingAmount: c.outstandingBalance,
      dueDate: dueYmd,
      daysUntilDue: diffDays,
      status,
      referenceInvoiceNo: unpaidInv?.invoiceNo || 'Khata Balance',
    });
  });

  suppliers.forEach((s) => {
    if ((s.outstandingBalance || 0) <= 0) return;

    const unpaidPur = purchases.find(
      (p) =>
        (p.supplierId === s.id || p.supplierName === s.businessName) &&
        (p.balanceDue || 0) > 0
    );

    let dueYmd = customDueDates[s.id];
    if (!dueYmd) {
      const termsDays = parseInt((s.paymentTerms || '15').replace(/\D/g, ''), 10) || 15;
      const baseDate = unpaidPur?.date ? new Date(unpaidPur.date) : new Date('2026-02-01T00:00:00Z');
      baseDate.setDate(baseDate.getDate() + termsDays);
      dueYmd = baseDate.toISOString().substring(0, 10);
    }

    const dueTime = new Date(dueYmd + 'T00:00:00Z').getTime();
    const diffDays = Math.round((dueTime - refTime) / (1000 * 60 * 60 * 24));
    const status: DueReminderCandidate['status'] =
      diffDays < 0 ? 'overdue' : diffDays === 0 ? 'due_today' : 'upcoming';

    candidates.push({
      id: s.id,
      partyType: 'supplier',
      name: s.businessName,
      phone: s.phone,
      gstin: s.gstin,
      outstandingAmount: s.outstandingBalance,
      dueDate: dueYmd,
      daysUntilDue: diffDays,
      status,
      referenceInvoiceNo: unpaidPur?.purchaseNo || 'Supplier Ledger',
    });
  });

  return candidates.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

/**
 * Builds a clean WhatsApp wa.me URL and triggers an anchor click safely without window.open.
 */
export function buildWhatsAppDirectUrl(phone: string | undefined, message: string): string {
  const cleanPhone = cleanPhoneNumber(phone);
  const encodedText = encodeURIComponent(message);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}

export function triggerWhatsAppLinkLaunch(phone: string | undefined, message: string): string {
  const url = buildWhatsAppDirectUrl(phone, message);
  if (typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  return url;
}

/**
 * Prints or exports an HTML document as PDF via a hidden iframe (never uses window.open),
 * and optionally downloads the printable HTML-PDF file for direct attachment on WhatsApp.
 */
export function exportHtmlDocumentAsPdf(
  htmlContent: string,
  documentTitle: string,
  alsoDownloadFile: boolean = false
): void {
  if (typeof document === 'undefined') return;

  if (alsoDownloadFile) {
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${documentTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // Create hidden print iframe for native browser Save-as-PDF
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const prevTitle = document.title;
  document.title = documentTitle;

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (e) {
        console.warn('Print dialog fallback:', e);
      } finally {
        document.title = prevTitle;
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      }
    }, 300);
  } else {
    document.title = prevTitle;
  }
}

/**
 * Generates a standalone printable Tax Invoice PDF HTML document.
 */
export function generateInvoicePdfHtml(invoice: Invoice, business: Business): string {
  const rowsHtml = invoice.items
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${item.productName}</strong>${item.sku ? `<br/><span style="font-size:10px;color:#64748b;">SKU: ${item.sku}</span>` : ''}</td>
        <td style="text-align:center;font-family:monospace;">${item.hsn || '9983'}</td>
        <td style="text-align:center;">${item.quantity} ${item.unit || 'PCS'}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(item.price)}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(item.taxableAmount)}</td>
        <td style="text-align:center;">${item.gstRate}%</td>
        <td style="text-align:right;font-family:monospace;font-weight:bold;">${formatCurrency(item.total)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Tax_Invoice_${invoice.invoiceNo}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 28px; font-size: 12px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0984E3; padding-bottom: 16px; margin-bottom: 16px; }
    .biz-name { font-size: 20px; font-weight: 800; color: #0984E3; text-transform: uppercase; margin: 0 0 4px 0; }
    .badge { display: inline-block; background: #0984E3; color: #fff; font-weight: 800; padding: 4px 10px; border-radius: 6px; font-size: 11px; }
    .grid { display: flex; justify-content: space-between; gap: 20px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th { background: #f1f5f9; color: #334155; font-size: 10px; text-transform: uppercase; padding: 8px; border-bottom: 2px solid #cbd5e1; text-align: left; }
    td { padding: 8px; border-bottom: 1px solid #e2e8f0; font-variant-numeric: tabular-nums; }
    .totals { width: 300px; margin-left: auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc; }
    .totals-row { display: flex; justify-content: space-between; padding: 4px 0; font-variant-numeric: tabular-nums; }
    .grand { border-top: 2px solid #0984E3; margin-top: 6px; padding-top: 8px; font-size: 14px; font-weight: 800; color: #0984E3; }
    .footer { margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 12px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      ${getBusinessHeaderLogoHtml(business)}
      <div class="biz-name">${business.name}</div>
      <div>${business.address}, ${business.city}, ${business.state} - ${business.pinCode}</div>
      <div><strong>GSTIN:</strong> ${business.gstin || 'N/A'} | <strong>Phone:</strong> ${business.phone}</div>
    </div>
    <div style="text-align:right;">
      <div class="badge">TAX INVOICE</div>
      <div style="margin-top:8px;"><strong>Invoice No:</strong> ${invoice.invoiceNo}</div>
      <div><strong>Date:</strong> ${formatDate(invoice.invoiceDate)}</div>
      <div><strong>Due Date:</strong> ${formatDate(invoice.dueDate)}</div>
    </div>
  </div>

  <div class="grid">
    <div>
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Billed To (Customer)</div>
      <div style="font-size:14px;font-weight:700;margin-top:2px;">${invoice.customerName}</div>
      ${invoice.customerPhone ? `<div>Phone: ${invoice.customerPhone}</div>` : ''}
      ${invoice.customerAddress ? `<div>${invoice.customerAddress}</div>` : ''}
      ${invoice.customerGstin ? `<div><strong>GSTIN:</strong> ${invoice.customerGstin}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Payment Details</div>
      <div style="margin-top:2px;">Status: <strong>${invoice.paymentStatus.toUpperCase()}</strong></div>
      <div>Mode: <strong>${invoice.paymentMethod.toUpperCase()}</strong></div>
      ${business.upiId ? `<div>UPI ID: <strong>${business.upiId}</strong></div>` : ''}
      ${
        business.invoiceSettings?.showDeliveryThrough !== false && invoice.deliveryThrough
          ? `<div style="margin-top:3px;color:#0984E3;">Delivery Through: <strong>${invoice.deliveryThrough}</strong></div>`
          : ''
      }
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:center;width:30px;">#</th>
        <th>Item Description</th>
        <th style="text-align:center;">HSN/SAC</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:right;">Taxable</th>
        <th style="text-align:center;">GST</th>
        <th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row"><span>Taxable Value:</span><strong>${formatCurrency(invoice.taxableAmount)}</strong></div>
    ${
      invoice.isInterState
        ? `<div class="totals-row"><span>IGST:</span><strong>${formatCurrency(invoice.igstAmount)}</strong></div>`
        : `<div class="totals-row"><span>CGST:</span><strong>${formatCurrency(invoice.cgstAmount)}</strong></div>
           <div class="totals-row"><span>SGST:</span><strong>${formatCurrency(invoice.sgstAmount)}</strong></div>`
    }
    <div class="totals-row grand"><span>GRAND TOTAL:</span><span>${formatCurrency(invoice.grandTotal)}</span></div>
    <div class="totals-row" style="color:#16a34a;"><span>Amount Paid:</span><strong>${formatCurrency(invoice.amountPaid)}</strong></div>
    ${
      invoice.balanceDue > 0
        ? `<div class="totals-row" style="color:#dc2626;"><span>Balance Due:</span><strong>${formatCurrency(invoice.balanceDue)}</strong></div>`
        : ''
    }
  </div>

  <div style="margin-top:10px;font-size:11px;color:#334155;">
    <strong>Amount in Words:</strong> ${numberToIndianWords(invoice.grandTotal)}
  </div>

  <div class="footer">
    <div>
      <strong>Terms & Conditions:</strong><br/>
      ${(business.invoiceSettings.terms || 'Goods once sold will be accepted for return within 7 days.').replace(/\n/g, '<br/>')}
    </div>
    <div style="text-align:right;">
      <strong>For ${business.name}</strong><br/><br/><br/>
      Authorized Signatory
    </div>
  </div>
  ${getVyaparisePdfFooterHtml()}
</body>
</html>`;
}

/**
 * Generates a standalone printable Official Payment Receipt PDF HTML document
 * for Customer Payment Receipts or Supplier Payment Vouchers.
 */
export function generatePaymentReceiptPdfHtml(
  receipt: PaymentReceiptData,
  business: Business
): string {
  const isCustomer = receipt.partyType === 'customer';
  const titleLabel = isCustomer ? 'OFFICIAL PAYMENT RECEIPT' : 'SUPPLIER PAYMENT VOUCHER';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Payment_Receipt_${receipt.receiptNo}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 32px; font-size: 13px; }
    .card { border: 2px solid #0f172a; border-radius: 12px; padding: 28px; max-width: 720px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
    .biz-name { font-size: 20px; font-weight: 800; color: #0984E3; text-transform: uppercase; }
    .badge { background: #16a34a; color: #fff; font-weight: 800; padding: 5px 12px; border-radius: 6px; font-size: 11px; letter-spacing: 0.05em; }
    .amount-box { background: #f0fdf4; border: 2px solid #16a34a; border-radius: 10px; padding: 16px; text-align: center; margin: 20px 0; }
    .amount-val { font-size: 26px; font-weight: 900; color: #15803d; font-family: monospace; }
    .table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    .table td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; }
    .label { color: #64748b; font-weight: 600; width: 40%; }
    .val { font-weight: 700; color: #0f172a; font-variant-numeric: tabular-nums; }
    .footer { display: flex; justify-content: space-between; margin-top: 32px; padding-top: 16px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #64748b; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        ${getBusinessHeaderLogoHtml(business)}
        <div class="biz-name">${business.name}</div>
        <div>${business.address}, ${business.city}, ${business.state} - ${business.pinCode}</div>
        <div><strong>GSTIN:</strong> ${business.gstin || 'N/A'} | <strong>Phone:</strong> ${business.phone}</div>
      </div>
      <div style="text-align:right;">
        <div class="badge">${titleLabel}</div>
        <div style="margin-top:8px;font-family:monospace;"><strong>Receipt #:</strong> ${receipt.receiptNo}</div>
        <div><strong>Date:</strong> ${formatDate(receipt.receiptDate, true)}</div>
      </div>
    </div>

    <div class="amount-box">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#166534;margin-bottom:4px;">
        ${isCustomer ? 'Amount Received With Thanks' : 'Amount Paid To Supplier'}
      </div>
      <div class="amount-val">${formatCurrency(receipt.amountPaid)}</div>
      <div style="font-size:11px;color:#15803d;margin-top:4px;font-style:italic;">
        ${numberToIndianWords(receipt.amountPaid)}
      </div>
    </div>

    <table class="table">
      <tr>
        <td class="label">${isCustomer ? 'Received From (Customer)' : 'Paid To (Supplier)'}</td>
        <td class="val">${receipt.partyName} (${receipt.partyPhone})</td>
      </tr>
      ${
        receipt.partyGstin
          ? `<tr><td class="label">Party GSTIN</td><td class="val" style="font-family:monospace;">${receipt.partyGstin}</td></tr>`
          : ''
      }
      <tr>
        <td class="label">Payment Mode</td>
        <td class="val" style="text-transform:uppercase;">${receipt.paymentMethod.replace('_', ' ')}</td>
      </tr>
      <tr>
        <td class="label">Invoice / Bill Reference</td>
        <td class="val" style="font-family:monospace;">${receipt.referenceNo || 'Ledger Account Settlement'}</td>
      </tr>
      <tr>
        <td class="label">Previous Outstanding Balance</td>
        <td class="val" style="font-family:monospace;">${formatCurrency(receipt.previousBalance)}</td>
      </tr>
      <tr>
        <td class="label">Amount Adjusted in Receipt</td>
        <td class="val" style="font-family:monospace;color:#16a34a;">- ${formatCurrency(receipt.amountPaid)}</td>
      </tr>
      <tr>
        <td class="label">Closing Balance Due After Payment</td>
        <td class="val" style="font-family:monospace;color:${receipt.balanceAfter > 0 ? '#dc2626' : '#16a34a'};">
          ${formatCurrency(receipt.balanceAfter)}
        </td>
      </tr>
      ${
        receipt.notes
          ? `<tr><td class="label">Remarks / Notes</td><td class="val">${receipt.notes}</td></tr>`
          : ''
      }
    </table>

    <div class="footer">
      <div>
        Verified Electronic Receipt • ${business.name}
      </div>
      <div style="text-align:right;color:#0f172a;">
        <strong>For ${business.name}</strong><br/><br/>
        Authorized Signatory
      </div>
    </div>
    ${getVyaparisePdfFooterHtml()}
  </div>
</body>
</html>`;
}

/**
 * Generates a CA/Accountant-Ready Statutory GST Report PDF HTML dossier
 * covering GSTR-1, GSTR-3B, HSN/SAC Summary, and Tax Rate-wise Summary.
 */
export function generateCaStatutoryGstPdfHtml(
  pack: ComprehensiveGstReportPack,
  business: Business
): string {
  const b2bRows = pack.gstr1.b2b
    .map(
      (r) => `
      <tr>
        <td style="font-family:monospace;font-weight:bold;">${r.invoiceNo}</td>
        <td>${formatDate(r.invoiceDate)}</td>
        <td>${r.customerName}</td>
        <td style="font-family:monospace;">${r.customerGstin}</td>
        <td>${r.placeOfSupply}</td>
        <td style="text-align:right;">${formatCurrency(r.taxableValue)}</td>
        <td style="text-align:right;">${formatCurrency(r.cgstAmount)}</td>
        <td style="text-align:right;">${formatCurrency(r.sgstAmount)}</td>
        <td style="text-align:right;">${formatCurrency(r.igstAmount)}</td>
        <td style="text-align:right;font-weight:bold;">${formatCurrency(r.invoiceValue)}</td>
      </tr>`
    )
    .join('');

  const b2csRows = pack.gstr1.b2cSmall
    .map(
      (r) => `
      <tr>
        <td>${r.supplyType}</td>
        <td>${r.placeOfSupply}</td>
        <td style="text-align:center;font-weight:bold;">${r.taxRate}%</td>
        <td style="text-align:center;">${r.invoiceCount}</td>
        <td style="text-align:right;">${formatCurrency(r.taxableValue)}</td>
        <td style="text-align:right;">${formatCurrency(r.cgstAmount)}</td>
        <td style="text-align:right;">${formatCurrency(r.sgstAmount)}</td>
        <td style="text-align:right;">${formatCurrency(r.igstAmount)}</td>
        <td style="text-align:right;font-weight:bold;">${formatCurrency(r.totalValue)}</td>
      </tr>`
    )
    .join('');

  const table31Rows = pack.gstr3b.table31
    .map(
      (r) => `
      <tr>
        <td style="font-family:monospace;font-weight:bold;">${r.code}</td>
        <td>${r.natureOfSupplies}</td>
        <td style="text-align:right;">${formatCurrency(r.totalTaxableValue)}</td>
        <td style="text-align:right;">${formatCurrency(r.integratedTax)}</td>
        <td style="text-align:right;">${formatCurrency(r.centralTax)}</td>
        <td style="text-align:right;">${formatCurrency(r.stateUTTax)}</td>
        <td style="text-align:right;font-weight:bold;">${formatCurrency(r.totalTax)}</td>
      </tr>`
    )
    .join('');

  const table61Rows = pack.gstr3b.table61
    .map(
      (r) => `
      <tr>
        <td><strong>${r.taxHead}</strong></td>
        <td style="text-align:right;">${formatCurrency(r.netOutputTaxPayable)}</td>
        <td style="text-align:right;color:#16a34a;">${formatCurrency(r.totalItcUtilized)}</td>
        <td style="text-align:right;font-weight:bold;color:#0984E3;">${formatCurrency(r.netTaxPayableInCash)}</td>
        <td style="text-align:right;">${formatCurrency(r.remainingItcCarryForward)}</td>
      </tr>`
    )
    .join('');

  const hsnRows = pack.outwardHsnSummary
    .map(
      (r) => `
      <tr>
        <td style="font-family:monospace;font-weight:bold;">${r.hsnCode}</td>
        <td>${r.description}</td>
        <td style="text-align:center;">${r.uqc}</td>
        <td style="text-align:center;font-weight:bold;">${r.totalQuantity}</td>
        <td style="text-align:center;">${r.gstRate}%</td>
        <td style="text-align:right;">${formatCurrency(r.taxableValue)}</td>
        <td style="text-align:right;">${formatCurrency(r.cgstAmount)}</td>
        <td style="text-align:right;">${formatCurrency(r.sgstAmount)}</td>
        <td style="text-align:right;">${formatCurrency(r.igstAmount)}</td>
        <td style="text-align:right;font-weight:bold;">${formatCurrency(r.totalValue)}</td>
      </tr>`
    )
    .join('');

  const slabRows = pack.taxRateSummary
    .map(
      (r) => `
      <tr>
        <td><strong>${r.rateLabel}</strong></td>
        <td style="text-align:center;">${r.outwardInvoiceCount}</td>
        <td style="text-align:right;">${formatCurrency(r.outwardTaxableValue)}</td>
        <td style="text-align:right;">${formatCurrency(r.outwardCgst)}</td>
        <td style="text-align:right;">${formatCurrency(r.outwardSgst)}</td>
        <td style="text-align:right;">${formatCurrency(r.outwardIgst)}</td>
        <td style="text-align:right;font-weight:bold;">${formatCurrency(r.outwardTotalTax)}</td>
        <td style="text-align:right;color:#16a34a;">${formatCurrency(r.inwardTotalItc)}</td>
        <td style="text-align:right;font-weight:bold;">${formatCurrency(r.netTaxPayableForSlab)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>CA_GST_Statutory_Pack_${pack.fromDate}_to_${pack.toDate}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 24px; font-size: 11px; line-height: 1.4; }
    .header { display: flex; justify-content: space-between; border-bottom: 3px solid #0984E3; padding-bottom: 12px; margin-bottom: 16px; }
    .title { font-size: 18px; font-weight: 900; color: #0f172a; margin: 0; }
    .subtitle { font-size: 11px; color: #475569; margin-top: 2px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; }
    .kpi-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-val { font-size: 15px; font-weight: 900; color: #0f172a; font-family: monospace; margin-top: 2px; }
    h2 { font-size: 12px; font-weight: 800; text-transform: uppercase; color: #0984E3; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 18px 0 8px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th { background: #f1f5f9; color: #334155; font-size: 9px; text-transform: uppercase; padding: 6px; border: 1px solid #cbd5e1; text-align: left; }
    td { padding: 6px; border: 1px solid #e2e8f0; font-variant-numeric: tabular-nums; }
    .sign-box { margin-top: 28px; padding-top: 14px; border-top: 2px dashed #94a3b8; display: flex; justify-content: space-between; font-size: 10px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      ${getBusinessHeaderLogoHtml(business)}
      <div class="title">${business.name} — STATUTORY GST FILING & CA REVIEW DOSSIER</div>
      <div class="subtitle">
        <strong>GSTIN:</strong> ${business.gstin || 'Unregistered'} | <strong>PAN:</strong> ${business.pan || 'N/A'} | <strong>State:</strong> ${resolveStateDisplay(business.stateCode, business.state)}
      </div>
      <div class="subtitle">${business.address}, ${business.city} - ${business.pinCode}</div>
    </div>
    <div style="text-align:right;">
      <div style="background:#0984E3;color:#fff;font-weight:800;padding:4px 10px;border-radius:4px;display:inline-block;">CA AUDIT READY</div>
      <div style="margin-top:6px;"><strong>Period:</strong> ${formatDate(pack.fromDate)} to ${formatDate(pack.toDate)}</div>
      <div><strong>Generated:</strong> ${formatDate(pack.generatedAt, true)}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="kpi-label">Net Outward Taxable (GSTR-1)</div>
      <div class="kpi-val">${formatCurrency(pack.gstr1.totals.netTaxableValue)}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Total Output GST Liability</div>
      <div class="kpi-val">${formatCurrency(pack.gstr1.totals.netTotalTax)}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Eligible Input Tax Credit (ITC)</div>
      <div class="kpi-val" style="color:#16a34a;">${formatCurrency(pack.gstr3b.totals.totalEligibleItc)}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Net GST Payable in Cash (3B)</div>
      <div class="kpi-val" style="color:#0984E3;">${formatCurrency(pack.gstr3b.totals.totalNetCashLiability)}</div>
    </div>
  </div>

  <h2>1. GSTR-1 Table 4A/4B — B2B Outward Invoices (Registered Buyers)</h2>
  <table>
    <thead>
      <tr>
        <th>Invoice No</th><th>Date</th><th>Customer Name</th><th>GSTIN</th><th>POS</th>
        <th style="text-align:right;">Taxable</th><th style="text-align:right;">CGST</th>
        <th style="text-align:right;">SGST</th><th style="text-align:right;">IGST</th><th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${b2bRows || '<tr><td colspan="10" style="text-align:center;">No B2B invoices in selected date range</td></tr>'}
    </tbody>
  </table>

  <h2>2. GSTR-1 Table 7 — B2C Small (B2CS) Consolidated Summary</h2>
  <table>
    <thead>
      <tr>
        <th>Supply Type</th><th>Place of Supply</th><th style="text-align:center;">Rate</th><th style="text-align:center;">Bills</th>
        <th style="text-align:right;">Taxable</th><th style="text-align:right;">CGST</th>
        <th style="text-align:right;">SGST</th><th style="text-align:right;">IGST</th><th style="text-align:right;">Total Value</th>
      </tr>
    </thead>
    <tbody>
      ${b2csRows || '<tr><td colspan="9" style="text-align:center;">No B2C Small supplies in selected date range</td></tr>'}
    </tbody>
  </table>

  <h2>3. GSTR-3B Table 3.1 — Outward Supplies & Reverse Charge Summary</h2>
  <table>
    <thead>
      <tr>
        <th>Section</th><th>Nature of Supplies</th><th style="text-align:right;">Taxable Value</th>
        <th style="text-align:right;">IGST</th><th style="text-align:right;">CGST</th>
        <th style="text-align:right;">SGST</th><th style="text-align:right;">Total Tax</th>
      </tr>
    </thead>
    <tbody>${table31Rows}</tbody>
  </table>

  <h2>4. GSTR-3B Table 6.1 — Tax Liability Offset & Net Cash Payable</h2>
  <table>
    <thead>
      <tr>
        <th>Tax Head</th><th style="text-align:right;">Net Output Tax</th>
        <th style="text-align:right;">Eligible ITC Utilized</th>
        <th style="text-align:right;">Net Cash Tax Payable</th>
        <th style="text-align:right;">ITC Carry Forward</th>
      </tr>
    </thead>
    <tbody>${table61Rows}</tbody>
  </table>

  <h2>5. GSTR-1 Table 12 — HSN/SAC Wise Outward Summary</h2>
  <table>
    <thead>
      <tr>
        <th>HSN/SAC</th><th>Description</th><th style="text-align:center;">UQC</th><th style="text-align:center;">Qty</th>
        <th style="text-align:center;">Rate</th><th style="text-align:right;">Taxable</th>
        <th style="text-align:right;">CGST</th><th style="text-align:right;">SGST</th>
        <th style="text-align:right;">IGST</th><th style="text-align:right;">Total Value</th>
      </tr>
    </thead>
    <tbody>
      ${hsnRows || '<tr><td colspan="10" style="text-align:center;">No HSN rows in selected period</td></tr>'}
    </tbody>
  </table>

  <h2>6. Tax Rate-Wise Slab Summary (0%, 3%, 5%, 12%, 18%, 28%)</h2>
  <table>
    <thead>
      <tr>
        <th>GST Slab</th><th style="text-align:center;">Sales Bills</th><th style="text-align:right;">Outward Taxable</th>
        <th style="text-align:right;">CGST</th><th style="text-align:right;">SGST</th><th style="text-align:right;">IGST</th>
        <th style="text-align:right;">Output Tax</th><th style="text-align:right;">Inward ITC</th><th style="text-align:right;">Net Tax Diff</th>
      </tr>
    </thead>
    <tbody>${slabRows}</tbody>
  </table>

  <div class="sign-box">
    <div>
      <strong>Taxpayer Declaration:</strong><br/>
      I hereby declare that the information given herein above is true and correct to the best of my knowledge.<br/><br/>
      <strong>Authorized Signatory (${business.ownerName || business.name})</strong>
    </div>
    <div style="text-align:right;">
      <strong>Chartered Accountant / GST Practitioner Verification:</strong><br/>
      Verified against sales register, purchase register & credit/debit notes.<br/><br/>
      <strong>CA Signature & Membership Seal</strong>
    </div>
  </div>
  ${getVyaparisePdfFooterHtml()}
</body>
</html>`;
}

/**
 * Generates a standalone printable A4 Quotation / Estimate / Proforma Invoice PDF HTML document.
 */
export function generateQuotationPdfHtml(quotation: Quotation, business: Business): string {
  const docTitleMap: Record<string, string> = {
    quotation: 'PRICE QUOTATION',
    estimate: 'PRICE ESTIMATE',
    proforma: 'PROFORMA INVOICE',
  };
  const headerBadge = docTitleMap[quotation.documentType] || 'PRICE QUOTATION';

  const rowsHtml = quotation.items
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>
          <strong>${item.productName}</strong>
          ${item.sku ? `<br/><span style="font-size:10px;color:#64748b;">SKU: ${item.sku}</span>` : ''}
        </td>
        <td style="text-align:center;font-family:monospace;">${item.hsn || '9983'}</td>
        <td style="text-align:center;">${item.quantity} ${item.unit || 'PCS'}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(item.price)}</td>
        <td style="text-align:right;font-family:monospace;">${
          item.discountAmount > 0 ? `-${formatCurrency(item.discountAmount)}` : '—'
        }</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(item.taxableAmount)}</td>
        <td style="text-align:center;">${item.gstRate}%</td>
        <td style="text-align:right;font-family:monospace;font-weight:bold;">${formatCurrency(item.total)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${quotation.documentType.toUpperCase()}_${quotation.quotationNo}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 28px; font-size: 12px; line-height: 1.45; }
    .header { display: flex; justify-content: space-between; border-bottom: 3px solid #0984E3; padding-bottom: 16px; margin-bottom: 16px; }
    .biz-name { font-size: 20px; font-weight: 800; color: #0984E3; text-transform: uppercase; margin: 0 0 4px 0; }
    .badge { display: inline-block; background: #0984E3; color: #fff; font-weight: 800; padding: 5px 12px; border-radius: 6px; font-size: 11px; letter-spacing: 0.06em; }
    .subject-bar { background: #eff6ff; border-left: 4px solid #0984E3; padding: 8px 12px; margin-bottom: 14px; font-size: 12px; border-radius: 0 6px 6px 0; }
    .grid { display: flex; justify-content: space-between; gap: 20px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th { background: #f1f5f9; color: #334155; font-size: 10px; text-transform: uppercase; padding: 8px; border-bottom: 2px solid #cbd5e1; text-align: left; }
    td { padding: 8px; border-bottom: 1px solid #e2e8f0; font-variant-numeric: tabular-nums; }
    .bottom-wrap { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; }
    .bank-box { flex: 1; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc; font-size: 11px; }
    .totals { width: 310px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc; }
    .totals-row { display: flex; justify-content: space-between; padding: 4px 0; font-variant-numeric: tabular-nums; }
    .grand { border-top: 2px solid #0984E3; margin-top: 6px; padding-top: 8px; font-size: 14px; font-weight: 800; color: #0984E3; }
    .footer { margin-top: 24px; border-top: 1px solid #cbd5e1; padding-top: 12px; display: flex; justify-content: space-between; font-size: 11px; color: #475569; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      ${getBusinessHeaderLogoHtml(business)}
      <div class="biz-name">${business.name}</div>
      <div>${business.address}, ${business.city}, ${business.state} - ${business.pinCode}</div>
      <div><strong>GSTIN:</strong> ${business.gstin || 'N/A'} | <strong>Phone:</strong> ${business.phone}</div>
      ${business.email ? `<div><strong>Email:</strong> ${business.email}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div class="badge">${headerBadge}</div>
      <div style="margin-top:8px;font-family:monospace;"><strong>Ref No:</strong> ${quotation.quotationNo}</div>
      <div><strong>Date:</strong> ${formatDate(quotation.quotationDate)}</div>
      <div style="color:#d97706;font-weight:700;"><strong>Valid Until:</strong> ${formatDate(quotation.validUntil)} (${quotation.validityDays} Days)</div>
      ${quotation.referenceNo ? `<div><strong>Inquiry Ref:</strong> ${quotation.referenceNo}</div>` : ''}
    </div>
  </div>

  ${
    quotation.subject
      ? `<div class="subject-bar"><strong>Subject:</strong> ${quotation.subject}</div>`
      : ''
  }

  <div class="grid">
    <div>
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Prepared For (Customer / Prospect)</div>
      <div style="font-size:14px;font-weight:700;margin-top:2px;">${quotation.customerName}</div>
      ${quotation.customerPhone ? `<div>Phone: ${quotation.customerPhone}</div>` : ''}
      ${quotation.customerAddress ? `<div>${quotation.customerAddress}</div>` : ''}
      ${quotation.customerGstin ? `<div><strong>GSTIN:</strong> ${quotation.customerGstin}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Supply & Tax Classification</div>
      <div style="margin-top:2px;">Supply Type: <strong>${quotation.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</strong></div>
      <div>Quotation Status: <strong>${quotation.status.toUpperCase()}</strong></div>
      ${quotation.convertedInvoiceNo ? `<div style="color:#16a34a;">Converted Invoice: <strong>#${quotation.convertedInvoiceNo}</strong></div>` : ''}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:center;width:28px;">#</th>
        <th>Item Description</th>
        <th style="text-align:center;">HSN/SAC</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:right;">Disc</th>
        <th style="text-align:right;">Taxable</th>
        <th style="text-align:center;">GST</th>
        <th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="bottom-wrap">
    <div class="bank-box">
      <div style="font-weight:800;color:#0984E3;text-transform:uppercase;font-size:10px;margin-bottom:4px;">
        Bank & UPI Details for Order Confirmation / Advance
      </div>
      ${
        business.bankDetails
          ? `<div><strong>Bank:</strong> ${business.bankDetails.bankName} (${business.bankDetails.branch})</div>
             <div><strong>A/C No:</strong> ${business.bankDetails.accountNo} | <strong>IFSC:</strong> ${business.bankDetails.ifsc}</div>`
          : ''
      }
      ${business.upiId ? `<div><strong>UPI ID:</strong> ${business.upiId}</div>` : ''}
      <div style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
        <strong>Amount in Words:</strong> ${numberToIndianWords(quotation.grandTotal)}
      </div>
      ${quotation.notes ? `<div style="margin-top:6px;"><strong>Remarks:</strong> ${quotation.notes}</div>` : ''}
    </div>

    <div class="totals">
      <div class="totals-row"><span>Gross Subtotal:</span><strong>${formatCurrency(quotation.subtotal)}</strong></div>
      ${
        quotation.discount > 0
          ? `<div class="totals-row" style="color:#16a34a;"><span>Total Discount:</span><strong>-${formatCurrency(quotation.discount)}</strong></div>`
          : ''
      }
      <div class="totals-row"><span>Taxable Value:</span><strong>${formatCurrency(quotation.taxableAmount)}</strong></div>
      ${
        quotation.isInterState
          ? `<div class="totals-row"><span>IGST:</span><strong>${formatCurrency(quotation.igstAmount)}</strong></div>`
          : `<div class="totals-row"><span>CGST:</span><strong>${formatCurrency(quotation.cgstAmount)}</strong></div>
             <div class="totals-row"><span>SGST:</span><strong>${formatCurrency(quotation.sgstAmount)}</strong></div>`
      }
      ${
        quotation.otherCharges && quotation.otherCharges > 0
          ? `<div class="totals-row"><span>Other Charges:</span><strong>+${formatCurrency(quotation.otherCharges)}</strong></div>`
          : ''
      }
      <div class="totals-row grand"><span>ESTIMATED TOTAL:</span><span>${formatCurrency(quotation.grandTotal)}</span></div>
    </div>
  </div>

  <div class="footer">
    <div style="max-width:60%;">
      <strong>Terms & Conditions:</strong><br/>
      ${(quotation.terms || '1. Prices valid until the validity date mentioned above.\n2. Goods will be dispatched upon order confirmation.').replace(/\n/g, '<br/>')}
    </div>
    <div style="text-align:right;">
      <strong>For ${business.name}</strong><br/><br/><br/>
      ${business.authorizedSignatoryName || business.ownerName || 'Authorized Signatory'}
    </div>
  </div>
  ${getVyaparisePdfFooterHtml()}
</body>
</html>`;
}

/**
 * Builds a clean, structured WhatsApp message for sharing a Quotation / Estimate / Proforma with a customer.
 */
export function buildQuotationWhatsAppMessage(quotation: Quotation, business: Business): string {
  const docLabel =
    quotation.documentType === 'estimate'
      ? 'Price Estimate'
      : quotation.documentType === 'proforma'
      ? 'Proforma Invoice'
      : 'Quotation';

  const itemsList = quotation.items
    .slice(0, 6)
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.productName} (${item.quantity} ${item.unit || 'PCS'}) — ${formatCurrency(item.total)}`
    )
    .join('\n');

  const moreItemsLine =
    quotation.items.length > 6
      ? `\n...and ${quotation.items.length - 6} more item(s)`
      : '';

  return [
    `Dear *${quotation.customerName}*,`,
    ``,
    `Greetings from *${business.name}*!`,
    `Please find below the details of your *${docLabel} (#${quotation.quotationNo})*:`,
    quotation.subject ? `• *Subject:* ${quotation.subject}` : '',
    `• *Date:* ${formatDate(quotation.quotationDate)}`,
    `• *Valid Until:* ${formatDate(quotation.validUntil)} (${quotation.validityDays} Days)`,
    ``,
    `*Quoted Items:*`,
    `${itemsList}${moreItemsLine}`,
    ``,
    `• *Taxable Value:* ${formatCurrency(quotation.taxableAmount)}`,
    quotation.isInterState
      ? `• *IGST:* ${formatCurrency(quotation.igstAmount)}`
      : `• *GST (CGST+SGST):* ${formatCurrency(quotation.cgstAmount + quotation.sgstAmount)}`,
    quotation.discount > 0 ? `• *Special Discount:* -${formatCurrency(quotation.discount)}` : '',
    `*ESTIMATED GRAND TOTAL: ${formatCurrency(quotation.grandTotal)}*`,
    ``,
    business.upiId ? `UPI ID for Advance/Booking: *${business.upiId}*` : '',
    `Kindly review and reply to confirm your order so we can generate the final GST Invoice.`,
    `— *${business.name}* (${business.phone})`,
  ]
    .filter(Boolean)
    .join('\n');
}


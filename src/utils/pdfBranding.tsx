import React from 'react';
import { Business, Purchase, SubscriptionPaymentEntry } from '../types';
import { formatCurrency, formatDate, numberToIndianWords } from './formatters';

export interface PrintableReturnNotePayload {
  id: string;
  type: 'sales' | 'purchase' | 'sales_return' | 'purchase_return';
  noteNo?: string;
  returnNo?: string;
  date: string;
  partyName: string;
  referenceNo?: string;
  reason: string;
  items: {
    productName: string;
    returnQty?: number;
    quantity?: number;
    unit?: string;
    unitPrice?: number;
    purchasePrice?: number;
    price?: number;
    taxRate?: number;
    gstRate?: number;
    total: number;
  }[];
  totalRefund: number;
}

export const VYAPARRISE_UPLOADED_LOGO_URL =
  '/assets/aistudio/52e47829-616d-4dfe-85ce-f6ca73d8b004_4331d3cc.jpg';
export const VYAPARRISE_PRIMARY_LOGO_URL = '/vyaparise-logo.jpg';

/**
 * Generates the business owner's uploaded logo HTML for PDF document headers.
 * Never replaces the business owner's logo with the VYAPARRISE logo.
 */
export function getBusinessHeaderLogoHtml(business?: Partial<Business>): string {
  if (!business?.logo) return '';
  return `<div style="margin-bottom:6px;">
    <img src="${business.logo}" alt="${business.name || 'Business Logo'}" style="height:44px;max-width:140px;object-fit:contain;border-radius:6px;border:1px solid #e2e8f0;padding:2px;background:#ffffff;" />
  </div>`;
}

/**
 * Generates the consistent VYAPARRISE + Powered by GOLDEN BAZAAR footer HTML
 * for every A4 / printable PDF document in VYAPARRISE.
 */
export function getVyaparisePdfFooterHtml(): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const logoSrc = `${origin}${VYAPARRISE_UPLOADED_LOGO_URL}`;
  const fallbackSrc = `${origin}${VYAPARRISE_PRIMARY_LOGO_URL}`;

  return `
  <div style="margin-top:18px;padding-top:10px;border-top:1.5px solid #cbd5e1;display:flex;align-items:center;justify-content:space-between;gap:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;page-break-inside:avoid;">
    <div style="display:flex;align-items:center;gap:8px;">
      <img
        src="${logoSrc}"
        onerror="this.onerror=null;this.src='${fallbackSrc}';"
        alt="VYAPARRISE"
        style="height:24px;width:auto;object-fit:contain;border-radius:4px;background:#ffffff;border:1px solid #e2e8f0;padding:1.5px;"
      />
      <div style="display:flex;flex-direction:column;line-height:1.15;">
        <div style="font-size:11px;font-weight:900;letter-spacing:0.03em;color:#0B1A2C;">
          VYAPAR<span style="color:#0084FF;">RISE</span>
        </div>
        <div style="font-size:8.5px;font-weight:600;color:#64748b;letter-spacing:0.02em;">
          Official GST Billing &amp; Business Suite
        </div>
      </div>
    </div>
    <div style="text-align:right;font-size:10px;color:#475569;font-weight:600;letter-spacing:0.02em;">
      Powered by <strong style="color:#0f172a;font-weight:900;letter-spacing:0.04em;">GOLDEN BAZAAR</strong>
    </div>
  </div>`;
}

/**
 * React component for consistent VYAPARRISE + Powered by GOLDEN BAZAAR footer
 * inside printable modals (Invoices, Quotations, Previews).
 */
export const VyaparisePdfFooter: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      className={`mt-5 pt-3 border-t border-slate-200 flex items-center justify-between gap-3 text-[10px] text-slate-600 select-none print:mt-4 print:pt-2.5 ${className}`}
    >
      <div className="flex items-center gap-2">
        <img
          src={VYAPARRISE_UPLOADED_LOGO_URL}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = VYAPARRISE_PRIMARY_LOGO_URL;
          }}
          alt="VYAPARRISE"
          className="h-6 w-auto object-contain rounded border border-slate-200 bg-white p-0.5 shrink-0"
        />
        <div className="leading-tight">
          <div className="font-black tracking-wide text-[11px] text-[#0B1A2C]">
            VYAPAR<span className="text-[#0084FF]">RISE</span>
          </div>
          <div className="text-[8.5px] font-semibold text-slate-400">
            Official GST Billing &amp; Business Suite
          </div>
        </div>
      </div>
      <div className="text-right font-semibold text-[10px] text-slate-500">
        Powered by <span className="font-black text-slate-900 tracking-wide">GOLDEN BAZAAR</span>
      </div>
    </div>
  );
};

/**
 * Generates a standalone printable Subscription / Add-on Payment Receipt PDF HTML document
 * for the Payment History page with consistent VYAPARRISE + Powered by GOLDEN BAZAAR branding.
 */
export function generateSubscriptionPaymentReceiptPdfHtml(
  payment: SubscriptionPaymentEntry,
  business: Business
): string {
  const statusColor =
    payment.status === 'paid' || payment.status === 'successful' || payment.status === 'success'
      ? '#16a34a'
      : payment.status === 'refunded'
      ? '#0284c7'
      : payment.status === 'pending'
      ? '#d97706'
      : '#dc2626';

  const receiptRef = payment.invoiceRef || payment.invoiceNumber || payment.orderNumber || payment.id;
  const paidDate = payment.date || payment.paidAt || new Date().toISOString();
  const itemCategory = (payment.type || payment.itemType || 'subscription_plan').replace(/_/g, ' ');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Subscription_Receipt_${receiptRef}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 28px; font-size: 12px; }
    .card { border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 24px; max-width: 720px; margin: 0 auto; background: #ffffff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0984E3; padding-bottom: 14px; margin-bottom: 16px; }
    .biz-name { font-size: 18px; font-weight: 800; color: #0984E3; text-transform: uppercase; }
    .badge { background: ${statusColor}; color: #fff; font-weight: 800; padding: 4px 10px; border-radius: 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; display: inline-block; }
    .amount-box { background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 14px; text-align: center; margin: 16px 0; }
    .amount-val { font-size: 24px; font-weight: 900; color: #0f172a; font-family: monospace; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; }
    td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; }
    .label { color: #64748b; font-weight: 600; width: 42%; }
    .val { font-weight: 700; color: #0f172a; font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        ${getBusinessHeaderLogoHtml(business)}
        <div class="biz-name">${business.name}</div>
        <div style="font-size:11px;color:#475569;">${business.address}, ${business.city}, ${business.state} - ${business.pinCode}</div>
        <div style="font-size:11px;color:#475569;"><strong>GSTIN:</strong> ${business.gstin || 'N/A'} | <strong>Phone:</strong> ${business.phone}</div>
      </div>
      <div style="text-align:right;">
        <div class="badge">${payment.status.toUpperCase()} RECEIPT</div>
        <div style="margin-top:6px;font-family:monospace;font-size:11px;"><strong>Receipt #:</strong> ${receiptRef}</div>
        <div style="font-size:11px;"><strong>Date:</strong> ${formatDate(paidDate, true)}</div>
      </div>
    </div>

    <div class="amount-box">
      <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:3px;">
        Subscription &amp; Add-on Transaction Amount
      </div>
      <div class="amount-val">${formatCurrency(payment.amount)}</div>
      <div style="font-size:10.5px;color:#475569;margin-top:3px;font-style:italic;">
        ${numberToIndianWords(payment.amount)}
      </div>
    </div>

    <table>
      <tr>
        <td class="label">Transaction / Reference ID</td>
        <td class="val" style="font-family:monospace;">${payment.transactionId || payment.transactionRef || payment.id}</td>
      </tr>
      <tr>
        <td class="label">Plan / Add-on Purchased</td>
        <td class="val">${payment.itemName || payment.description}</td>
      </tr>
      <tr>
        <td class="label">Category</td>
        <td class="val" style="text-transform:uppercase;">${itemCategory}</td>
      </tr>
      <tr>
        <td class="label">Billing Cycle</td>
        <td class="val" style="text-transform:uppercase;">${
          payment.billingPeriod === 'yearly'
            ? 'YEARLY (10 Months Pay + 2 Months FREE = 12 Months Validity)'
            : payment.billingPeriod.toUpperCase()
        }</td>
      </tr>
      <tr>
        <td class="label">Payment Method</td>
        <td class="val">${payment.paymentMethod}</td>
      </tr>
      <tr>
        <td class="label">Verification Status</td>
        <td class="val" style="text-transform:uppercase;color:${statusColor};">${payment.status}</td>
      </tr>
    </table>

    ${getVyaparisePdfFooterHtml()}
  </div>
</body>
</html>`;
}

/**
 * Generates a standalone printable Purchase Bill / Order PDF HTML document
 * with consistent VYAPARRISE + Powered by GOLDEN BAZAAR branding.
 */
export function generatePurchasePdfHtml(purchase: Purchase, business: Business): string {
  const rowsHtml = purchase.items
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${item.productName}</strong></td>
        <td style="text-align:center;">${item.quantity} ${item.unit || 'PCS'}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(item.purchasePrice)}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(item.taxableAmount || item.purchasePrice * item.quantity)}</td>
        <td style="text-align:center;">${item.gstRate}%</td>
        <td style="text-align:right;font-family:monospace;font-weight:bold;">${formatCurrency(item.total)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Purchase_Bill_${purchase.purchaseNo}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 26px; font-size: 12px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0984E3; padding-bottom: 14px; margin-bottom: 14px; }
    .biz-name { font-size: 19px; font-weight: 800; color: #0984E3; text-transform: uppercase; margin: 0 0 4px 0; }
    .badge { display: inline-block; background: #0984E3; color: #fff; font-weight: 800; padding: 4px 10px; border-radius: 6px; font-size: 10.5px; }
    .grid { display: flex; justify-content: space-between; gap: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th { background: #f1f5f9; color: #334155; font-size: 10px; text-transform: uppercase; padding: 7px; border-bottom: 2px solid #cbd5e1; text-align: left; }
    td { padding: 7px; border-bottom: 1px solid #e2e8f0; font-variant-numeric: tabular-nums; }
    .totals { width: 280px; margin-left: auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
    .totals-row { display: flex; justify-content: space-between; padding: 3px 0; font-variant-numeric: tabular-nums; }
    .grand { border-top: 2px solid #0984E3; margin-top: 6px; padding-top: 6px; font-size: 13.5px; font-weight: 800; color: #0984E3; }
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
      <div class="badge">PURCHASE VOUCHER &amp; ITC RECORD</div>
      <div style="margin-top:6px;"><strong>Purchase No:</strong> ${purchase.purchaseNo}</div>
      <div><strong>Date:</strong> ${formatDate(purchase.date)}</div>
    </div>
  </div>

  <div class="grid">
    <div>
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Supplier / Vendor</div>
      <div style="font-size:13.5px;font-weight:700;margin-top:2px;">${purchase.supplierName}</div>
      ${purchase.supplierGstin ? `<div><strong>GSTIN:</strong> ${purchase.supplierGstin}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Settlement Status</div>
      <div style="margin-top:2px;">Status: <strong>${purchase.paymentStatus.toUpperCase()}</strong></div>
      <div>Mode: <strong>${purchase.paymentMethod.toUpperCase()}</strong></div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:center;width:28px;">#</th>
        <th>Product Description</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Cost</th>
        <th style="text-align:right;">Taxable</th>
        <th style="text-align:center;">GST</th>
        <th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="totals">
    <div class="totals-row"><span>Taxable Value:</span><strong>${formatCurrency(purchase.taxableAmount || purchase.subtotal)}</strong></div>
    <div class="totals-row"><span>Input GST:</span><strong>${formatCurrency(purchase.taxAmount)}</strong></div>
    <div class="totals-row grand"><span>GRAND TOTAL:</span><span>${formatCurrency(purchase.grandTotal)}</span></div>
    <div class="totals-row" style="color:#16a34a;"><span>Amount Paid:</span><strong>${formatCurrency(purchase.amountPaid)}</strong></div>
    ${
      purchase.balanceDue > 0
        ? `<div class="totals-row" style="color:#dc2626;"><span>Balance Payable:</span><strong>${formatCurrency(purchase.balanceDue)}</strong></div>`
        : ''
    }
  </div>

  ${getVyaparisePdfFooterHtml()}
</body>
</html>`;
}

/**
 * Generates a standalone printable Credit Note / Debit Note PDF HTML document
 * with consistent VYAPARRISE + Powered by GOLDEN BAZAAR branding.
 */
export function generateReturnNotePdfHtml(
  ret: PrintableReturnNotePayload,
  business: Business
): string {
  const isSalesReturn = ret.type === 'sales' || ret.type === 'sales_return';
  const titleBadge = isSalesReturn ? 'CREDIT NOTE (SALES RETURN)' : 'DEBIT NOTE (PURCHASE RETURN)';
  const noteNumber = ret.noteNo || ret.returnNo || ret.id;

  const rowsHtml = ret.items
    .map((item, idx) => {
      const qty = item.returnQty ?? item.quantity ?? 1;
      const rate = item.unitPrice ?? item.purchasePrice ?? item.price ?? 0;
      const gst = item.taxRate ?? item.gstRate ?? 0;
      return `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${item.productName}</strong></td>
        <td style="text-align:center;">${qty} ${item.unit || 'PCS'}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(rate)}</td>
        <td style="text-align:center;">${gst}%</td>
        <td style="text-align:right;font-family:monospace;font-weight:bold;">${formatCurrency(item.total)}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${noteNumber}_${ret.partyName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 26px; font-size: 12px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0984E3; padding-bottom: 14px; margin-bottom: 14px; }
    .biz-name { font-size: 19px; font-weight: 800; color: #0984E3; text-transform: uppercase; margin: 0 0 4px 0; }
    .badge { display: inline-block; background: #0984E3; color: #fff; font-weight: 800; padding: 4px 10px; border-radius: 6px; font-size: 10.5px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; }
    th { background: #f1f5f9; color: #334155; font-size: 10px; text-transform: uppercase; padding: 7px; border-bottom: 2px solid #cbd5e1; text-align: left; }
    td { padding: 7px; border-bottom: 1px solid #e2e8f0; }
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
      <div class="badge">${titleBadge}</div>
      <div style="margin-top:6px;"><strong>Note No:</strong> ${noteNumber}</div>
      <div><strong>Date:</strong> ${formatDate(ret.date)}</div>
      ${ret.referenceNo ? `<div><strong>Original Bill:</strong> ${ret.referenceNo}</div>` : ''}
    </div>
  </div>

  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px;margin-bottom:14px;display:flex;justify-content:space-between;">
    <div>
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Party Name</div>
      <div style="font-size:13.5px;font-weight:700;margin-top:2px;">${ret.partyName}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Return Reason</div>
      <div style="margin-top:2px;font-weight:600;">${ret.reason}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="text-align:center;width:28px;">#</th>
        <th>Returned Item</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:center;">GST</th>
        <th style="text-align:right;">Refund Value</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div style="width:260px;margin-left:auto;border:1.5px solid #0984E3;border-radius:8px;padding:10px 14px;background:#f8fafc;display:flex;justify-content:space-between;font-size:13.5px;font-weight:900;color:#0984E3;">
    <span>TOTAL NOTE VALUE:</span>
    <span>${formatCurrency(ret.totalRefund)}</span>
  </div>

  ${getVyaparisePdfFooterHtml()}
</body>
</html>`;
}

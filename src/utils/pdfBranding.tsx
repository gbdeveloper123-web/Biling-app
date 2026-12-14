import React from 'react';
import { Business, Purchase, SubscriptionPaymentEntry } from '../types';
import { formatCurrency, formatDate, numberToIndianWords } from './formatters';
import {
  DEFAULT_LOGO_ICON_PATH,
  DEFAULT_LOGO_ICON_FALLBACK,
  DEFAULT_WORDMARK_PATH,
  DEFAULT_WORDMARK_FALLBACK,
  getCurrentPlatformBranding,
  usePlatformBranding,
} from '../services/platformBrandingService';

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

export const VYAPARRISE_UPLOADED_LOGO_URL = DEFAULT_LOGO_ICON_PATH;
export const VYAPARRISE_PRIMARY_LOGO_URL = DEFAULT_LOGO_ICON_FALLBACK;

function resolveAbsoluteBrandUrl(rawUrl: string, origin: string): string {
  if (!rawUrl) return `${origin}${DEFAULT_LOGO_ICON_FALLBACK}`;
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl;
  return `${origin}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
}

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
 * for every A4 / printable PDF document in VYAPARRISE using the live Firebase logo & wordmark.
 */
export function getVyaparisePdfFooterHtml(): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const branding = getCurrentPlatformBranding();
  const logoSrc = resolveAbsoluteBrandUrl(branding.logoIconUrl || DEFAULT_LOGO_ICON_PATH, origin);
  const fallbackSrc = `${origin}${DEFAULT_LOGO_ICON_FALLBACK}`;
  const wordmarkSrc = resolveAbsoluteBrandUrl(branding.wordmarkUrl || DEFAULT_WORDMARK_PATH, origin);
  const wordmarkFallback = `${origin}${DEFAULT_WORDMARK_FALLBACK}`;

  return `
  <div style="margin-top:18px;padding-top:10px;border-top:1.5px solid #cbd5e1;display:flex;align-items:center;justify-content:space-between;gap:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;page-break-inside:avoid;">
    <div style="display:flex;align-items:center;gap:8px;">
      <img
        src="${logoSrc}"
        onerror="this.onerror=null;this.src='${fallbackSrc}';"
        alt="VYAPARRISE"
        style="height:24px;width:24px;object-fit:contain;border-radius:4px;background:#ffffff;border:1px solid #e2e8f0;padding:1.5px;"
      />
      <div style="display:flex;flex-direction:column;line-height:1.15;">
        <img
          src="${wordmarkSrc}"
          onerror="this.onerror=null;this.src='${wordmarkFallback}';"
          alt="VYAPARRISE"
          style="height:13px;width:auto;object-fit:contain;display:block;"
        />
        <div style="font-size:8.5px;font-weight:600;color:#64748b;letter-spacing:0.02em;margin-top:2px;">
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
 * inside printable modals (Invoices, Quotations, Previews), synced live with Firebase.
 */
export const VyaparisePdfFooter: React.FC<{ className?: string }> = ({ className = '' }) => {
  const branding = usePlatformBranding();

  return (
    <div
      className={`mt-5 pt-3 border-t border-slate-200 flex items-center justify-between gap-3 text-[10px] text-slate-600 select-none print:mt-4 print:pt-2.5 ${className}`}
    >
      <div className="flex items-center gap-2">
        <img
          src={branding.logoIconUrl}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO_ICON_FALLBACK;
          }}
          alt={branding.appName}
          className="h-6 w-6 object-contain rounded border border-slate-200 bg-white p-0.5 shrink-0"
        />
        <div className="leading-tight">
          <img
            src={branding.wordmarkUrl}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = DEFAULT_WORDMARK_FALLBACK;
            }}
            alt={branding.appName}
            className="h-3.5 w-auto object-contain"
          />
          <div className="text-[8.5px] font-semibold text-slate-400 mt-0.5">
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

export const GOLDEN_BAZAAR_ISSUER_DETAILS = {
  supplierName: 'GOLDEN BAZAAR',
  legalTradeName: 'GOLDEN BAZAAR (Registered GST Trade Name)',
  brandPlatform: 'VYAPARRISE Software Subscription & SaaS Services',
  gstin: '09MSHPK3722J1Z9',
  state: 'Uttar Pradesh',
  stateCode: '09',
  registeredAddress: 'Golden Bazaar Commercial Hub, Sector 18, Noida, Uttar Pradesh - 201301',
  supportEmail: 'billing@goldenbazaar.in',
  natureOfSupply: 'Software Subscription / SaaS Services',
  sacCode: '997331',
  sacDescription: 'Licensing services for the right to use computer software and databases',
  gstRatePercent: 18,
};

export interface GoldenBazaarLineItem {
  description: string;
  sacCode: string;
  quantity: number;
  unit: string;
  taxableValue: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalAmount: number;
}

export function calculateGoldenBazaarGstBreakdown(
  taxableAmount: number,
  customerStateCode?: string,
  customerState?: string
) {
  const cleanCode = String(customerStateCode || '').trim().padStart(2, '0');
  const cleanState = String(customerState || '').trim().toLowerCase();
  const isIntraStateUp =
    cleanCode === '09' || cleanState === 'uttar pradesh' || cleanState.includes('uttar pradesh');

  const safeTaxable = Math.round(Math.max(0, Number(taxableAmount) || 0) * 100) / 100;
  const cgstRate = isIntraStateUp ? 9 : 0;
  const sgstRate = isIntraStateUp ? 9 : 0;
  const igstRate = isIntraStateUp ? 0 : 18;

  const cgstAmount = isIntraStateUp ? Math.round(safeTaxable * 0.09 * 100) / 100 : 0;
  const sgstAmount = isIntraStateUp ? Math.round(safeTaxable * 0.09 * 100) / 100 : 0;
  const igstAmount = isIntraStateUp ? 0 : Math.round(safeTaxable * 0.18 * 100) / 100;
  const totalGst = Math.round((cgstAmount + sgstAmount + igstAmount) * 100) / 100;
  const grandTotal = Math.round((safeTaxable + totalGst) * 100) / 100;

  return {
    isIntraStateUp,
    placeOfSupplyState: isIntraStateUp ? 'Uttar Pradesh' : customerState || 'Other State',
    placeOfSupplyCode: isIntraStateUp ? '09' : cleanCode !== '00' ? cleanCode : '27',
    cgstRate,
    sgstRate,
    igstRate,
    taxableValue: safeTaxable,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    grandTotal,
  };
}

/**
 * Generates an official GOLDEN BAZAAR – VYAPARRISE Subscription & Paid Add-on GST Tax Invoice HTML document
 * (SAC 997331, GSTIN 09MSHPK3722J1Z9, State: Uttar Pradesh 09, 18% GST: UP -> CGST 9% + SGST 9%, Other State -> IGST 18%).
 * Strictly separate from the merchant's own retail customer invoices.
 */
export function generateGoldenBazaarTaxInvoicePdfHtml(
  payload: {
    invoiceNumber: string;
    orderId?: string;
    invoiceDate: string;
    paymentStatus: string;
    paymentMethod: string;
    transactionRef?: string;
    customerName: string;
    customerBusinessName?: string;
    customerAddress?: string;
    customerState?: string;
    customerStateCode?: string;
    customerGstin?: string;
    customerPhone?: string;
    customerEmail?: string;
    couponCode?: string;
    couponDiscount?: number;
    items: Array<{
      name: string;
      itemType?: string;
      quantity?: number;
      unit?: string;
      taxableValue: number;
    }>;
  },
  business: Business
): string {
  const normalizedStatus = (payload.paymentStatus || '').toLowerCase();
  const isVerifiedPaid =
    normalizedStatus === 'paid' ||
    normalizedStatus === 'successful' ||
    normalizedStatus === 'success' ||
    normalizedStatus === 'confirmed';

  if (!isVerifiedPaid) {
    throw new Error(
      'GOLDEN BAZAAR Tax Invoice can only be generated after verified payment. Failed or pending payments cannot generate a paid Tax Invoice.'
    );
  }

  const custStateCode = payload.customerStateCode || business.stateCode || '27';
  const custStateName = payload.customerState || business.state || 'Maharashtra';
  const custGstin = payload.customerGstin || business.gstin || '';
  const custAddress =
    payload.customerAddress ||
    `${business.address || ''}${business.city ? `, ${business.city}` : ''}${
      business.state ? `, ${business.state}` : ''
    } ${business.pinCode ? `- ${business.pinCode}` : ''}`.trim();

  const lineItems: GoldenBazaarLineItem[] = (payload.items || []).map((raw) => {
    const qty = Math.max(1, Number(raw.quantity) || 1);
    const isSub =
      raw.itemType === 'subscription_plan' ||
      raw.name.toLowerCase().includes('plan') ||
      raw.name.toLowerCase().includes('subscription');
    const isExtraInvoicePack =
      raw.name.toLowerCase().includes('invoice pack') || raw.itemType === 'extra_invoice_pack';
    const isBranch =
      raw.name.toLowerCase().includes('branch') || raw.itemType === 'additional_branch';

    const unitLabel =
      raw.unit ||
      (isSub
        ? 'Subscription'
        : isExtraInvoicePack
        ? 'Pack (+100 Invoices)'
        : isBranch
        ? 'Branch Add-on'
        : 'Add-on Unit');

    const desc = isSub
      ? `VYAPARRISE Software Subscription — ${raw.name}`
      : `VYAPARRISE SaaS Add-on — ${raw.name}`;

    const gstCalc = calculateGoldenBazaarGstBreakdown(
      raw.taxableValue,
      custStateCode,
      custStateName
    );

    return {
      description: desc,
      sacCode: GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode,
      quantity: qty,
      unit: unitLabel,
      taxableValue: gstCalc.taxableValue,
      cgstRate: gstCalc.cgstRate,
      cgstAmount: gstCalc.cgstAmount,
      sgstRate: gstCalc.sgstRate,
      sgstAmount: gstCalc.sgstAmount,
      igstRate: gstCalc.igstRate,
      igstAmount: gstCalc.igstAmount,
      totalAmount: gstCalc.grandTotal,
    };
  });

  const totalTaxable =
    Math.round(lineItems.reduce((s, i) => s + i.taxableValue, 0) * 100) / 100;
  const overallGst = calculateGoldenBazaarGstBreakdown(
    totalTaxable,
    custStateCode,
    custStateName
  );

  const seqInvoiceNo = payload.invoiceNumber.startsWith('GB/')
    ? payload.invoiceNumber
    : `GB/VY/2026-27/${payload.invoiceNumber.replace(/[^0-9A-Z]/gi, '').slice(-6).toUpperCase()}`;

  const rowsHtml = lineItems
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>
          <strong>${item.description}</strong>
          <div style="font-size:10px;color:#64748b;margin-top:2px;">
            Licensing services for the right to use computer software &amp; databases
          </div>
        </td>
        <td style="text-align:center;font-family:monospace;font-weight:700;">${item.sacCode}</td>
        <td style="text-align:center;">${item.quantity}</td>
        <td style="text-align:center;">${item.unit}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(item.taxableValue)}</td>
        ${
          overallGst.isIntraStateUp
            ? `<td style="text-align:right;font-family:monospace;">${formatCurrency(item.cgstAmount)}<div style="font-size:9px;color:#64748b;">(9%)</div></td>
               <td style="text-align:right;font-family:monospace;">${formatCurrency(item.sgstAmount)}<div style="font-size:9px;color:#64748b;">(9%)</div></td>`
            : `<td style="text-align:right;font-family:monospace;">${formatCurrency(item.igstAmount)}<div style="font-size:9px;color:#64748b;">(18%)</div></td>`
        }
        <td style="text-align:right;font-family:monospace;font-weight:800;">${formatCurrency(item.totalAmount)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>GOLDEN_BAZAAR_Tax_Invoice_${seqInvoiceNo.replace(/\//g, '_')}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 26px; font-size: 11.5px; line-height: 1.45; }
    .card { border: 2px solid #0f172a; border-radius: 12px; padding: 24px; max-width: 820px; margin: 0 auto; background: #ffffff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #0984E3; padding-bottom: 14px; margin-bottom: 16px; }
    .supplier-title { font-size: 21px; font-weight: 900; color: #0984E3; letter-spacing: 0.02em; text-transform: uppercase; }
    .supplier-sub { font-size: 11px; font-weight: 700; color: #1e293b; margin-top: 2px; }
    .badge { background: #0984E3; color: #fff; font-weight: 900; padding: 5px 12px; border-radius: 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; display: inline-block; }
    .paid-stamp { background: #16a34a; color: #fff; font-weight: 800; padding: 3px 8px; border-radius: 4px; font-size: 9.5px; text-transform: uppercase; margin-left: 6px; }
    .party-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; }
    th { background: #0f172a; color: #ffffff; font-size: 9.5px; text-transform: uppercase; padding: 8px 6px; text-align: left; letter-spacing: 0.03em; }
    td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .totals-wrap { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-top: 14px; }
    .totals-box { width: 320px; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 12px 14px; background: #f8fafc; }
    .totals-row { display: flex; justify-content: space-between; padding: 4px 0; font-variant-numeric: tabular-nums; }
    .grand-row { border-top: 2px solid #0984E3; margin-top: 6px; padding-top: 8px; font-size: 14px; font-weight: 900; color: #0984E3; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="supplier-title">${GOLDEN_BAZAAR_ISSUER_DETAILS.supplierName}</div>
        <div class="supplier-sub">${GOLDEN_BAZAAR_ISSUER_DETAILS.legalTradeName} • Official Issuer of VYAPARRISE</div>
        <div style="font-size:11px;color:#475569;margin-top:4px;">${GOLDEN_BAZAAR_ISSUER_DETAILS.registeredAddress}</div>
        <div style="font-size:11px;color:#0f172a;margin-top:4px;">
          <strong>Supplier GSTIN:</strong> <span style="font-family:monospace;font-weight:900;">${GOLDEN_BAZAAR_ISSUER_DETAILS.gstin}</span>
          &nbsp;|&nbsp; <strong>State:</strong> ${GOLDEN_BAZAAR_ISSUER_DETAILS.state} (State Code: ${GOLDEN_BAZAAR_ISSUER_DETAILS.stateCode})
        </div>
        <div style="font-size:10.5px;color:#0984E3;font-weight:700;margin-top:2px;">
          Nature of Supply: ${GOLDEN_BAZAAR_ISSUER_DETAILS.natureOfSupply} &nbsp;|&nbsp; SAC: ${GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode}
        </div>
      </div>
      <div style="text-align:right;">
        <div>
          <span class="badge">TAX INVOICE</span>
          <span class="paid-stamp">VERIFIED PAID</span>
        </div>
        <div style="margin-top:8px;font-family:monospace;font-size:12px;"><strong>Invoice No:</strong> ${seqInvoiceNo}</div>
        ${payload.orderId ? `<div style="font-family:monospace;font-size:11px;color:#475569;"><strong>Order ID:</strong> #${payload.orderId}</div>` : ''}
        <div style="font-size:11px;"><strong>Invoice Date:</strong> ${formatDate(payload.invoiceDate, true)}</div>
        <div style="font-size:11px;"><strong>Place of Supply:</strong> ${overallGst.placeOfSupplyState} (${overallGst.placeOfSupplyCode})</div>
      </div>
    </div>

    <div class="party-grid">
      <div style="border-right:1px solid #cbd5e1;padding-right:12px;">
        <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Supplier (Issued By)</div>
        <div style="font-size:13px;font-weight:800;margin-top:2px;">${GOLDEN_BAZAAR_ISSUER_DETAILS.supplierName}</div>
        <div style="font-size:11px;color:#475569;">${GOLDEN_BAZAAR_ISSUER_DETAILS.registeredAddress}</div>
        <div style="font-size:11px;margin-top:3px;"><strong>GSTIN:</strong> <span style="font-family:monospace;">${GOLDEN_BAZAAR_ISSUER_DETAILS.gstin}</span></div>
        <div style="font-size:11px;"><strong>State:</strong> Uttar Pradesh (Code: 09)</div>
      </div>
      <div style="padding-left:4px;">
        <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Billed To (Customer / Subscriber)</div>
        <div style="font-size:13px;font-weight:800;margin-top:2px;">${payload.customerBusinessName || business.name || payload.customerName}</div>
        <div style="font-size:11px;color:#334155;">Attn: ${payload.customerName || business.ownerName}</div>
        ${custAddress ? `<div style="font-size:11px;color:#475569;">${custAddress}</div>` : ''}
        <div style="font-size:11px;margin-top:3px;">
          <strong>Customer GSTIN:</strong> <span style="font-family:monospace;">${custGstin || 'Unregistered (B2C)'}</span>
        </div>
        <div style="font-size:11px;">
          <strong>Place of Supply State:</strong> ${overallGst.placeOfSupplyState} (State Code: ${overallGst.placeOfSupplyCode})
        </div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="text-align:center;width:28px;">#</th>
          <th>Item Description (Nature of Supply: SaaS / Software Subscription)</th>
          <th style="text-align:center;">SAC</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:center;">Unit</th>
          <th style="text-align:right;">Taxable Value</th>
          ${
            overallGst.isIntraStateUp
              ? `<th style="text-align:right;">CGST (9%)</th>
                 <th style="text-align:right;">SGST (9%)</th>`
              : `<th style="text-align:right;">IGST (18%)</th>`
          }
          <th style="text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="totals-wrap">
      <div style="flex:1;space-y:8px;">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;">
          <div style="font-size:10px;font-weight:800;color:#0984E3;text-transform:uppercase;">Total Amount in Words</div>
          <div style="font-size:11.5px;font-weight:700;color:#0f172a;margin-top:2px;font-style:italic;">
            ${numberToIndianWords(overallGst.grandTotal)}
          </div>
        </div>
        <div style="margin-top:10px;font-size:10.5px;color:#475569;line-height:1.5;">
          <div><strong>Payment Mode:</strong> ${(payload.paymentMethod || 'UPI').toUpperCase()} &nbsp;|&nbsp; <strong>Txn Ref:</strong> <span style="font-family:monospace;">${payload.transactionRef || 'VERIFIED'}</span></div>
          <div><strong>Tax Classification Note:</strong> SAC 997331 — Licensing services for the right to use computer software and databases (${
            overallGst.isIntraStateUp
              ? 'Intra-State Uttar Pradesh Supply: CGST 9% + SGST 9% = 18%'
              : 'Inter-State Supply: IGST 18%'
          }).</div>
        </div>
      </div>

      <div class="totals-box">
        <div class="totals-row">
          <span>Taxable Value (Before GST):</span>
          <strong style="font-family:monospace;">${formatCurrency(overallGst.taxableValue)}</strong>
        </div>
        ${
          payload.couponDiscount && payload.couponDiscount > 0
            ? `<div class="totals-row" style="color:#16a34a;">
                 <span>Coupon Discount ${payload.couponCode ? `(${payload.couponCode})` : ''}:</span>
                 <strong style="font-family:monospace;">-${formatCurrency(payload.couponDiscount)}</strong>
               </div>`
            : ''
        }
        ${
          overallGst.isIntraStateUp
            ? `<div class="totals-row">
                 <span>CGST @ 9% (UP Intra-State):</span>
                 <strong style="font-family:monospace;">${formatCurrency(overallGst.cgstAmount)}</strong>
               </div>
               <div class="totals-row">
                 <span>SGST @ 9% (UP Intra-State):</span>
                 <strong style="font-family:monospace;">${formatCurrency(overallGst.sgstAmount)}</strong>
               </div>`
            : `<div class="totals-row">
                 <span>IGST @ 18% (Inter-State):</span>
                 <strong style="font-family:monospace;">${formatCurrency(overallGst.igstAmount)}</strong>
               </div>`
        }
        <div class="totals-row grand-row">
          <span>TOTAL INVOICE VALUE:</span>
          <span style="font-family:monospace;">${formatCurrency(overallGst.grandTotal)}</span>
        </div>
      </div>
    </div>

    <div style="margin-top:18px;padding-top:12px;border-top:1px dashed #cbd5e1;display:flex;justify-content:space-between;align-items:flex-end;font-size:10.5px;color:#475569;">
      <div>
        <strong>Terms &amp; Declaration:</strong><br/>
        1. This is a computer-generated GST Tax Invoice issued by <strong>GOLDEN BAZAAR</strong> (GSTIN: 09MSHPK3722J1Z9).<br/>
        2. Separate from merchant retail customer sales invoices. Subject to Uttar Pradesh jurisdiction.
      </div>
      <div style="text-align:right;color:#0f172a;">
        <strong>For GOLDEN BAZAAR</strong><br/><br/>
        Authorized Signatory
      </div>
    </div>

    ${getVyaparisePdfFooterHtml()}
  </div>
</body>
</html>`;
}

/**
 * Generates a standalone printable Subscription / Add-on Payment Receipt or GOLDEN BAZAAR GST Tax Invoice PDF HTML document
 * for the Payment History page with consistent VYAPARRISE + Powered by GOLDEN BAZAAR branding.
 */
export function generateSubscriptionPaymentReceiptPdfHtml(
  payment: SubscriptionPaymentEntry,
  business: Business
): string {
  const isPaid =
    payment.status === 'paid' || payment.status === 'successful' || payment.status === 'success';

  if (isPaid) {
    const gross = Number(payment.amount) || 0;
    const taxable = Math.round((gross / 1.18) * 100) / 100;
    return generateGoldenBazaarTaxInvoicePdfHtml(
      {
        invoiceNumber:
          payment.invoiceNumber || payment.invoiceRef || payment.orderNumber || payment.id,
        orderId: payment.orderNumber || payment.id,
        invoiceDate: payment.date || payment.paidAt || new Date().toISOString(),
        paymentStatus: 'Paid',
        paymentMethod: payment.paymentMethod || 'UPI',
        transactionRef: payment.transactionId || payment.transactionRef || payment.id,
        customerName: business.ownerName || business.name,
        customerBusinessName: business.name,
        customerAddress: `${business.address}, ${business.city}, ${business.state} - ${business.pinCode}`,
        customerState: business.state,
        customerStateCode: business.stateCode,
        customerGstin: business.gstin,
        customerPhone: business.phone,
        customerEmail: business.email,
        items: [
          {
            name: payment.itemName || payment.description || 'VYAPARRISE Software Subscription',
            itemType: payment.type || payment.itemType || 'subscription_plan',
            quantity: 1,
            unit:
              (payment.type || payment.itemType) === 'subscription_plan'
                ? 'Subscription'
                : 'Add-on',
            taxableValue: taxable,
          },
        ],
      },
      business
    );
  }

  const statusColor =
    payment.status === 'refunded'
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
  <title>Payment_Status_${receiptRef}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 28px; font-size: 12px; }
    .card { border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 24px; max-width: 720px; margin: 0 auto; background: #ffffff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0984E3; padding-bottom: 14px; margin-bottom: 16px; }
    .biz-name { font-size: 18px; font-weight: 800; color: #0984E3; text-transform: uppercase; }
    .badge { background: ${statusColor}; color: #fff; font-weight: 800; padding: 4px 10px; border-radius: 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; display: inline-block; }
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
        <div class="biz-name">GOLDEN BAZAAR — VYAPARRISE</div>
        <div style="font-size:11px;color:#475569;">GSTIN: 09MSHPK3722J1Z9 | State: Uttar Pradesh (09)</div>
      </div>
      <div style="text-align:right;">
        <div class="badge">${payment.status.toUpperCase()} ACKNOWLEDGEMENT (NOT A TAX INVOICE)</div>
        <div style="margin-top:6px;font-family:monospace;font-size:11px;"><strong>Ref #:</strong> ${receiptRef}</div>
        <div style="font-size:11px;"><strong>Date:</strong> ${formatDate(paidDate, true)}</div>
      </div>
    </div>
    <table>
      <tr><td class="label">Customer Business</td><td class="val">${business.name}</td></tr>
      <tr><td class="label">Plan / Add-on</td><td class="val">${payment.itemName || payment.description} (${itemCategory})</td></tr>
      <tr><td class="label">Amount</td><td class="val">${formatCurrency(payment.amount)}</td></tr>
      <tr><td class="label">Payment Status</td><td class="val" style="color:${statusColor};text-transform:uppercase;">${payment.status} (Paid Tax Invoice is only issued on verified payment)</td></tr>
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

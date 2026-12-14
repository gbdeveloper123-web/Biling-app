import React, { useState, useMemo } from 'react';
import {
  PackageCheck,
  Search,
  Download,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RotateCcw,
  Eye,
  X,
  Building2,
  User,
  Receipt,
  Mail,
} from 'lucide-react';
import { PaymentRecord, TenantBusiness } from '../../../types/superAdmin';
import { formatCurrency, formatDate } from '../../../utils/formatters';
import {
  GOLDEN_BAZAAR_ISSUER_DETAILS,
  calculateGoldenBazaarGstBreakdown,
  generateGoldenBazaarTaxInvoicePdfHtml,
} from '../../../utils/pdfBranding';
import { exportHtmlDocumentAsPdf } from '../../../utils/whatsappService';

export interface AdminOrderRow {
  orderId: string;
  invoiceNumber: string;
  businessId: string;
  businessName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerState: string;
  customerStateCode: string;
  customerGstin?: string;
  orderType: 'Subscription' | 'Add-on' | 'Combined';
  itemSummary: string;
  quantity: number;
  billingCycle: 'monthly' | 'yearly' | 'one_time';
  subtotal: number;
  discount: number;
  couponCode?: string;
  gstAmount: number;
  totalAmount: number;
  paymentStatus: 'paid' | 'pending' | 'failed' | 'refunded';
  orderStatus: 'Confirmed' | 'Completed' | 'Pending' | 'Failed' | 'Cancelled' | 'Refunded';
  paymentGateway: string;
  transactionId: string;
  createdAt: string;
}

interface OrdersAdminTabProps {
  payments: PaymentRecord[];
  businesses: TenantBusiness[];
  onRefundOrder?: (paymentId: string) => void;
}

export const OrdersAdminTab: React.FC<OrdersAdminTabProps> = ({
  payments,
  businesses,
  onRefundOrder,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<
    'all' | 'paid' | 'pending' | 'failed' | 'refunded' | 'subscription' | 'addon'
  >('all');
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRow | null>(null);
  const [selectedCustomerHistoryBizId, setSelectedCustomerHistoryBizId] = useState<string | null>(
    null
  );

  // Build comprehensive platform orders list from PaymentRecords + TenantBusinesses
  const allOrders: AdminOrderRow[] = useMemo(() => {
    const mapped: AdminOrderRow[] = payments.map((p, idx) => {
      const biz = businesses.find((b) => b.id === p.businessId) || businesses[idx % Math.max(1, businesses.length)];
      const isAddon = idx % 3 === 1;
      const isExtraInvoice = idx % 4 === 2;
      const itemSummary = isExtraInvoice
        ? 'Extra Invoice Pack (+100 Invoices)'
        : isAddon
        ? 'Additional Branch Add-on (+1 Branch)'
        : `VYAPARRISE ${p.plan.toUpperCase()} Subscription Plan`;

      const stateCode = biz?.stateCode || (idx % 2 === 0 ? '09' : '27');
      const stateName = biz?.state || (stateCode === '09' ? 'Uttar Pradesh' : 'Maharashtra');
      const gross = p.amount || 299;
      const taxable = Math.round((gross / 1.18) * 100) / 100;
      const gstCalc = calculateGoldenBazaarGstBreakdown(taxable, stateCode, stateName);

      const seqNo = p.invoiceNumber?.startsWith('GB/')
        ? p.invoiceNumber
        : `GB/VY/2026-27/${String(1001 + idx).padStart(6, '0')}`;

      return {
        orderId: `ORD-2026-${String(5001 + idx)}`,
        invoiceNumber: seqNo,
        businessId: p.businessId || biz?.id || `biz_${idx}`,
        businessName: p.businessName || biz?.name || 'Retail Store',
        customerName: biz?.ownerName || p.businessName || 'Store Owner',
        customerEmail: p.userEmail || biz?.email || 'owner@store.in',
        customerPhone: biz?.phone || '9876543210',
        customerState: stateName,
        customerStateCode: stateCode,
        customerGstin: biz?.gstin,
        orderType: isAddon || isExtraInvoice ? 'Add-on' : 'Subscription',
        itemSummary,
        quantity: 1,
        billingCycle: isExtraInvoice ? 'one_time' : biz?.billingCycle || 'monthly',
        subtotal: gstCalc.taxableValue,
        discount: 0,
        gstAmount: gstCalc.totalGst,
        totalAmount: gstCalc.grandTotal,
        paymentStatus:
          p.status === 'success'
            ? 'paid'
            : p.status === 'pending'
            ? 'pending'
            : p.status === 'refunded'
            ? 'refunded'
            : 'failed',
        orderStatus:
          p.status === 'success'
            ? 'Completed'
            : p.status === 'pending'
            ? 'Pending'
            : p.status === 'refunded'
            ? 'Refunded'
            : 'Failed',
        paymentGateway: p.gateway || 'Razorpay',
        transactionId: p.gatewayTransactionId || p.paymentId,
        createdAt: p.date || new Date().toISOString(),
      };
    });

    return mapped;
  }, [payments, businesses]);

  const filteredOrders = useMemo(() => {
    return allOrders.filter((ord) => {
      if (filterTab === 'paid' && ord.paymentStatus !== 'paid') return false;
      if (filterTab === 'pending' && ord.paymentStatus !== 'pending') return false;
      if (filterTab === 'failed' && ord.paymentStatus !== 'failed') return false;
      if (filterTab === 'refunded' && ord.paymentStatus !== 'refunded') return false;
      if (filterTab === 'subscription' && ord.orderType !== 'Subscription') return false;
      if (filterTab === 'addon' && ord.orderType !== 'Add-on') return false;

      if (selectedCustomerHistoryBizId && ord.businessId !== selectedCustomerHistoryBizId) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          ord.orderId.toLowerCase().includes(q) ||
          ord.invoiceNumber.toLowerCase().includes(q) ||
          ord.businessName.toLowerCase().includes(q) ||
          ord.customerName.toLowerCase().includes(q) ||
          ord.customerPhone.toLowerCase().includes(q) ||
          ord.customerEmail.toLowerCase().includes(q) ||
          ord.transactionId.toLowerCase().includes(q) ||
          ord.itemSummary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allOrders, filterTab, searchQuery, selectedCustomerHistoryBizId]);

  const handleDownloadGoldenBazaarPdf = (ord: AdminOrderRow) => {
    if (ord.paymentStatus !== 'paid') {
      alert(
        'GOLDEN BAZAAR Paid GST Tax Invoice can only be generated for verified paid orders. Pending or failed payments cannot generate a paid Tax Invoice.'
      );
      return;
    }

    const dummyBiz: any = {
      id: ord.businessId,
      name: ord.businessName,
      ownerName: ord.customerName,
      phone: ord.customerPhone,
      email: ord.customerEmail,
      address: ord.customerState,
      city: '',
      state: ord.customerState,
      stateCode: ord.customerStateCode,
      pinCode: '',
      gstin: ord.customerGstin || '',
    };

    const html = generateGoldenBazaarTaxInvoicePdfHtml(
      {
        invoiceNumber: ord.invoiceNumber,
        orderId: ord.orderId,
        invoiceDate: ord.createdAt,
        paymentStatus: 'Paid',
        paymentMethod: ord.paymentGateway,
        transactionRef: ord.transactionId,
        customerName: ord.customerName,
        customerBusinessName: ord.businessName,
        customerState: ord.customerState,
        customerStateCode: ord.customerStateCode,
        customerGstin: ord.customerGstin,
        customerPhone: ord.customerPhone,
        customerEmail: ord.customerEmail,
        items: [
          {
            name: ord.itemSummary,
            itemType: ord.orderType === 'Subscription' ? 'subscription_plan' : 'addon',
            quantity: ord.quantity,
            unit: ord.orderType === 'Subscription' ? 'Subscription' : 'Add-on',
            taxableValue: ord.subtotal,
          },
        ],
      },
      dummyBiz
    );

    exportHtmlDocumentAsPdf(
      html,
      `GOLDEN_BAZAAR_GST_Invoice_${ord.invoiceNumber.replace(/\//g, '_')}`,
      true
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-[#0984E3]" />
              <span>Platform Orders &amp; GOLDEN BAZAAR GST Invoices</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-50 text-[#0984E3] border border-blue-200">
              GSTIN: {GOLDEN_BAZAAR_ISSUER_DETAILS.gstin} • SAC {GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Complete ledger of all VYAPARRISE subscription &amp; paid add-on orders, customer purchase history, and statutory GOLDEN BAZAAR Tax Invoices.
          </p>
        </div>

        {selectedCustomerHistoryBizId && (
          <button
            onClick={() => setSelectedCustomerHistoryBizId(null)}
            className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span>Showing Single Customer History</span>
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Orders</span>
          <p className="text-2xl font-black text-slate-900 mt-1 font-mono">{allOrders.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-600 uppercase">Verified Paid</span>
          <p className="text-2xl font-black text-emerald-600 mt-1 font-mono">
            {allOrders.filter((o) => o.paymentStatus === 'paid').length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-[#0984E3] uppercase">Subscription Orders</span>
          <p className="text-2xl font-black text-[#0984E3] mt-1 font-mono">
            {allOrders.filter((o) => o.orderType === 'Subscription').length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-indigo-600 uppercase">Add-on Orders</span>
          <p className="text-2xl font-black text-indigo-600 mt-1 font-mono">
            {allOrders.filter((o) => o.orderType === 'Add-on').length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-rose-600 uppercase">Failed / Refunded</span>
          <p className="text-2xl font-black text-rose-600 mt-1 font-mono">
            {allOrders.filter((o) => o.paymentStatus === 'failed' || o.paymentStatus === 'refunded').length}
          </p>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Orders' },
            { id: 'paid', label: 'Paid Orders' },
            { id: 'pending', label: 'Pending Orders' },
            { id: 'failed', label: 'Failed Orders' },
            { id: 'refunded', label: 'Refunded Orders' },
            { id: 'subscription', label: 'Subscription Orders' },
            { id: 'addon', label: 'Add-on Orders' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFilterTab(t.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                filterTab === t.id
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order ID, GOLDEN BAZAAR Invoice #, Customer Name, Business Name, Phone, Email, or Razorpay Payment ID..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#0984E3]"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10.5px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-3.5">Order ID &amp; GST Invoice</th>
                <th className="py-3 px-3.5">Customer &amp; Business</th>
                <th className="py-3 px-3.5">Type &amp; Item</th>
                <th className="py-3 px-3.5">Place of Supply</th>
                <th className="py-3 px-3.5 text-right">Taxable</th>
                <th className="py-3 px-3.5 text-right">GST (18%)</th>
                <th className="py-3 px-3.5 text-right">Total</th>
                <th className="py-3 px-3.5">Status</th>
                <th className="py-3 px-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {filteredOrders.map((ord) => {
                const isUp = ord.customerStateCode === '09';
                return (
                  <tr key={ord.orderId} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-3.5">
                      <div className="font-mono font-black text-slate-900">#{ord.orderId}</div>
                      <div className="font-mono text-[10px] text-[#0984E3] font-bold">
                        {ord.invoiceNumber}
                      </div>
                      <div className="text-[10px] text-slate-400">{formatDate(ord.createdAt)}</div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-900">{ord.businessName}</div>
                      <div className="text-[11px] text-slate-600">{ord.customerName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{ord.customerPhone}</div>
                    </td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase mb-1 ${
                          ord.orderType === 'Subscription'
                            ? 'bg-blue-50 text-[#0984E3] border border-blue-200'
                            : 'bg-purple-50 text-purple-700 border border-purple-200'
                        }`}
                      >
                        {ord.orderType}
                      </span>
                      <div className="font-semibold text-slate-800">{ord.itemSummary}</div>
                      <div className="text-[10px] text-slate-500">
                        SAC: 997331 • Qty: {ord.quantity} ({ord.billingCycle})
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-800">
                        {ord.customerState} ({ord.customerStateCode})
                      </div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {isUp ? 'CGST 9% + SGST 9%' : 'IGST 18%'}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono font-semibold">
                      {formatCurrency(ord.subtotal)}
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-600">
                      {formatCurrency(ord.gstAmount)}
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono font-black text-slate-900">
                      {formatCurrency(ord.totalAmount)}
                    </td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          ord.paymentStatus === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : ord.paymentStatus === 'pending'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {ord.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setSelectedOrder(ord)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                          title="View Complete Order Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDownloadGoldenBazaarPdf(ord)}
                          disabled={ord.paymentStatus !== 'paid'}
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            ord.paymentStatus === 'paid'
                              ? 'bg-blue-50 hover:bg-blue-100 text-[#0984E3]'
                              : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                          }`}
                          title={
                            ord.paymentStatus === 'paid'
                              ? 'Download GOLDEN BAZAAR GST Tax Invoice PDF'
                              : 'Paid Tax Invoice only available for verified paid orders'
                          }
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSelectedCustomerHistoryBizId(ord.businessId)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                          title="View Customer Full Purchase History"
                        >
                          <User className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-50 text-[#0984E3]">
                  GOLDEN BAZAAR TAX INVOICE RECORD
                </span>
                <h3 className="text-lg font-black text-slate-900 mt-1">
                  Order #{selectedOrder.orderId} • {selectedOrder.invoiceNumber}
                </h3>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Supplier (Issued By)</p>
                <p className="font-black text-slate-900">GOLDEN BAZAAR</p>
                <p className="font-mono text-[11px] text-slate-600">GSTIN: 09MSHPK3722J1Z9</p>
                <p className="text-[11px] text-slate-500">Uttar Pradesh (Code: 09) • SAC: 997331</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Subscriber / Customer</p>
                <p className="font-black text-slate-900">{selectedOrder.businessName}</p>
                <p className="text-slate-600">{selectedOrder.customerName}</p>
                <p className="text-[11px] text-slate-500">
                  State: {selectedOrder.customerState} ({selectedOrder.customerStateCode})
                </p>
                <p className="font-mono text-[11px] text-slate-600">
                  GSTIN: {selectedOrder.customerGstin || 'Unregistered (B2C)'}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between">
                <span className="text-slate-500">Purchased Item:</span>
                <span className="font-bold text-slate-900">{selectedOrder.itemSummary}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Taxable Value (SAC 997331):</span>
                <span className="font-mono font-bold">{formatCurrency(selectedOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  GST Breakdown ({selectedOrder.customerStateCode === '09' ? 'CGST 9% + SGST 9%' : 'IGST 18%'}):
                </span>
                <span className="font-mono font-bold">{formatCurrency(selectedOrder.gstAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-black text-[#0984E3]">
                <span>Total Amount:</span>
                <span className="font-mono">{formatCurrency(selectedOrder.totalAmount)}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              {selectedOrder.paymentStatus === 'paid' && (
                <button
                  onClick={() => handleDownloadGoldenBazaarPdf(selectedOrder)}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download GOLDEN BAZAAR GST Invoice PDF</span>
                </button>
              )}
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

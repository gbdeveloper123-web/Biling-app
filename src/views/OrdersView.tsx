import React, { useState, useEffect, useMemo } from 'react';
import {
  PackageCheck,
  Search,
  ArrowLeft,
  Download,
  CheckCircle2,
  CreditCard,
  Tag,
  Copy,
  Check,
  ShoppingCart,
  Building2,
  FileText,
  ChevronRight,
  ChevronLeft,
  Crown,
  Layers,
  Calendar,
  Receipt,
  Gift,
  MessageSquare,
  LifeBuoy,
  Eye,
  X,
  Mail,
  RotateCcw,
  XCircle,
  RefreshCw,
  AlertCircle,
  Clock,
  Truck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { CouponOffer } from '../types/superAdmin';
import {
  PlatformOrderRecord,
  fetchLivePlatformCoupons,
  getStoredOrders,
  saveOrderToHistory,
  getSelectedOrderForView,
  setSelectedOrderForView,
  recordPromoBannerClick,
  recordPromoBannerImpression,
  AUTO_APPLY_COUPON_KEY,
} from '../utils/ordersAndOffersEngine';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  GOLDEN_BAZAAR_ISSUER_DETAILS,
  calculateGoldenBazaarGstBreakdown,
  generateGoldenBazaarTaxInvoicePdfHtml,
} from '../utils/pdfBranding';
import { exportHtmlDocumentAsPdf } from '../utils/whatsappService';

const ORDER_STATUS_FILTERS = [
  'all',
  'Processing',
  'Confirmed',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
] as const;

type OrderStatusFilterType = (typeof ORDER_STATUS_FILTERS)[number];

export const OrdersView: React.FC = () => {
  const { business, authUser, setActiveView } = useShop();

  const [activeSubPage, setActiveSubPage] = useState<'orders' | 'history'>('orders');
  const [orders, setOrders] = useState<PlatformOrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() =>
    getSelectedOrderForView()
  );
  const [coupons, setCoupons] = useState<CouponOffer[]>([]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Search, Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilterType>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 6;

  // Modals & Action States
  const [supportModalOrder, setSupportModalOrder] = useState<PlatformOrderRecord | null>(null);
  const [actionModal, setActionModal] = useState<{
    order: PlatformOrderRecord;
    action: 'cancel' | 'return';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [processingAction, setProcessingAction] = useState(false);
  const [emailStatusMsg, setEmailStatusMsg] = useState<string | null>(null);

  const loadOrdersAndOffers = async () => {
    setLoadingOrders(true);
    setLoadError(null);
    try {
      const liveCoupons = await fetchLivePlatformCoupons(business.plan);
      const todayIso = new Date().toISOString().slice(0, 10);
      const eligibleCoupons = liveCoupons.filter((c) => {
        if (!c.active || c.archived) return false;
        if (c.startDate && c.startDate > todayIso) return false;
        if (c.expiryDate && c.expiryDate < todayIso) return false;
        return true;
      });
      setCoupons(eligibleCoupons);

      let stored = getStoredOrders(business.id, business.name);

      try {
        const res = await fetch(
          `/api/subscription/summary?businessId=${encodeURIComponent(business.id)}`,
          {
            headers: { 'x-business-id': business.id },
          }
        );
        if (res.ok) {
          const data = await res.json();
          const serverHistory = Array.isArray(data.paymentHistory) ? data.paymentHistory : [];
          for (const rec of serverHistory) {
            const exists = stored.some(
              (o) =>
                o.orderId === rec.orderId ||
                o.invoiceNumber === rec.invoiceNumber ||
                o.transactionRef === rec.transactionId
            );
            if (!exists) {
              const createdIso = rec.createdAt || new Date().toISOString();
              const expiryIso =
                rec.renewsAt ||
                new Date(
                  new Date(createdIso).getTime() +
                    (rec.billingCycle === 'yearly' ? 365 : 30) * 86400000
                ).toISOString();

              const mappedOrder: PlatformOrderRecord = {
                orderId:
                  rec.orderId || `ORD-${String(rec.id || Date.now()).slice(-6).toUpperCase()}`,
                invoiceNumber: rec.invoiceNumber || `INV-SUB-${Date.now().toString().slice(-5)}`,
                businessId: business.id,
                businessName: business.name,
                customerName: authUser?.name || business.ownerName || business.name,
                customerEmail: authUser?.email || business.email || 'owner@vyaparrise.in',
                customerPhone: authUser?.phone || business.phone || '+91 9876543210',
                customerGstin: business.gstin || '',
                billingAddress: `${business.address || ''}, ${business.city || ''}, ${
                  business.state || ''
                }`.replace(/^,\s*|,\s*$/g, ''),
                createdAt: createdIso,
                expiryDate: expiryIso,
                status: 'Delivered',
                paymentStatus: 'Paid',
                paymentMethod: (rec.paymentMethod || 'UPI').toUpperCase(),
                transactionRef: rec.transactionId || `TXN_${Date.now()}`,
                subtotal: rec.subtotal || Math.round((rec.amount || 0) / 1.18),
                gstAmount:
                  rec.gstAmount ||
                  Math.max(0, (rec.amount || 0) - Math.round((rec.amount || 0) / 1.18)),
                originalGrandTotal: rec.amount || 0,
                couponDiscount: 0,
                grandTotal: rec.amount || 0,
                items:
                  Array.isArray(rec.items) && rec.items.length > 0
                    ? rec.items
                    : [
                        {
                          id: `item_${rec.id || 'plan'}`,
                          category: rec.type || 'subscription_plan',
                          itemId: rec.planId || 'professional',
                          name: rec.planName || 'VyaparRise Subscription & Add-on',
                          description: `${rec.billingCycle || 'Monthly'} subscription activation`,
                          price: rec.amount || 299,
                          unitPrice: rec.amount || 299,
                          quantity: 1,
                          billingPeriod: rec.billingCycle || 'monthly',
                          addedAt: createdIso,
                        } as any,
                      ],
                timeline: [
                  {
                    step: 'Order Placed',
                    description: 'Your order was placed and registered in VYAPARRISE.',
                    timestamp: createdIso,
                    completed: true,
                  },
                  {
                    step: 'Confirmed',
                    description: `Payment verified via ${(rec.paymentMethod || 'UPI').toUpperCase()} (${
                      rec.transactionId || 'Gateway'
                    }).`,
                    timestamp: createdIso,
                    completed: true,
                  },
                  {
                    step: 'Delivered',
                    description:
                      'Subscription / Add-on entitlements and GST Tax Invoice delivered to account.',
                    timestamp: createdIso,
                    completed: true,
                  },
                ],
              };
              stored = saveOrderToHistory(business.id, mappedOrder);
            }
          }
        }
      } catch {
        // Fallback to local stored orders
      }

      setOrders(stored);
      const targetOrder = getSelectedOrderForView();
      if (targetOrder && stored.some((o) => o.orderId === targetOrder)) {
        setSelectedOrderId(targetOrder);
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load orders. Please retry.');
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    loadOrdersAndOffers();

    const handleCouponsUpdate = () => {
      fetchLivePlatformCoupons(business.plan).then((list) =>
        setCoupons(list.filter((c) => c.active && !c.archived))
      );
    };
    const handleOrdersUpdate = () => {
      setOrders(getStoredOrders(business.id, business.name));
    };

    window.addEventListener('vyapar_coupons_updated', handleCouponsUpdate);
    window.addEventListener('vyapar_orders_updated', handleOrdersUpdate);
    return () => {
      window.removeEventListener('vyapar_coupons_updated', handleCouponsUpdate);
      window.removeEventListener('vyapar_orders_updated', handleOrdersUpdate);
    };
  }, [business.id, business.plan]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.orderId === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const currentBanner = coupons[activeSlide] || coupons[0];

  // Record a real promotional banner impression ONLY when the banner is actually rendered inside Order Details
  useEffect(() => {
    if (selectedOrder && currentBanner?.id) {
      recordPromoBannerImpression(currentBanner.id);
    }
  }, [selectedOrder?.orderId, currentBanner?.id]);

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (statusFilter !== 'all') {
        if (
          statusFilter === 'Refunded' &&
          ord.status !== 'Refunded' &&
          ord.paymentStatus !== 'Refunded'
        ) {
          return false;
        } else if (
          statusFilter === 'Delivered' &&
          ord.status !== 'Delivered' &&
          ord.status !== 'Completed'
        ) {
          return false;
        } else if (
          statusFilter !== 'Refunded' &&
          statusFilter !== 'Delivered' &&
          ord.status !== statusFilter
        ) {
          return false;
        }
      }
      if (dateFrom) {
        const ordTime = new Date(ord.createdAt).getTime();
        const fromTime = new Date(dateFrom).getTime();
        if (ordTime < fromTime) return false;
      }
      if (dateTo) {
        const ordTime = new Date(ord.createdAt).getTime();
        const toTime = new Date(dateTo).getTime() + 86400000;
        if (ordTime > toTime) return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        ord.orderId.toLowerCase().includes(q) ||
        ord.invoiceNumber.toLowerCase().includes(q) ||
        ord.items.some((i) => i.name.toLowerCase().includes(q)) ||
        (ord.couponCode && ord.couponCode.toLowerCase().includes(q))
      );
    });
  }, [orders, searchQuery, statusFilter, dateFrom, dateTo]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, dateFrom, dateTo, activeSubPage]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, currentPage]);

  const handleCopyCoupon = (code: string, couponId?: string) => {
    if (couponId) recordPromoBannerClick(couponId);
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleApplyOfferInCart = (cpn: CouponOffer) => {
    recordPromoBannerClick(cpn.id);
    try {
      localStorage.setItem(AUTO_APPLY_COUPON_KEY, cpn.code);
    } catch {
      // ignore
    }
    const dest = cpn.destinationPage || 'cart';
    setActiveView(dest === 'subscription' ? 'subscription' : 'cart');
  };

  const handleSelectOrder = (orderId: string | null) => {
    setSelectedOrderId(orderId);
    setSelectedOrderForView(orderId);
  };

  const handleOrderCancelOrReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    setProcessingAction(true);
    try {
      const res = await fetch('/api/orders/status-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: actionModal.order.orderId,
          businessId: business.id,
          action: actionModal.action,
          reason: actionReason.trim() || `Customer requested ${actionModal.action}`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const updatedOrder: PlatformOrderRecord = {
          ...actionModal.order,
          status: data.newStatus,
          paymentStatus:
            actionModal.action === 'return'
              ? 'Refunded'
              : actionModal.order.paymentStatus,
          timeline: [
            ...(actionModal.order.timeline || []),
            data.timelineEvent,
          ],
        };
        const updatedList = saveOrderToHistory(business.id, updatedOrder);
        setOrders(updatedList);
        setActionModal(null);
        setActionReason('');
      }
    } catch {
      // ignore
    } finally {
      setProcessingAction(false);
    }
  };

  const handleDownloadOrderTextDocument = (
    order: PlatformOrderRecord,
    docType: 'gst_invoice' | 'payment_receipt'
  ) => {
    if (docType === 'gst_invoice') {
      const isPaid =
        order.paymentStatus === 'Paid' ||
        order.status === 'Confirmed' ||
        order.status === 'Delivered' ||
        order.status === 'Completed';
      if (!isPaid) {
        setEmailStatusMsg(
          'GOLDEN BAZAAR GST Tax Invoice is only generated after verified payment.'
        );
        return;
      }

      const html = generateGoldenBazaarTaxInvoicePdfHtml(
        {
          invoiceNumber: order.invoiceNumber,
          orderId: order.orderId,
          invoiceDate: order.createdAt,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          transactionRef: order.transactionRef,
          customerName: order.customerName || business.ownerName,
          customerBusinessName: order.businessName || business.name,
          customerAddress:
            order.billingAddress ||
            `${business.address}, ${business.city}, ${business.state} - ${business.pinCode}`,
          customerState: business.state,
          customerStateCode: business.stateCode,
          customerGstin: order.customerGstin || business.gstin,
          customerPhone: order.customerPhone || business.phone,
          customerEmail: order.customerEmail || business.email,
          couponCode: order.couponCode,
          couponDiscount: order.couponDiscount,
          items: order.items.map((it) => ({
            name: it.name,
            itemType: it.itemType,
            quantity: it.quantity || 1,
            unit:
              it.itemType === 'subscription_plan'
                ? 'Subscription'
                : it.name.toLowerCase().includes('invoice')
                ? 'Pack (+100 Invoices)'
                : 'Add-on',
            taxableValue: Math.max(
              0,
              (it.unitPrice || it.price || 0) * (it.quantity || 1) -
                (order.couponDiscount || 0) / Math.max(1, order.items.length)
            ),
          })),
        },
        business
      );

      exportHtmlDocumentAsPdf(
        html,
        `GOLDEN_BAZAAR_GST_Invoice_${order.invoiceNumber.replace(/[^0-9A-Za-z_-]/g, '_')}`,
        true
      );
      return;
    }

    const itemsBlock = order.items
      .map(
        (it, idx) =>
          `${idx + 1}. ${it.name} | SAC: 997331 | Qty: ${it.quantity || 1} | Cycle: ${
            it.billingPeriod || 'monthly'
          } | Amount: ₹${(it.unitPrice || it.price || 0) * (it.quantity || 1)}`
      )
      .join('\n');

    const gstBreak = calculateGoldenBazaarGstBreakdown(
      Math.max(0, order.subtotal - (order.couponDiscount || 0)),
      business.stateCode,
      business.state
    );

    const content = `=============================================================
GOLDEN BAZAAR — VYAPARRISE SUBSCRIPTION PAYMENT RECEIPT
Supplier GSTIN : ${GOLDEN_BAZAAR_ISSUER_DETAILS.gstin} | State: Uttar Pradesh (09)
Nature of Supply: ${GOLDEN_BAZAAR_ISSUER_DETAILS.natureOfSupply} | SAC: ${GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode}
=============================================================
Order ID          : #${order.orderId}
Invoice Number    : ${order.invoiceNumber}
Order Date        : ${formatDate(order.createdAt, true)}
Payment Status    : ${order.paymentStatus.toUpperCase()} (${order.paymentMethod})
Transaction Ref   : ${order.transactionRef}
-------------------------------------------------------------
BILLED TO (SUBSCRIBER):
Business Name     : ${order.businessName || business.name}
Customer Name     : ${order.customerName}
Place of Supply   : ${gstBreak.placeOfSupplyState} (State Code: ${gstBreak.placeOfSupplyCode})
GSTIN             : ${order.customerGstin || business.gstin || 'Unregistered (B2C)'}
-------------------------------------------------------------
PURCHASED PLANS & ADD-ONS:
${itemsBlock}
-------------------------------------------------------------
Taxable Value     : ₹${gstBreak.taxableValue.toFixed(2)}
${
  gstBreak.isIntraStateUp
    ? `CGST (9%)         : ₹${gstBreak.cgstAmount.toFixed(2)}\nSGST (9%)         : ₹${gstBreak.sgstAmount.toFixed(2)}`
    : `IGST (18%)        : ₹${gstBreak.igstAmount.toFixed(2)}`
}
TOTAL AMOUNT PAID : ₹${gstBreak.grandTotal.toFixed(2)}
=============================================================
Issued by GOLDEN BAZAAR • Powered by VYAPARRISE
=============================================================`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GOLDEN_BAZAAR_Receipt_${order.orderId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEmailGoldenBazaarInvoice = async (order: PlatformOrderRecord) => {
    const gstBreak = calculateGoldenBazaarGstBreakdown(
      Math.max(0, order.subtotal - (order.couponDiscount || 0)),
      business.stateCode,
      business.state
    );
    try {
      await fetch('/api/subscription/email-golden-bazaar-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: order.customerEmail || business.email,
          invoiceNumber: order.invoiceNumber,
          orderNumber: order.orderId,
          customerBusinessName: order.businessName || business.name,
          totalPaidAmount: gstBreak.grandTotal,
          paymentStatus: order.paymentStatus.toLowerCase(),
        }),
      });
    } catch {
      // fallback
    }
    setEmailStatusMsg(
      `GOLDEN BAZAAR GST Tax Invoice ${order.invoiceNumber} dispatched to ${
        order.customerEmail || business.email
      }!`
    );
    setTimeout(() => setEmailStatusMsg(null), 4500);
  };

  // Build real tracking steps from order status & recorded timeline
  const getOrderTrackingSteps = (order: PlatformOrderRecord) => {
    const canonicalSteps = [
      'Order Placed',
      'Confirmed',
      'Packed',
      'Shipped',
      'Out for Delivery',
      'Delivered',
    ];
    const statusIndexMap: Record<string, number> = {
      Processing: 0,
      Confirmed: 1,
      Packed: 2,
      Shipped: 3,
      'Out for Delivery': 4,
      Delivered: 5,
      Completed: 5,
      Cancelled: 1,
      Returned: 5,
      Refunded: 5,
    };
    const activeIdx = statusIndexMap[order.status] ?? 1;

    return canonicalSteps.map((stepName, index) => {
      const completed = index <= activeIdx && order.status !== 'Cancelled';
      return {
        step: stepName,
        completed,
        current: index === activeIdx,
        timestamp: completed ? order.createdAt : undefined,
      };
    });
  };

  return (
    <div className="vy-view-container space-y-5">
      {/* ===================================================================== */}
      {/* PAGE HEADER & SUB-PAGE NAVIGATION (Orders | Order History | Details)  */}
      {/* ===================================================================== */}
      <div className="bg-white dark:bg-[#182026] p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-[#2A3642] shadow-xs print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            {selectedOrder ? (
              <button
                type="button"
                onClick={() => handleSelectOrder(null)}
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#202B33] text-slate-700 dark:text-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
                title="Back to My Orders"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0984E3] to-[#00CEC9] text-white flex items-center justify-center shadow-sm shrink-0">
                <PackageCheck className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {selectedOrder ? `Order Reference • #${selectedOrder.orderId}` : 'My Orders'}
                </h1>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {selectedOrder
                  ? `Placed on ${formatDate(selectedOrder.createdAt)} • Official GST Invoice ${selectedOrder.invoiceNumber}`
                  : 'Track your orders, view order history, and download GOLDEN BAZAAR GST Tax Invoices.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!selectedOrder && (
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setActiveSubPage('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    activeSubPage === 'orders'
                      ? 'bg-[#0984E3] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Orders ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubPage('history')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    activeSubPage === 'history'
                      ? 'bg-[#0984E3] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Order History
                </button>
              </div>
            )}

            {selectedOrder && (
              <button
                type="button"
                onClick={() => handleSelectOrder(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#202B33] text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
              >
                Back to All Orders
              </button>
            )}

            <button
              type="button"
              onClick={loadOrdersAndOffers}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
              title="Refresh Orders"
            >
              <RefreshCw className={`w-4 h-4 ${loadingOrders ? 'animate-spin text-[#0984E3]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setActiveView('cart')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>View Cart</span>
            </button>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* B. SEPARATE ORDER DETAILS PAGE (WHEN AN ORDER IS SELECTED)            */}
      {/* ===================================================================== */}
      {selectedOrder ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            {/* C. COMPACT PROMOTIONAL STRIP INSIDE ORDER DETAILS ONLY */}
            {currentBanner && (
              <div className="rounded-2xl bg-gradient-to-r from-[#1E272E] via-[#0B2545] to-[#0984E3] text-white border border-cyan-400/30 p-3 sm:p-3.5 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 print:hidden">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {currentBanner.bannerImageUrl && (
                    <img
                      src={currentBanner.bannerImageUrl}
                      alt={currentBanner.code}
                      className="w-20 h-12 sm:w-24 sm:h-14 rounded-xl object-cover shrink-0 border border-white/25"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-black text-white truncate">
                      {currentBanner.bannerTitle || `${currentBanner.code} Special Offer`}
                    </p>
                    <p className="text-[11px] text-cyan-200 font-semibold truncate">
                      {currentBanner.discountType === 'fixed'
                        ? `Fixed Discount: Flat ₹${currentBanner.discountValue} OFF`
                        : `Percentage Discount: ${currentBanner.discountValue}% OFF`}{' '}
                      • Min Order ₹{currentBanner.minAmount || 0}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <span className="px-3 py-1.5 rounded-xl bg-black/35 border border-amber-400/40 font-mono text-xs font-black tracking-wider text-amber-300">
                    {currentBanner.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleApplyOfferInCart(currentBanner)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#00CEC9] hover:brightness-105 text-slate-950 text-xs font-black transition cursor-pointer"
                  >
                    Apply Coupon
                  </button>
                </div>
              </div>
            )}

            {/* 1. Order Reference Summary Card */}
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Order Reference Number
                  </p>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono mt-0.5">
                    #{selectedOrder.orderId}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Order Date: {formatDate(selectedOrder.createdAt, true)} • Invoice:{' '}
                    <span className="font-mono font-bold">{selectedOrder.invoiceNumber}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                      selectedOrder.status === 'Cancelled'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : selectedOrder.status === 'Returned' || selectedOrder.status === 'Refunded'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {selectedOrder.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200/60 dark:border-slate-700/60">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Payment Method</p>
                  <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#0984E3]" />
                    {selectedOrder.paymentMethod}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200/60 dark:border-slate-700/60">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Payment Status</p>
                  <p className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {selectedOrder.paymentStatus}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200/60 dark:border-slate-700/60">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Quantity</p>
                  <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-0.5 font-mono">
                    {selectedOrder.items.reduce((acc, it) => acc + (it.quantity || 1), 0)} Unit(s)
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/40">
                  <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Total Amount (Incl. GST)
                  </p>
                  <p className="text-sm sm:text-base font-black text-emerald-700 dark:text-emerald-300 mt-0.5 font-mono">
                    {formatCurrency(selectedOrder.grandTotal)}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Product Information & Quantity Breakdown */}
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  Ordered Products &amp; Services ({selectedOrder.items.length})
                </h3>
                {selectedOrder.couponCode && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[11px] font-bold">
                    <Tag className="w-3 h-3" /> Coupon {selectedOrder.couponCode} (-
                    {formatCurrency(selectedOrder.couponDiscount)})
                  </span>
                )}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedOrder.items.map((item, idx) => {
                  const itemType = String(
                    (item as any).itemType ||
                      (item as any).type ||
                      (item as any).category ||
                      'subscription_plan'
                  );
                  const itemQty = item.quantity || 1;
                  const itemUnit = item.unitPrice || item.price || 0;
                  const itemCycle =
                    (item as any).billingCycle || item.billingPeriod || 'monthly';
                  return (
                    <div
                      key={item.id || idx}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/50 flex items-center justify-center text-[#0984E3] shrink-0">
                          {itemType === 'subscription_plan' ? (
                            <Crown className="w-6 h-6 text-amber-500" />
                          ) : itemType.includes('whatsapp') ? (
                            <MessageSquare className="w-6 h-6 text-emerald-500" />
                          ) : itemType.includes('addon') ? (
                            <Layers className="w-6 h-6 text-[#0984E3]" />
                          ) : (
                            <FileText className="w-6 h-6 text-emerald-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-slate-900 dark:text-white">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Quantity: <strong>{itemQty}</strong> • Billing Period:{' '}
                            <span className="capitalize font-semibold">{itemCycle}</span> • Unit
                            Price: {formatCurrency(itemUnit)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-slate-900 dark:text-white font-mono">
                          {formatCurrency(itemUnit * itemQty)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Real Order Tracking Progress Timeline */}
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#0984E3]" />
                  <span>Order Tracking Timeline</span>
                </h3>
                <span className="text-xs font-bold text-slate-500">
                  Current Status: <strong className="text-[#0984E3]">{selectedOrder.status}</strong>
                </span>
              </div>

              {/* 6-Stage Horizontal / Responsive Progress Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-1">
                {getOrderTrackingSteps(selectedOrder).map((st, idx) => (
                  <div
                    key={st.step}
                    className={`p-2.5 rounded-xl border text-center space-y-1 transition ${
                      st.completed
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full mx-auto flex items-center justify-center text-[11px] font-black ${
                        st.completed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                      }`}
                    >
                      {st.completed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </div>
                    <p className="text-[11px] font-extrabold leading-tight">{st.step}</p>
                  </div>
                ))}
              </div>

              {/* Recorded Backend Events */}
              {Array.isArray(selectedOrder.timeline) && selectedOrder.timeline.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  {selectedOrder.timeline.map((tl, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-xs">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {tl.step}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDate(tl.timestamp)}
                          </span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                          {tl.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Price Breakdown, GST Details, Delivery Address, Invoice & Return/Cancel Actions */}
          <div className="lg:col-span-4 space-y-5">
            {(() => {
              const netTaxable = Math.max(
                0,
                selectedOrder.subtotal - (selectedOrder.couponDiscount || 0)
              );
              const gbGst = calculateGoldenBazaarGstBreakdown(
                netTaxable,
                business.stateCode,
                business.state
              );
              return (
                <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-5 shadow-xs space-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                    <span className="inline-block px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#0984E3] text-[10px] font-black uppercase tracking-wider mb-1">
                      Price &amp; GST Breakdown
                    </span>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      GOLDEN BAZAAR — GST Tax Invoice
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                      GSTIN: <strong>09MSHPK3722J1Z9</strong> • SAC: <strong>997331</strong>
                    </p>
                  </div>

                  {emailStatusMsg && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                      {emailStatusMsg}
                    </div>
                  )}

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Subtotal</span>
                      <span className="font-bold font-mono">
                        {formatCurrency(selectedOrder.subtotal)}
                      </span>
                    </div>
                    {selectedOrder.couponDiscount > 0 && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                        <span>Applied Coupon ({selectedOrder.couponCode})</span>
                        <span className="font-mono">
                          -{formatCurrency(selectedOrder.couponDiscount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-700 dark:text-slate-200 font-semibold pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span>Taxable Amount</span>
                      <span className="font-bold font-mono">
                        {formatCurrency(gbGst.taxableValue)}
                      </span>
                    </div>
                    {gbGst.isIntraStateUp ? (
                      <>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>CGST (9% Intra-State)</span>
                          <span className="font-bold font-mono">
                            {formatCurrency(gbGst.cgstAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>SGST (9% Intra-State)</span>
                          <span className="font-bold font-mono">
                            {formatCurrency(gbGst.sgstAmount)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>IGST (18% Inter-State)</span>
                        <span className="font-bold font-mono">
                          {formatCurrency(gbGst.igstAmount)}
                        </span>
                      </div>
                    )}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                      <span className="text-sm font-black text-slate-900 dark:text-white">
                        Total Amount
                      </span>
                      <span className="text-lg font-black text-[#0984E3] dark:text-[#00CEC9] font-mono">
                        {formatCurrency(gbGst.grandTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Invoice Download & Return/Cancellation Actions */}
                  <div className="pt-2 space-y-2 print:hidden">
                    <button
                      type="button"
                      onClick={() => handleDownloadOrderTextDocument(selectedOrder, 'gst_invoice')}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-black text-xs shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download GST Invoice (PDF)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEmailGoldenBazaarInvoice(selectedOrder)}
                      className="w-full py-2 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>Email GST Invoice</span>
                    </button>

                    {selectedOrder.status !== 'Cancelled' &&
                      selectedOrder.status !== 'Returned' &&
                      selectedOrder.status !== 'Refunded' && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setActionModal({ order: selectedOrder, action: 'return' })
                            }
                            className="py-2 px-3 rounded-xl border border-amber-300 bg-amber-50/70 hover:bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Request Return</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActionModal({ order: selectedOrder, action: 'cancel' })
                            }
                            className="py-2 px-3 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancel Order</span>
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              );
            })()}

            {/* Delivery & Billing Address Card */}
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-5 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0984E3]" />
                <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                  Delivery &amp; Billing Address
                </h3>
              </div>
              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <p className="font-black text-slate-900 dark:text-white text-sm">
                  {selectedOrder.businessName || business.name}
                </p>
                <p>{selectedOrder.customerName}</p>
                <p>
                  {selectedOrder.billingAddress ||
                    `${business.address}, ${business.city}, ${business.state} - ${business.pinCode}`}
                </p>
                <p className="text-slate-500">
                  {selectedOrder.customerPhone} • {selectedOrder.customerEmail}
                </p>
                <p className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 pt-1">
                  GSTIN: {selectedOrder.customerGstin || business.gstin || 'Unregistered (B2C)'}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =================================================================== */
        /* A. MAIN MY ORDERS LIST & D. ORDER HISTORY VIEW                      */
        /* (Zero large promotional banner carousel or outer offers grid)       */
        /* =================================================================== */
        <div className="space-y-4">
          {/* Search & Filter Controls */}
          <div className="bg-white dark:bg-[#182026] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="relative lg:col-span-6">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Order ID (#ORD-...), Product Name, or Invoice Number..."
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                />
              </div>

              <div className="lg:col-span-6 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs flex-1 sm:flex-initial">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full sm:w-auto px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#202B33] text-xs"
                    title="From Date"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full sm:w-auto px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#202B33] text-xs"
                    title="To Date"
                  />
                </div>

                {(searchQuery || statusFilter !== 'all' || dateFrom || dateTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setDateFrom('');
                      setDateTo('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Status Filter Chips (Responsive Scrollable / Dropdown on Mobile) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {ORDER_STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#0984E3] text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-[#202B33] text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {st === 'all' ? 'All Orders' : st}
                </button>
              ))}
            </div>
          </div>

          {/* Loading Skeleton / Error State / Empty State / Order List */}
          {loadingOrders ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="p-5 rounded-2xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] animate-pulse space-y-3"
                >
                  <div className="h-4 w-1/3 bg-slate-200 dark:bg-slate-700 rounded" />
                  <div className="h-5 w-2/3 bg-slate-200 dark:bg-slate-700 rounded" />
                  <div className="h-8 w-full bg-slate-100 dark:bg-slate-800 rounded-xl" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-rose-200 p-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
              <p className="text-sm font-black text-slate-900 dark:text-white">{loadError}</p>
              <button
                type="button"
                onClick={loadOrdersAndOffers}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
              >
                Retry Loading Orders
              </button>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-10 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] flex items-center justify-center mx-auto">
                <PackageCheck className="w-7 h-7" />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                No Orders Matching Your Filter
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                When you place an order for a Subscription Plan, Branch Add-on, or Invoice Pack, it
                will appear here with real-time order tracking and GST Tax Invoice download.
              </p>
              <button
                type="button"
                onClick={() => setActiveView('subscription')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Explore Plans &amp; Add-ons</span>
              </button>
            </div>
          ) : activeSubPage === 'history' ? (
            /* D. COMPLETE ORDER HISTORY TABLE VIEW */
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] overflow-hidden shadow-2xs">
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Order ID</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Product / Service</th>
                      <th className="py-3 px-3 text-right">Qty</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 px-3">Payment Status</th>
                      <th className="py-3 px-3">Order Status</th>
                      <th className="py-3 px-3">Invoice</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                    {paginatedOrders.map((ord) => {
                      const primary = ord.items[0];
                      const totalQty = ord.items.reduce((s, i) => s + (i.quantity || 1), 0);
                      return (
                        <tr
                          key={ord.orderId}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-3 px-4 font-mono font-black text-slate-900 dark:text-white">
                            #{ord.orderId}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {formatDate(ord.createdAt)}
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                            {primary?.name || 'Subscription Order'}
                            {ord.items.length > 1 ? ` (+${ord.items.length - 1})` : ''}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold">{totalQty}</td>
                          <td className="py-3 px-3 text-right font-mono font-black text-[#0984E3]">
                            {formatCurrency(ord.grandTotal)}
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {ord.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-[#0984E3] border border-blue-200">
                              {ord.status}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => handleDownloadOrderTextDocument(ord, 'gst_invoice')}
                              className="text-[11px] font-bold text-[#0984E3] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" /> {ord.invoiceNumber}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleSelectOrder(ord.orderId)}
                              className="px-3 py-1.5 rounded-xl bg-[#0984E3] text-white text-[11px] font-bold cursor-pointer"
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards for Order History */}
              <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                {paginatedOrders.map((ord) => (
                  <div key={ord.orderId} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-black text-[#0984E3]">
                        #{ord.orderId}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {formatDate(ord.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {ord.items[0]?.name || 'Order'}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                        {formatCurrency(ord.grandTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectOrder(ord.orderId)}
                        className="px-3 py-1.5 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* A. MODERN ORDER CARDS LIST */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {paginatedOrders.map((ord) => {
                const primaryItem = ord.items[0];
                const extraCount = Math.max(0, ord.items.length - 1);
                const totalQty = ord.items.reduce((sum, i) => sum + (i.quantity || 1), 0);

                return (
                  <div
                    key={ord.orderId}
                    className="group bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 hover:border-[#0984E3] dark:border-[#2A3642] p-4 sm:p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div
                      onClick={() => handleSelectOrder(ord.orderId)}
                      className="flex items-start gap-3.5 cursor-pointer"
                    >
                      {/* Product Image / Thumbnail */}
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-slate-800 dark:to-slate-900 border border-blue-200/70 dark:border-slate-700 flex items-center justify-center text-[#0984E3] shrink-0">
                        <Crown className="w-6 h-6 text-[#0984E3]" />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono text-xs font-black text-[#0984E3]">
                            #{ord.orderId}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black">
                              {ord.paymentStatus}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] border border-blue-200 dark:border-blue-800 text-[10px] font-black">
                              {ord.status}
                            </span>
                          </div>
                        </div>

                        <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                          {primaryItem ? primaryItem.name : 'VYAPARRISE Subscription Order'}
                          {extraCount > 0 ? ` + ${extraCount} more` : ''}
                        </h3>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                          <span>
                            Date: <strong>{formatDate(ord.createdAt)}</strong> • Qty:{' '}
                            <strong>{totalQty}</strong>
                          </span>
                          <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                            {formatCurrency(ord.grandTotal)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadOrderTextDocument(ord, 'gst_invoice')}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3 text-[#0984E3]" />
                          <span>GST Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSupportModalOrder(ord)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          <LifeBuoy className="w-3 h-3 text-amber-500" />
                          <span>Support</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectOrder(ord.orderId)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                      >
                        <span>View Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {filteredOrders.length > PAGE_SIZE && (
            <div className="flex items-center justify-between bg-white dark:bg-[#182026] px-4 py-3 rounded-2xl border border-slate-200 dark:border-[#2A3642] text-xs">
              <span className="text-slate-500 font-semibold">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredOrders.length)} of{' '}
                {filteredOrders.length} orders
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 font-bold cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-2.5 font-black text-slate-900 dark:text-white">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 font-bold cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Order Cancellation / Return Action Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleOrderCancelOrReturn}
            className="bg-white dark:bg-[#1E272E] rounded-3xl max-w-md w-full p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-slate-900 dark:text-white">
                {actionModal.action === 'cancel' ? 'Cancel Order' : 'Request Order Return'} • #
                {actionModal.order.orderId}
              </h4>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Please specify the reason for {actionModal.action === 'cancel' ? 'cancelling' : 'returning'}{' '}
              order <strong>#{actionModal.order.orderId}</strong>:
            </p>
            <textarea
              rows={3}
              required
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="Enter reason..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={processingAction}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
              >
                {processingAction
                  ? 'Processing...'
                  : actionModal.action === 'cancel'
                  ? 'Confirm Cancellation'
                  : 'Submit Return Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Order Support Modal */}
      {supportModalOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-3xl max-w-md w-full p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <LifeBuoy className="w-5 h-5 text-[#0984E3]" />
                Order Support • #{supportModalOrder.orderId}
              </h4>
              <button
                type="button"
                onClick={() => setSupportModalOrder(null)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Need billing assistance, GSTIN amendment, or entitlement verification for Invoice{' '}
              <strong>{supportModalOrder.invoiceNumber}</strong>?
            </p>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <div>
                Order Status: <strong className="text-emerald-600">{supportModalOrder.status}</strong>
              </div>
              <div>
                Transaction ID:{' '}
                <strong className="font-mono">{supportModalOrder.transactionRef}</strong>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSupportModalOrder(null);
                  setActiveView('support');
                }}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-extrabold cursor-pointer"
              >
                Open Support Desk
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrdersView;

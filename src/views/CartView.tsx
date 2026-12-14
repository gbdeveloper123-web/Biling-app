import React, { useState, useEffect } from 'react';
import {
  ShoppingCart,
  Trash2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  Zap,
  CheckCircle2,
  Crown,
  LayoutTemplate,
  CreditCard,
  QrCode,
  Smartphone,
  RefreshCw,
  AlertCircle,
  X,
  Lock,
  MapPin,
  Phone,
  Building2,
  FileText,
  Check,
  Landmark,
  Plus,
  Minus,
  Boxes,
  Bot,
  Users,
  Layers,
  Tag,
  Gift,
  PackageCheck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { CartItem } from '../types';
import { CouponOffer } from '../types/superAdmin';
import { INDIAN_STATES } from '../utils/formatters';
import { playClickSound, triggerHaptic } from '../utils/motion';
import {
  PlatformOrderRecord,
  fetchLivePlatformCoupons,
  calculateCouponDiscount,
  saveOrderToHistory,
  setSelectedOrderForView,
  AUTO_APPLY_COUPON_KEY,
  APPLIED_REFERRAL_CODE_KEY,
  generateMerchantReferralCode,
  validateReferralCodeForTwoPercentDiscount,
  recordNewReferralRedemption,
} from '../utils/ordersAndOffersEngine';
import { launchCashfreePayment } from '../services/cashfreeService';

type CheckoutStep = 'address' | 'verify' | 'gateway';

export const CartView: React.FC = () => {
  const {
    cart,
    cartCount,
    updateCartItemQuantity,
    removeFromCart,
    clearCart,
    setActiveView,
    business,
    updateBusiness,
    refreshSubscriptionSummary,
  } = useShop();

  // Selected items in cart (by default all cart items are selected)
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedItemIds((prev) => {
      const currentIds = cart.map((i) => i.id);
      if (prev.length === 0) return currentIds;
      const kept = prev.filter((id) => currentIds.includes(id));
      const newlyAdded = currentIds.filter((id) => !prev.includes(id));
      return [...kept, ...newlyAdded];
    });
  }, [cart]);

  const toggleSelectItem = (id: string) => {
    playClickSound();
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Multi-step Checkout Modal States
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>('address');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orderReceipt, setOrderReceipt] = useState<any | null>(null);

  // Live Super Admin Coupons & Offer Deals State
  const [availableCoupons, setAvailableCoupons] = useState<CouponOffer[]>([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponOffer | null>(null);
  const [couponMessage, setCouponMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Referral Code State (New User 2% Instant Discount)
  const [referralInput, setReferralInput] = useState(() => {
    try {
      return localStorage.getItem(APPLIED_REFERRAL_CODE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [appliedReferralCode, setAppliedReferralCode] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(APPLIED_REFERRAL_CODE_KEY);
      if (saved) {
        const check = validateReferralCodeForTwoPercentDiscount(saved, 1000);
        return check.valid ? check.code : null;
      }
      return null;
    } catch {
      return null;
    }
  });
  const [referralMessage, setReferralMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Step 1: Billing Address & Optional GST Form State
  const [billingName, setBillingName] = useState(business.name || '');
  const [billingPhone, setBillingPhone] = useState(business.phone || '');
  const [billingAddress, setBillingAddress] = useState(business.address || '');
  const [billingCity, setBillingCity] = useState(business.city || '');
  const [billingStateCode, setBillingStateCode] = useState(business.stateCode || '27');
  const [billingPinCode, setBillingPinCode] = useState(business.pinCode || '');
  const [billingGstin, setBillingGstin] = useState(business.gstin || '');

  // Step 2: Verification "PROCEED" Input State
  const [proceedInput, setProceedInput] = useState('');

  // Step 3: Payment Gateway Extra Inputs (Card / Netbanking)
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState(business.ownerName || business.name || '');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');

  // Sync billing defaults when business changes
  useEffect(() => {
    if (!isCheckoutOpen) {
      setBillingName(business.name || '');
      setBillingPhone(business.phone || '');
      setBillingAddress(business.address || '');
      setBillingCity(business.city || '');
      setBillingStateCode(business.stateCode || '27');
      setBillingPinCode(business.pinCode || '');
      setBillingGstin(business.gstin || '');
    }
  }, [business, isCheckoutOpen]);

  // Filter active selected items (fallback to full cart if none explicitly deselected)
  const selectedCartItems = cart.filter((item) => selectedItemIds.includes(item.id));
  const activeCheckoutItems = selectedCartItems.length > 0 ? selectedCartItems : cart;

  // Calculations based on selected items + Admin Coupon Discount + 2% Referral Discount
  const subtotal = activeCheckoutItems.reduce((sum, item) => sum + item.price, 0);
  const totalOriginal = activeCheckoutItems.reduce(
    (sum, item) => sum + (item.originalPrice || item.price),
    0
  );
  const totalSavings = Math.max(0, totalOriginal - subtotal);

  const couponEval = calculateCouponDiscount(appliedCoupon, subtotal);
  const couponDiscountAmount = couponEval.valid ? couponEval.discountAmount : 0;
  const referralDiscountAmount = appliedReferralCode
    ? Math.round(subtotal * 0.02 * 100) / 100
    : 0;
  const discountedSubtotal = Math.max(
    0,
    subtotal - couponDiscountAmount - referralDiscountAmount
  );
  const gstAmount = Math.round(discountedSubtotal * 0.18 * 100) / 100;
  const grandTotal = Math.round((discountedSubtotal + gstAmount) * 100) / 100;

  // Load live Super Admin coupons and auto-apply if user clicked "Apply in Cart" from Orders/Deals
  useEffect(() => {
    const loadCoupons = async () => {
      const list = await fetchLivePlatformCoupons();
      const activeList = list.filter((c) => c.active && c.remainingCount > 0);
      setAvailableCoupons(activeList);

      try {
        const pendingCode = localStorage.getItem(AUTO_APPLY_COUPON_KEY);
        if (pendingCode) {
          localStorage.removeItem(AUTO_APPLY_COUPON_KEY);
          const found = activeList.find(
            (c) => c.code.toUpperCase() === pendingCode.toUpperCase().trim()
          );
          if (found) {
            setCouponInput(found.code);
            setAppliedCoupon(found);
            setCouponMessage({
              type: 'success',
              text: `Offer ${found.code} applied!`,
            });
          }
        }
      } catch {
        // ignore
      }
    };
    loadCoupons();
    window.addEventListener('vyapar_coupons_updated', loadCoupons);
    return () => window.removeEventListener('vyapar_coupons_updated', loadCoupons);
  }, []);

  const handleApplyCouponCode = (codeToApply?: string) => {
    playClickSound();
    const raw = (codeToApply ?? couponInput).trim().toUpperCase();
    if (!raw) {
      setCouponMessage({ type: 'error', text: 'Please enter a coupon code.' });
      return;
    }
    const matched = availableCoupons.find((c) => c.code.toUpperCase() === raw);
    if (!matched) {
      setCouponMessage({
        type: 'error',
        text: `Invalid or expired coupon code "${raw}". Check active Admin deals above.`,
      });
      return;
    }
    const check = calculateCouponDiscount(matched, subtotal);
    if (!check.valid) {
      setCouponMessage({
        type: 'error',
        text: check.reason || 'Coupon conditions not met for current cart.',
      });
      return;
    }
    setCouponInput(matched.code);
    setAppliedCoupon(matched);
    setCouponMessage({
      type: 'success',
      text: `Coupon ${matched.code} applied! You saved ₹${check.discountAmount.toLocaleString('en-IN')}.`,
    });
  };

  const handleRemoveCoupon = () => {
    playClickSound();
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMessage(null);
  };

  const selectedStateObj =
    INDIAN_STATES.find((s) => s.code === billingStateCode) ||
    INDIAN_STATES.find((s) => s.code === '27')!;

  const isProceedVerified = proceedInput.trim().toUpperCase() === 'PROCEED';

  // Open Step 1: Billing Address
  const handleOpenCheckout = () => {
    if (activeCheckoutItems.length === 0) return;
    playClickSound();
    triggerHaptic('light');
    setCheckoutError(null);
    setProceedInput('');
    setCheckoutStep('address');
    setIsCheckoutOpen(true);
  };

  // Validate Step 1 (Billing Address + Phone + Optional GSTIN) -> Advance to Step 2 (Verification)
  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playClickSound();
    setCheckoutError(null);

    if (!billingName.trim()) {
      setCheckoutError('Please enter your Business or Billing Name.');
      triggerHaptic('warning');
      return;
    }
    const cleanPhone = billingPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setCheckoutError('Please enter a valid 10-digit Phone Number.');
      triggerHaptic('warning');
      return;
    }
    if (!billingAddress.trim()) {
      setCheckoutError('Please enter your complete Billing Street Address.');
      triggerHaptic('warning');
      return;
    }
    if (!billingCity.trim()) {
      setCheckoutError('Please enter your City / Town.');
      triggerHaptic('warning');
      return;
    }
    const cleanPin = billingPinCode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setCheckoutError('Please enter a valid 6-digit PIN Code.');
      triggerHaptic('warning');
      return;
    }

    // Optional GSTIN validation: Only validate format if the user entered something
    const cleanGstin = billingGstin.trim().toUpperCase();
    if (cleanGstin.length > 0 && cleanGstin.length !== 15) {
      setCheckoutError(
        'GSTIN is optional, but if entered it must be 15 characters (or leave it blank).'
      );
      triggerHaptic('warning');
      return;
    }

    // Save updated address & optional GSTIN to business profile
    updateBusiness({
      ...business,
      name: billingName.trim(),
      phone: billingPhone.trim(),
      address: billingAddress.trim(),
      city: billingCity.trim(),
      state: selectedStateObj.name,
      stateCode: selectedStateObj.code,
      pinCode: cleanPin,
      gstin: cleanGstin,
    });

    triggerHaptic('light');
    setCheckoutStep('verify');
  };

  // Validate Step 2 ("PROCEED" typed) -> Advance to Step 3 & Launch Real Cashfree Gateway
  const handleVerificationProceed = (e: React.FormEvent) => {
    e.preventDefault();
    playClickSound();
    setCheckoutError(null);

    if (!isProceedVerified) {
      setCheckoutError('Please type PROCEED in the verification box to open the Payment Gateway.');
      triggerHaptic('warning');
      return;
    }

    triggerHaptic('light');
    setCheckoutStep('gateway');
    // Immediately launch the real Cashfree V3 Checkout Popup Modal
    setTimeout(() => {
      handleExecuteCheckout();
    }, 100);
  };

  // Execute Step 3: Launch Real Cashfree Production Checkout Modal & Verify Payment
  const handleExecuteCheckout = async () => {
    setIsProcessing(true);
    setCheckoutError(null);
    playClickSound();

    try {
      const token =
        localStorage.getItem('vyaprix_auth_token') ||
        sessionStorage.getItem('vyaprix_auth_token');

      // 1. Launch Real Cashfree V3 Production Checkout Modal & Verify Order Status
      const cfResult = await launchCashfreePayment({
        amount: grandTotal,
        customerId: business.id,
        customerName: billingName.trim() || business.ownerName || business.name,
        customerPhone: billingPhone.trim() || business.phone || '9876543210',
        customerEmail: business.email || 'owner@vyaparise.in',
        orderNote: `VYAPARRISE Cart Checkout (${activeCheckoutItems.length} item(s))`,
      });

      if (!cfResult.paid) {
        setCheckoutError(
          cfResult.error ||
            'Payment was not completed on Cashfree Payment Gateway. Please complete payment to activate your order.'
        );
        triggerHaptic('warning');
        setIsProcessing(false);
        return;
      }

      const fakeTxnRef = cfResult.transactionRef;

      const billingDetailsPayload = {
        billingName: billingName.trim(),
        phone: billingPhone.trim(),
        address: billingAddress.trim(),
        city: billingCity.trim(),
        state: selectedStateObj.name,
        stateCode: selectedStateObj.code,
        pinCode: billingPinCode.trim(),
        gstin: billingGstin.trim().toUpperCase() || null,
      };

      const idempotencyKey = `chk_${business.id}_${cfResult.orderId}`;

      const res = await fetch('/api/cart/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          paymentMethod: cfResult.paymentMethod || 'CASHFREE',
          transactionRef: fakeTxnRef,
          billingDetails: billingDetailsPayload,
          idempotencyKey,
          selectedCartItemIds: activeCheckoutItems.map((i) => i.id),
          couponCode: appliedCoupon && couponEval.valid ? appliedCoupon.code : undefined,
          couponDiscount: couponDiscountAmount,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setIsCheckoutOpen(false);
        if (data.businessSubscription) {
          updateBusiness({
            plan: data.businessSubscription.plan || business.plan,
            billingCycle: data.businessSubscription.billingCycle || business.billingCycle,
            subscriptionStatus: 'active',
            subscriptionStartedAt: data.businessSubscription.startedAt || business.subscriptionStartedAt,
            subscriptionRenewsAt: data.businessSubscription.renewsAt || business.subscriptionRenewsAt,
            subscriptionAmountPaid: data.businessSubscription.amountPaid ?? grandTotal,
            activeAddOns: data.businessSubscription.activeAddOns || business.activeAddOns || [],
            subscriptionPaymentHistory:
              data.businessSubscription.paymentHistory || business.subscriptionPaymentHistory || [],
            additionalProductUnits:
              data.businessSubscription.addonTotals?.additionalProductUnits ??
              business.additionalProductUnits,
            additionalProductsLimit:
              data.businessSubscription.addonTotals?.additionalProducts ??
              business.additionalProductsLimit,
            additionalAiAddonUnits:
              data.businessSubscription.addonTotals?.addonAiUnits ??
              business.additionalAiAddonUnits,
            additionalAiRequestsLimit:
              data.businessSubscription.addonTotals?.addonAiRequests ??
              business.additionalAiRequestsLimit,
            additionalPaidStaffCount:
              data.businessSubscription.addonTotals?.additionalPaidStaff ??
              business.additionalPaidStaffCount,
          });
        }
        await refreshSubscriptionSummary();

        // Save order to persistent Orders History & navigate directly to the Order Details page (no curtain/parda interface)
        const nowIso = new Date().toISOString();
        const generatedOrderId =
          data.receipt?.orderId || `ORD-${Date.now().toString().slice(-6).toUpperCase()}`;
        const rawInvSeq = data.receipt?.invoiceNumber || `00${Date.now().toString().slice(-4)}`;
        const generatedInvoiceNo = rawInvSeq.startsWith('GB/')
          ? rawInvSeq
          : `GB/VY/2026-27/${rawInvSeq.replace(/[^0-9A-Z]/gi, '').slice(-6).toUpperCase()}`;

        const newOrderRecord: PlatformOrderRecord = {
          orderId: generatedOrderId.replace(/^#/, ''),
          invoiceNumber: generatedInvoiceNo,
          businessId: business.id,
          businessName: billingName.trim() || business.name,
          customerName: business.ownerName || billingName.trim() || business.name,
          customerEmail: business.email || 'owner@vyaparise.in',
          customerPhone: billingPhone.trim() || business.phone || '',
          customerGstin: billingGstin.trim().toUpperCase() || business.gstin || '',
          billingAddress: `${billingAddress.trim()}, ${billingCity.trim()}, ${selectedStateObj.name} - ${billingPinCode.trim()}`,
          createdAt: nowIso,
          status: 'Confirmed',
          paymentStatus: 'Paid',
          paymentMethod: paymentMethod.toUpperCase(),
          transactionRef: data.receipt?.transactionRef || fakeTxnRef,
          subtotal,
          gstAmount,
          originalGrandTotal: subtotal + gstAmount,
          couponCode: appliedCoupon && couponEval.valid ? appliedCoupon.code : undefined,
          couponDiscount: couponDiscountAmount,
          grandTotal,
          items: activeCheckoutItems.map((it) => ({
            ...it,
            unitPrice: it.unitPrice || it.price || 0,
            quantity: it.quantity || 1,
            billingPeriod: (it.billingPeriod || 'monthly') as any,
          })),
          timeline: [
            {
              step: 'Order Placed',
              description: `Order created with ${activeCheckoutItems.length} item(s).`,
              timestamp: nowIso,
              completed: true,
            },
            {
              step: 'Payment Confirmed',
              description: `Paid ₹${grandTotal.toLocaleString('en-IN')} via ${paymentMethod.toUpperCase()} (${fakeTxnRef}).`,
              timestamp: nowIso,
              completed: true,
            },
            {
              step: 'Entitlements Activated',
              description: 'Subscription plans, add-ons, and templates unlocked immediately.',
              timestamp: nowIso,
              completed: true,
            },
            {
              step: 'GOLDEN BAZAAR GST Invoice Ready',
              description: `GOLDEN BAZAAR Tax Invoice ${generatedInvoiceNo} (GSTIN: 09MSHPK3722J1Z9, SAC: 997331) generated and ready for PDF download & email.`,
              timestamp: nowIso,
              completed: true,
            },
          ],
        };

        saveOrderToHistory(business.id, newOrderRecord);
        setSelectedOrderForView(newOrderRecord.orderId);
        await clearCart();
        setActiveView('orders');
      } else {
        setCheckoutError(data.error || 'Checkout verification failed. Please try again.');
        triggerHaptic('warning');
      }
    } catch (err: any) {
      setCheckoutError(
        err.message || 'Payment processing error. Please verify network connectivity.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // EMPTY CART SCREEN
  if (cartCount === 0 && !orderReceipt) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center p-4 sm:p-8 animate-in fade-in">
        <div className="max-w-md w-full bg-white dark:bg-[#182026] rounded-3xl p-6 sm:p-10 border border-[#DFE6E9] dark:border-[#2A3642] shadow-xl text-center space-y-6">
          {/* Animated Empty Cart Visual */}
          <div className="relative mx-auto w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-[#0984E3]/15 via-[#00CEC9]/10 to-[#F5F6FA] dark:to-[#202B33] flex items-center justify-center border border-[#0984E3]/30">
            <ShoppingCart className="w-12 h-12 text-[#0984E3] dark:text-[#00CEC9]" />
            <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-amber-400 text-slate-900 font-black text-xs flex items-center justify-center shadow-xs">
              0
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-black text-[#2D3436] dark:text-[#F5F6FA]">
              Your Cart &amp; Plans is Empty
            </h2>
            <p className="text-xs sm:text-sm text-[#636E72] dark:text-[#B2BEC3] leading-relaxed">
              Any subscription plan or paid invoice template you select will appear right here for unified billing and instant verification.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              onClick={() => {
                playClickSound();
                setActiveView('subscription');
              }}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white font-bold text-xs sm:text-sm shadow-md hover:opacity-95 active:scale-95 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4 fill-white" />
              <span>Explore Subscription Plans</span>
            </button>
            <button
              onClick={() => {
                playClickSound();
                setActiveView('dashboard');
              }}
              className="w-full py-3.5 px-4 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] hover:bg-[#E9ECEF] text-[#2D3436] dark:text-[#F5F6FA] font-bold text-xs sm:text-sm border border-[#DFE6E9] dark:border-[#2A3642] transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>Back to Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vy-view-container w-full max-w-none mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-in fade-in pb-28 lg:pb-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DFE6E9] dark:border-[#2A3642]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 sm:p-2.5 rounded-2xl bg-gradient-to-tr from-[#0984E3] to-[#00CEC9] text-white shadow-md">
              <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-2xl font-black text-[#2D3436] dark:text-[#F5F6FA] tracking-tight flex items-center gap-2">
                <span>Cart &amp; Plans Billing Hub</span>
                <span className="text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full font-bold bg-[#0984E3]/15 text-[#0984E3] dark:text-[#00CEC9] border border-[#0984E3]/30">
                  {cartCount} {cartCount === 1 ? 'Item' : 'Items'}
                </span>
              </h1>
              <p className="text-[11px] sm:text-xs text-[#636E72] dark:text-[#B2BEC3] line-clamp-1">
                All SaaS subscription plans and premium invoice templates are billed securely from here for {business.name}.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              playClickSound();
              setActiveView('subscription');
            }}
            className="px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold text-[#0984E3] dark:text-[#00CEC9] bg-[#0984E3]/10 hover:bg-[#0984E3]/20 border border-[#0984E3]/30 transition cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Browse Plans</span>
          </button>
          {cartCount > 0 && (
            <button
              onClick={() => {
                playClickSound();
                clearCart();
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 transition cursor-pointer flex items-center gap-1 active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear Cart</span>
            </button>
          )}
        </div>
      </div>

      {/* 3-Step Checkout Pipeline Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 p-3 rounded-2xl bg-white dark:bg-[#182026] border border-[#DFE6E9] dark:border-[#2A3642] shadow-xs">
        <div className="flex items-center gap-3 px-2 py-1">
          <div className="w-7 h-7 rounded-full bg-[#0984E3]/15 text-[#0984E3] dark:text-[#00CEC9] font-black text-xs flex items-center justify-center shrink-0">
            1
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2D3436] dark:text-white truncate">
              Billing Address &amp; Optional GST
            </p>
            <p className="text-[10px] text-slate-400 truncate">
              Address, phone &amp; optional GSTIN
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 px-2 py-1 border-t sm:border-t-0 sm:border-l border-slate-100 dark:border-slate-800 pt-2 sm:pt-1">
          <div className="w-7 h-7 rounded-full bg-[#0984E3]/15 text-[#0984E3] dark:text-[#00CEC9] font-black text-xs flex items-center justify-center shrink-0">
            2
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2D3436] dark:text-white truncate">
              Verify Details &amp; Type PROCEED
            </p>
            <p className="text-[10px] text-slate-400 truncate">
              Verify order summary before gateway
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 px-2 py-1 border-t sm:border-t-0 sm:border-l border-slate-100 dark:border-slate-800 pt-2 sm:pt-1">
          <div className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-black text-xs flex items-center justify-center shrink-0">
            3
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2D3436] dark:text-white truncate">
              Payment Gateway &amp; Order Details
            </p>
            <p className="text-[10px] text-slate-400 truncate">
              Instant activation &amp; Order Detail Invoice
            </p>
          </div>
        </div>
      </div>

      {/* LIVE SUPER ADMIN OFFER DEALS & COUPON BANNER */}
      {availableCoupons.length > 0 && (
        <div className="bg-gradient-to-r from-[#0B192C] via-[#102A45] to-[#0D3B66] text-white rounded-2xl p-4 sm:p-5 border border-cyan-500/30 shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/30 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                <Gift className="w-3.5 h-3.5" />
                <span>{availableCoupons[0].badgeText || 'EXCLUSIVE ADMIN DEAL'}</span>
              </div>
              <h3 className="text-sm sm:text-base font-black text-white">
                {availableCoupons[0].bannerTitle ||
                  `Save ${
                    availableCoupons[0].discountType === 'percentage'
                      ? `${availableCoupons[0].discountValue}% OFF`
                      : `₹${availableCoupons[0].discountValue} OFF`
                  } with code ${availableCoupons[0].code}`}
              </h3>
              <p className="text-xs text-slate-200">
                {availableCoupons[0].bannerSubtitle ||
                  `Click any Super Admin coupon below to apply instant discount to your Cart order!`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {availableCoupons.map((cpn) => {
                const isApplied = appliedCoupon?.code === cpn.code;
                return (
                  <button
                    key={cpn.id}
                    type="button"
                    onClick={() => handleApplyCouponCode(cpn.code)}
                    className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                      isApplied
                        ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-sm'
                        : 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
                    }`}
                  >
                    <Tag className="w-4 h-4 text-amber-300 shrink-0" />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-black text-amber-300">
                          {cpn.code}
                        </span>
                        <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-500/30 text-emerald-200">
                          {cpn.discountType === 'percentage'
                            ? `${cpn.discountValue}% OFF`
                            : `₹${cpn.discountValue} OFF`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-300">
                        {isApplied ? '✓ Applied to Cart' : `Min ₹${cpn.minAmount || 0} • Tap to Apply`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Grid: Cart Items (Left) & Order Summary (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Cart Items List */}
        <div className="lg:col-span-8 space-y-3.5">
          <div className="space-y-3">
            {cart.map((item: CartItem) => {
              const isYearly = item.billingPeriod === 'yearly';
              const isTemplate = item.itemType === 'invoice_template';
              const isMultiplierAddon =
                item.itemType === 'products_addon' ||
                item.itemType === 'ai_addon' ||
                item.itemType === 'staff_addon' ||
                item.itemId === 'additional_products_addon' ||
                item.itemId === 'ai_assistant_addon' ||
                item.itemId === 'additional_staff_addon';
              const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
              const unitPrice =
                item.unitPrice || Math.round(item.price / qty);
              const entPerUnit =
                item.metadata?.entitlementPerUnit ||
                (item.itemType === 'products_addon'
                  ? 2000
                  : item.itemType === 'ai_addon'
                  ? 200
                  : item.itemType === 'staff_addon'
                  ? 1
                  : 0);
              const totalEnt =
                item.metadata?.totalEntitlement || entPerUnit * qty;
              const entUnitLabel =
                item.metadata?.entitlementUnitLabel ||
                (item.itemType === 'products_addon'
                  ? 'products'
                  : item.itemType === 'ai_addon'
                  ? 'AI requests/month'
                  : item.itemType === 'staff_addon'
                  ? 'staff members'
                  : '');
              const isSelected = selectedItemIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  onClick={() => toggleSelectItem(item.id)}
                  className={`p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-[#182026] border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 cursor-pointer ${
                    isSelected
                      ? 'border-[#0984E3] dark:border-[#00CEC9] ring-1 ring-[#0984E3]/20 shadow-sm'
                      : 'border-[#DFE6E9] dark:border-[#2A3642] opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    {/* Selection Checkbox */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectItem(item.id);
                      }}
                      className={`mt-1 w-5 h-5 rounded-md flex items-center justify-center border transition shrink-0 ${
                        isSelected
                          ? 'bg-[#0984E3] border-[#0984E3] text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-transparent'
                      }`}
                      aria-label="Select item for checkout"
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <div className="p-2.5 sm:p-3 rounded-2xl bg-[#F5F6FA] dark:bg-[#202B33] text-[#0984E3] dark:text-[#00CEC9] border border-[#DFE6E9] dark:border-[#2A3642] shrink-0">
                      {isTemplate ? (
                        <LayoutTemplate className="w-5 h-5 sm:w-6 sm:h-6" />
                      ) : item.itemType === 'products_addon' ? (
                        <Boxes className="w-5 h-5 sm:w-6 sm:h-6" />
                      ) : item.itemType === 'ai_addon' ? (
                        <Bot className="w-5 h-5 sm:w-6 sm:h-6" />
                      ) : item.itemType === 'staff_addon' ? (
                        <Users className="w-5 h-5 sm:w-6 sm:h-6" />
                      ) : (
                        <Crown className="w-5 h-5 sm:w-6 sm:h-6" />
                      )}
                    </div>

                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm sm:text-base text-[#2D3436] dark:text-[#F5F6FA] truncate">
                          {item.name}
                        </h3>
                        <span
                          className={`text-[9.5px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            isYearly
                              ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30'
                              : 'bg-blue-500/15 text-blue-600 dark:text-cyan-400 border border-blue-500/30'
                          }`}
                        >
                          {isYearly ? 'Yearly Billing' : 'Monthly Billing'}
                        </span>
                        {item.savingsText && (
                          <span className="text-[9.5px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                            {item.savingsText}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#636E72] dark:text-[#B2BEC3] line-clamp-2">
                        {item.description ||
                          (isTemplate
                            ? 'Premium GST tax invoice design without VYAPARISE watermark.'
                            : 'Full SaaS subscription capabilities.')}
                      </p>

                      {/* Unit Price & Entitlement Breakdown for Add-ons */}
                      {isMultiplierAddon && entPerUnit > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                            Unit Price: ₹{unitPrice}/mo (+{entPerUnit.toLocaleString('en-IN')} {entUnitLabel})
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-black">
                            Total Entitlement: +{totalEnt.toLocaleString('en-IN')} {entUnitLabel}
                          </span>
                        </div>
                      )}

                      <div className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1.5 pt-0.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate">
                          Instant server-verified activation • Next renewal:{' '}
                          {new Date(
                            Date.now() + (isYearly ? 365 : 30) * 86400000
                          ).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quantity Controls (if Multiplier Add-on), Price & Remove CTA */}
                  <div
                    className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2.5 sm:pt-0 border-slate-100 dark:border-slate-800 gap-2.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isMultiplierAddon && (
                      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            if (qty > 1) updateCartItemQuantity(item.id, qty - 1);
                          }}
                          className="w-6 h-6 rounded-lg bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                          title="Decrease Quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          step={1}
                          value={qty}
                          onChange={(e) => {
                            const nextVal = Math.max(1, Math.min(100, Math.floor(Number(e.target.value) || 1)));
                            updateCartItemQuantity(item.id, nextVal);
                          }}
                          className="w-10 text-center bg-transparent text-xs font-black font-mono text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            if (qty < 100) updateCartItemQuantity(item.id, qty + 1);
                          }}
                          className="w-6 h-6 rounded-lg bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                          title="Increase Quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        {item.originalPrice && item.originalPrice > item.price && (
                          <p className="text-xs text-slate-400 line-through">
                            ₹{item.originalPrice.toLocaleString('en-IN')}
                          </p>
                        )}
                        <p className="text-base sm:text-xl font-black text-[#0984E3] dark:text-[#00CEC9] font-mono">
                          ₹{item.price.toLocaleString('en-IN')}
                          <span className="text-[10px] font-normal text-slate-400">
                            {isYearly ? ' /yr' : ' /mo'}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          removeFromCart(item.id);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition cursor-pointer"
                        title="Remove from Cart"
                        aria-label="Remove Item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Secure Trust Banner */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-blue-500/5 via-cyan-500/5 to-slate-500/5 border border-blue-500/20 text-xs text-[#636E72] dark:text-[#B2BEC3] flex items-center gap-3">
            <Lock className="w-5 h-5 text-[#0984E3] shrink-0" />
            <div>
              <p className="font-bold text-[#2D3436] dark:text-[#F5F6FA]">
                100% Secure 3-Step Verified Checkout
              </p>
              <p className="text-[10.5px] sm:text-[11px] mt-0.5">
                First enter Billing Address &amp; Optional GSTIN, verify and type PROCEED, then complete payment to view your instant Order Details &amp; GST Invoice!
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary Card (Desktop) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#182026] border border-[#DFE6E9] dark:border-[#2A3642] shadow-xl space-y-5">
            <h2 className="text-sm sm:text-base font-black text-[#2D3436] dark:text-[#F5F6FA] uppercase tracking-wider flex items-center justify-between">
              <span>Order Summary</span>
              <span className="text-xs font-mono font-bold text-slate-400">INR (₹)</span>
            </h2>

            {/* Coupon Code Box */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#202B33] border border-slate-200 dark:border-slate-700/80 space-y-2">
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#0984E3]" />
                <span>Have an Admin Offer / Coupon Code?</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. WELCOME30)"
                  className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold uppercase text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleApplyCouponCode()}
                    className="px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                )}
              </div>
              {couponMessage && (
                <p
                  className={`text-[11px] font-bold ${
                    couponMessage.type === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {couponMessage.text}
                </p>
              )}
            </div>

            {/* Referral Code Box (2% New User Discount) */}
            <div className="p-3 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/70 space-y-2">
              <label className="block text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Referral Code (2% Instant OFF)</span>
                </span>
                <span className="text-[9px] font-bold">New User 2% छूट</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={referralInput}
                  onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                  placeholder="Enter Referral (e.g. VYREF-AB12CD)"
                  className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#182026] border border-emerald-200 dark:border-emerald-800 text-xs font-mono font-bold uppercase text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                {appliedReferralCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setAppliedReferralCode(null);
                      setReferralInput('');
                      setReferralMessage(null);
                      try {
                        localStorage.removeItem(APPLIED_REFERRAL_CODE_KEY);
                      } catch {
                        // ignore
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      const check = validateReferralCodeForTwoPercentDiscount(
                        referralInput,
                        subtotal || 1000
                      );
                      if (!check.valid) {
                        setReferralMessage({
                          type: 'error',
                          text: check.message || 'Invalid referral code.',
                        });
                        return;
                      }
                      setAppliedReferralCode(check.code);
                      setReferralInput(check.code);
                      try {
                        localStorage.setItem(APPLIED_REFERRAL_CODE_KEY, check.code);
                      } catch {
                        // ignore
                      }
                      recordNewReferralRedemption(
                        business.id,
                        business.name,
                        business.name || 'New Merchant User'
                      );
                      setReferralMessage({
                        type: 'success',
                        text: `Referral ${check.code} applied! Extra 2% Instant Discount unlocked.`,
                      });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Apply 2%
                  </button>
                )}
              </div>
              {referralMessage && (
                <p
                  className={`text-[11px] font-bold ${
                    referralMessage.type === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {referralMessage.text}
                </p>
              )}
            </div>

            {/* Calculations Breakdown */}
            <div className="space-y-3 text-xs border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex justify-between text-[#636E72] dark:text-[#B2BEC3]">
                <span>Selected Items ({activeCheckoutItems.length})</span>
                <span className="font-mono font-semibold text-[#2D3436] dark:text-white">
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>

              {totalSavings > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Plan Discount Savings</span>
                  <span className="font-mono">- ₹{totalSavings.toLocaleString('en-IN')}</span>
                </div>
              )}

              {couponDiscountAmount > 0 && appliedCoupon && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                  <span>
                    Coupon ({appliedCoupon.code} •{' '}
                    {appliedCoupon.discountType === 'percentage'
                      ? `${appliedCoupon.discountValue}%`
                      : `Flat ₹${appliedCoupon.discountValue}`}
                    )
                  </span>
                  <span className="font-mono">- ₹{couponDiscountAmount.toLocaleString('en-IN')}</span>
                </div>
              )}

              {referralDiscountAmount > 0 && appliedReferralCode && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                  <span>Referral 2% OFF ({appliedReferralCode})</span>
                  <span className="font-mono">- ₹{referralDiscountAmount.toLocaleString('en-IN')}</span>
                </div>
              )}

              <div className="flex justify-between text-[#636E72] dark:text-[#B2BEC3]">
                <span>GST (18% Input Tax Credit Eligible)</span>
                <span className="font-mono font-semibold text-[#2D3436] dark:text-white">
                  ₹{gstAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Grand Total */}
            <div className="flex items-baseline justify-between pt-1">
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase">Total Payable</p>
                <p className="text-[10.5px] text-slate-400">Includes all applicable GST taxes</p>
              </div>
              <p className="text-xl sm:text-2xl font-black text-[#0984E3] dark:text-[#00CEC9] font-mono">
                ₹{grandTotal.toLocaleString('en-IN')}
              </p>
            </div>

            {/* Checkout CTA -> Opens Step 1 (Billing Address) */}
            <button
              onClick={handleOpenCheckout}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:from-[#0770C2] hover:to-[#00B4B0] text-white font-extrabold text-sm shadow-lg shadow-[#0984E3]/30 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Proceed to Verified Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-[10.5px] text-slate-400 text-center leading-relaxed">
              Step 1: Billing Address &amp; Optional GST • Step 2: Verify &amp; Type PROCEED • Step 3: Payment Gateway
            </div>
          </div>
        </div>
      </div>

      {/* STICKY BOTTOM BAR FOR MOBILE PHONES (< lg) */}
      <div className="fixed bottom-14 inset-x-0 z-30 lg:hidden p-3 bg-white/95 dark:bg-[#182026]/95 backdrop-blur-md border-t border-[#DFE6E9] dark:border-[#2A3642] shadow-xl flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-bold">Total ({activeCheckoutItems.length} items)</p>
          <p className="text-base font-black text-[#0984E3] dark:text-[#00CEC9] font-mono leading-tight">
            ₹{grandTotal.toLocaleString('en-IN')}
          </p>
        </div>
        <button
          onClick={handleOpenCheckout}
          className="flex-1 max-w-[240px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white font-extrabold text-xs shadow-md active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>Checkout</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* ===========================================================================
          3-STEP VERIFIED CHECKOUT MODAL (Step 1: Address -> Step 2: Verify -> Step 3: Gateway)
      =========================================================================== */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white dark:bg-[#182026] border border-[#DFE6E9] dark:border-[#2A3642] rounded-3xl p-4 sm:p-7 max-w-xl w-full shadow-2xl space-y-4 sm:space-y-5 relative my-auto max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setIsCheckoutOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl transition cursor-pointer"
              aria-label="Close Checkout"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Step Indicator Header */}
            <div className="space-y-2.5 pr-6">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0984E3] dark:text-[#00CEC9] uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {checkoutStep === 'address' && 'Step 1 of 3 — Billing Address & Optional GST'}
                  {checkoutStep === 'verify' && 'Step 2 of 3 — Verify Details & Type PROCEED'}
                  {checkoutStep === 'gateway' && 'Step 3 of 3 — Verified Payment Gateway'}
                </span>
              </div>

              {/* Visual Progress Stepper */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div
                  className={`h-1.5 sm:h-2 rounded-full transition-all ${
                    checkoutStep === 'address'
                      ? 'bg-gradient-to-r from-[#0984E3] to-[#00CEC9]'
                      : 'bg-emerald-500'
                  }`}
                />
                <div
                  className={`h-1.5 sm:h-2 rounded-full transition-all ${
                    checkoutStep === 'verify'
                      ? 'bg-gradient-to-r from-[#0984E3] to-[#00CEC9]'
                      : checkoutStep === 'gateway'
                      ? 'bg-emerald-500'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
                <div
                  className={`h-1.5 sm:h-2 rounded-full transition-all ${
                    checkoutStep === 'gateway'
                      ? 'bg-gradient-to-r from-[#0984E3] to-[#00CEC9]'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              </div>
            </div>

            {checkoutError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{checkoutError}</span>
              </div>
            )}

            {/* STEP 1: BILLING ADDRESS, PHONE NUMBER & OPTIONAL GSTIN */}
            {checkoutStep === 'address' && (
              <form onSubmit={handleAddressSubmit} className="space-y-3.5">
                <div>
                  <h3 className="text-base sm:text-xl font-black text-[#2D3436] dark:text-white">
                    Enter Billing Address &amp; Details
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Please provide your billing address and phone number. GST Number is completely optional.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Business / Billing Name */}
                  <div className="sm:col-span-1">
                    <label className="block text-[10.5px] font-bold text-[#2D3436] dark:text-slate-200 uppercase tracking-wider mb-1">
                      Billing / Business Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={billingName}
                        onChange={(e) => setBillingName(e.target.value)}
                        placeholder="e.g. Golden Bazaar"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-xs sm:text-sm font-semibold text-[#2D3436] dark:text-white focus:outline-none focus:border-[#0984E3]"
                      />
                    </div>
                  </div>

                  {/* Phone Number */}
                  <div className="sm:col-span-1">
                    <label className="block text-[10.5px] font-bold text-[#2D3436] dark:text-slate-200 uppercase tracking-wider mb-1">
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={billingPhone}
                        onChange={(e) => setBillingPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-xs sm:text-sm font-semibold text-[#2D3436] dark:text-white focus:outline-none focus:border-[#0984E3]"
                      />
                    </div>
                  </div>

                  {/* Full Billing Street Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-[10.5px] font-bold text-[#2D3436] dark:text-slate-200 uppercase tracking-wider mb-1">
                      Billing Address (Street / Shop / Area) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <textarea
                        rows={2}
                        required
                        value={billingAddress}
                        onChange={(e) => setBillingAddress(e.target.value)}
                        placeholder="Shop No, Building Name, Street, Area/Locality"
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-xs sm:text-sm font-semibold text-[#2D3436] dark:text-white focus:outline-none focus:border-[#0984E3]"
                      />
                    </div>
                  </div>

                  {/* City */}
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#2D3436] dark:text-slate-200 uppercase tracking-wider mb-1">
                      City / Town <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={billingCity}
                      onChange={(e) => setBillingCity(e.target.value)}
                      placeholder="e.g. Mumbai"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-xs sm:text-sm font-semibold text-[#2D3436] dark:text-white focus:outline-none focus:border-[#0984E3]"
                    />
                  </div>

                  {/* State */}
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#2D3436] dark:text-slate-200 uppercase tracking-wider mb-1">
                      State <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={billingStateCode}
                      onChange={(e) => setBillingStateCode(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-xs sm:text-sm font-semibold text-[#2D3436] dark:text-white focus:outline-none focus:border-[#0984E3]"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.name} ({st.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* PIN Code */}
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#2D3436] dark:text-slate-200 uppercase tracking-wider mb-1">
                      PIN Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={billingPinCode}
                      onChange={(e) => setBillingPinCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="6-digit PIN"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-xs sm:text-sm font-mono font-bold text-[#2D3436] dark:text-white focus:outline-none focus:border-[#0984E3]"
                    />
                  </div>

                  {/* GSTIN Number (OPTIONAL) */}
                  <div>
                    <label className="flex items-center justify-between text-[10.5px] font-bold text-[#2D3436] dark:text-slate-200 uppercase tracking-wider mb-1">
                      <span>GST Number (GSTIN)</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px] font-extrabold">
                        OPTIONAL
                      </span>
                    </label>
                    <div className="relative">
                      <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        maxLength={15}
                        value={billingGstin}
                        onChange={(e) => setBillingGstin(e.target.value.toUpperCase())}
                        placeholder="Optional (Leave blank if no GST)"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-xs sm:text-sm font-mono uppercase text-[#2D3436] dark:text-white focus:outline-none focus:border-[#0984E3]"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsCheckoutOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-[#0984E3]/25 hover:opacity-95 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Next: Verify Details</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2: VERIFY BILLING DETAILS & TYPE "PROCEED" */}
            {checkoutStep === 'verify' && (
              <form onSubmit={handleVerificationProceed} className="space-y-3.5">
                <div>
                  <h3 className="text-base sm:text-xl font-black text-[#2D3436] dark:text-white">
                    Verify Your Billing &amp; Order Details
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Review your details below, then type <strong className="text-[#0984E3] dark:text-[#00CEC9]">PROCEED</strong> to open the Payment Gateway.
                  </p>
                </div>

                {/* Billing Address Verification Card */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
                    <span className="font-bold text-[#0984E3] dark:text-[#00CEC9] uppercase tracking-wider flex items-center gap-1.5 text-[11px]">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Verified Billing Address</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutError(null);
                        setCheckoutStep('address');
                      }}
                      className="text-[11px] font-bold text-[#0984E3] dark:text-[#00CEC9] underline cursor-pointer"
                    >
                      Edit Address
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[9.5px] uppercase">Billing Name</span>
                      <span className="font-bold text-[#2D3436] dark:text-white truncate block">{billingName}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[9.5px] uppercase">Phone Number</span>
                      <span className="font-mono font-bold text-[#2D3436] dark:text-white">{billingPhone}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-400 block text-[9.5px] uppercase">Address</span>
                      <span className="font-semibold text-[#2D3436] dark:text-white block text-xs">
                        {billingAddress}, {billingCity}, {selectedStateObj.name} - {billingPinCode}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-400 block text-[9.5px] uppercase">GSTIN (Optional)</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {billingGstin.trim()
                          ? billingGstin.trim().toUpperCase()
                          : 'Not Provided (Optional — Standard Invoice)'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Selected Items & Tax Summary */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] space-y-2 text-xs">
                  <div className="font-bold text-[#2D3436] dark:text-white uppercase tracking-wider text-[10.5px] border-b border-slate-200 dark:border-slate-700 pb-1.5">
                    Selected Plans &amp; Templates ({activeCheckoutItems.length})
                  </div>
                  <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
                    {activeCheckoutItems.map((item) => (
                      <div key={item.id} className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-[#2D3436] dark:text-slate-200 truncate pr-2">
                          {item.name} ({item.billingPeriod === 'yearly' ? 'Yearly' : 'Monthly'})
                        </span>
                        <span className="font-mono font-bold text-[#0984E3] dark:text-[#00CEC9] shrink-0">
                          ₹{item.price.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between items-center text-slate-500">
                    <span>Subtotal + 18% GST (₹{gstAmount.toLocaleString('en-IN')})</span>
                    <span className="text-base font-black text-[#0984E3] dark:text-[#00CEC9] font-mono">
                      ₹{grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Type "PROCEED" Verification Box */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-blue-500/5 dark:bg-blue-500/10 border-2 border-dashed border-[#0984E3]/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-[#2D3436] dark:text-white">
                      Type <span className="px-1.5 py-0.5 rounded bg-[#0984E3] text-white font-mono">PROCEED</span> to unlock Payment:
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setProceedInput('PROCEED');
                      }}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#0984E3]/15 text-[#0984E3] dark:text-[#00CEC9] hover:bg-[#0984E3]/25 transition cursor-pointer active:scale-95"
                    >
                      Auto-Fill PROCEED
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      value={proceedInput}
                      onChange={(e) => setProceedInput(e.target.value)}
                      placeholder="Type PROCEED here..."
                      className={`w-full px-3.5 py-2.5 rounded-xl font-mono font-black text-sm tracking-widest uppercase border-2 transition focus:outline-none ${
                        isProceedVerified
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182026] text-[#2D3436] dark:text-white focus:border-[#0984E3]'
                      }`}
                    />
                    {isProceedVerified && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Verified</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutError(null);
                      setCheckoutStep('address');
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="submit"
                    disabled={!isProceedVerified}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-[#0984E3]/30 hover:opacity-95 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Open Payment Gateway (₹{grandTotal.toLocaleString('en-IN')})</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: OFFICIAL CASHFREE PRODUCTION PAYMENT GATEWAY */}
            {checkoutStep === 'gateway' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base sm:text-xl font-black text-[#2D3436] dark:text-white">
                      Cashfree Payments — Secure Checkout
                    </h3>
                    <p className="text-xs text-slate-500">
                      Amount Payable:{' '}
                      <strong className="text-[#0984E3] dark:text-[#00CEC9] font-mono text-sm">
                        ₹{grandTotal.toLocaleString('en-IN')}
                      </strong>{' '}
                      • Production Gateway ({billingName})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCheckoutStep('verify')}
                    className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                </div>

                {/* Official Cashfree V3 Gateway Summary Box */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-black text-[#2D3436] dark:text-white">
                          Cashfree PG V3 (Live Production)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          UPI QR • Google Pay • PhonePe • Paytm • Cards • Net Banking
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-black text-[10px] uppercase">
                      256-Bit SSL
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#182026] border border-slate-200/80 dark:border-slate-800">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">
                        Billed To
                      </span>
                      <span className="font-bold text-[#2D3436] dark:text-white truncate block">
                        {billingName}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#182026] border border-slate-200/80 dark:border-slate-800">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">
                        Total Payable (Incl. GST)
                      </span>
                      <span className="font-mono font-black text-[#0984E3] dark:text-[#00CEC9] text-sm">
                        ₹{grandTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Click the button below to open the official <strong>Cashfree Payment Gateway</strong> window. Once your payment is completed and verified by Cashfree, your subscription and GST invoice will be activated automatically.
                  </p>
                </div>

                {/* Launch Real Cashfree V3 Modal Button */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleExecuteCheckout}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-500 to-[#0984E3] hover:opacity-95 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-600/30 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Opening Cashfree Payment Gateway...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Pay ₹{grandTotal.toLocaleString('en-IN')} via Cashfree Gateway</span>
                      </>
                    )}
                  </button>
                  <p className="text-[10px] text-slate-400 text-center">
                    Powered by Cashfree Payments India • Live Order &amp; Bank Reference Verification
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

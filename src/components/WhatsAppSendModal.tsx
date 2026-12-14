import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Send,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  ShoppingCart,
  FileText,
  ExternalLink,
  RefreshCw,
  Settings,
  Lock,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency } from '../utils/formatters';

export interface WhatsAppSendPayload {
  recipientPhone: string;
  recipientName: string;
  documentType: 'invoice' | 'quotation' | 'payment_reminder' | 'order_receipt';
  documentNumber: string;
  amount: number;
  balanceDue?: number;
  pdfIncluded?: boolean;
  defaultMessage?: string;
}

interface WhatsAppSendModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: WhatsAppSendPayload;
  onNavigateToSettings?: () => void;
}

export const WhatsAppSendModal: React.FC<WhatsAppSendModalProps> = ({
  isOpen,
  onClose,
  payload,
  onNavigateToSettings,
}) => {
  const { business, addToCart, setActiveView, refreshSubscriptionSummary } = useShop();

  const [loadingStatus, setLoadingStatus] = useState(false);
  const [waStatus, setWaStatus] = useState<any>(null);
  const [selectedMethod, setSelectedMethod] = useState<'vyaparrise' | 'my_whatsapp' | 'manual_share'>('vyaparrise');
  const [phoneInput, setPhoneInput] = useState(payload.recipientPhone || '');
  const [messageText, setMessageText] = useState('');
  const [includePdf, setIncludePdf] = useState(payload.pdfIncluded !== false);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{
    status: 'idle' | 'sent' | 'delivered' | 'failed' | 'quota_exhausted';
    message?: string;
    logId?: string;
    methodUsed?: string;
  }>({ status: 'idle' });
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => `wa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  // Generate default preview text matching Section 6 specification
  useEffect(() => {
    if (!isOpen) return;
    setPhoneInput(payload.recipientPhone || '');
    setIdempotencyKey(`wa_${payload.documentNumber}_${Date.now()}`);
    setSendResult({ status: 'idle' });

    if (payload.defaultMessage) {
      setMessageText(payload.defaultMessage);
    } else {
      const custName = payload.recipientName || 'Valued Customer';
      const docLabel =
        payload.documentType === 'quotation'
          ? 'quotation'
          : payload.documentType === 'payment_reminder'
          ? 'payment reminder'
          : 'invoice';
      const dueLine =
        payload.balanceDue && payload.balanceDue > 0
          ? `\nBalance Due: ${formatCurrency(payload.balanceDue)}`
          : '\nPayment Status: PAID';
      const upiLine = business.upiId ? `\nPay via UPI: ${business.upiId}` : '';

      setMessageText(
        `Hello ${custName},\n\nThank you for shopping with ${business.name}.\n\nYour ${docLabel} #${payload.documentNumber} is ready.\n\nInvoice Amount: ${formatCurrency(payload.amount)}${dueLine}${upiLine}\n\nThank you for your business!\n— ${business.name} (${business.phone})`
      );
    }
  }, [isOpen, payload, business.name, business.phone, business.upiId]);

  // Fetch WhatsApp Connect status & real-time quota from backend
  useEffect(() => {
    if (!isOpen) return;
    setLoadingStatus(true);
    fetch(`/api/whatsapp/status?businessId=${encodeURIComponent(business.id)}`)
      .then((r) => r.json())
      .then((data) => {
        setWaStatus(data);
        const conn = data?.connection;
        if (conn) {
          const mA = conn.vyaparriseEnabled && conn.vyaparriseConnected;
          const mB = conn.myWhatsappEnabled && conn.myWhatsappConnected;
          if (mA && mB) {
            setSelectedMethod(conn.defaultMethod === 'my_whatsapp' ? 'my_whatsapp' : 'vyaparrise');
          } else if (mA) {
            setSelectedMethod('vyaparrise');
          } else if (mB) {
            setSelectedMethod('my_whatsapp');
          } else {
            setSelectedMethod('vyaparrise');
          }
        }
      })
      .catch((err) => console.warn('Failed to fetch WhatsApp status:', err))
      .finally(() => setLoadingStatus(false));
  }, [isOpen, business.id]);

  if (!isOpen) return null;

  const rawConn = waStatus?.connection || {};
  const conn = {
    vyaparriseEnabled: rawConn.vyaparriseEnabled ?? rawConn.methodAVyaparise?.enabled ?? true,
    vyaparriseConnected: rawConn.vyaparriseConnected ?? rawConn.methodAVyaparise?.connected ?? true,
    vyaparrisePhone:
      rawConn.vyaparrisePhone ||
      rawConn.methodAVyaparise?.verifiedBusinessPhone ||
      '+91 98765 00001 (VYAPARRISE Official)',
    myWhatsappEnabled: rawConn.myWhatsappEnabled ?? rawConn.methodBMyWhatsApp?.enabled ?? false,
    myWhatsappConnected:
      rawConn.myWhatsappConnected ?? rawConn.methodBMyWhatsApp?.connected ?? false,
    myWhatsappPhone:
      rawConn.myWhatsappPhone || rawConn.methodBMyWhatsApp?.connectedPhone || '',
  };

  const rawQuota = waStatus?.quota || {};
  const quota = {
    planId: String(rawQuota.planId || waStatus?.planId || business.plan || 'starter'),
    planDailyLimit:
      rawQuota.planDailyLimit ??
      rawQuota.dailyPlanLimit ??
      (business.plan === 'pro' ? 10 : business.plan === 'business' ? -1 : 0),
    unlimited: Boolean(
      rawQuota.unlimited ?? rawQuota.whatsappUnlimited ?? business.plan === 'business'
    ),
    usedToday: Number(rawQuota.usedToday ?? business.whatsappMessagesSentToday ?? 0),
    usedThisMonth: Number(rawQuota.usedThisMonth ?? business.whatsappMessagesSentThisMonth ?? 0),
    addonRemaining: Number(
      rawQuota.addonRemaining ??
        rawQuota.addonMonthlyAllowance ??
        business.whatsappAddonMessagesAllowance ??
        0
    ),
    addonUnits: Number(rawQuota.addonUnits ?? business.whatsappAddonUnits ?? 0),
  };

  const isBothConnected =
    conn.vyaparriseEnabled &&
    conn.vyaparriseConnected &&
    conn.myWhatsappEnabled &&
    conn.myWhatsappConnected;
  const isNeitherConnected =
    !(conn.vyaparriseEnabled && conn.vyaparriseConnected) &&
    !(conn.myWhatsappEnabled && conn.myWhatsappConnected);

  const isMethodAQuotaExhausted =
    !quota.unlimited &&
    quota.usedToday >= quota.planDailyLimit &&
    (quota.addonRemaining || 0) <= 0;

  const handleBuyWhatsAppAddon = async () => {
    const addonPrice = waStatus?.addonConfig?.monthlyPrice || 99;
    const addonAllowance = waStatus?.addonConfig?.messagesPerMonth || 300;
    const nextRenewal = new Date(Date.now() + 30 * 86400000).toISOString();

    await addToCart({
      itemId: 'whatsapp_messaging_addon',
      itemType: 'whatsapp_addon',
      name: 'Automatic WhatsApp Messaging Add-on',
      description: `1 pack (+${addonAllowance} automatic WhatsApp Business messages/month)`,
      billingPeriod: 'monthly',
      quantity: 1,
      unitPrice: addonPrice,
      price: addonPrice,
      originalPrice: addonPrice,
      discountAmount: 0,
      renewalTerms: `Recurring ₹${addonPrice}/month for ${addonAllowance} automatic WhatsApp messages.`,
      nextRenewalDate: nextRenewal,
      metadata: {
        entitlementPerUnit: addonAllowance,
        totalEntitlement: addonAllowance,
        entitlementUnitLabel: 'automatic WhatsApp messages/month',
      },
    });
    onClose();
    setActiveView('cart');
  };

  const handleSend = async () => {
    if (sending) return; // Duplicate click protection
    const cleanDigits = phoneInput.replace(/\D/g, '');
    if (!cleanDigits || cleanDigits.length < 10) {
      setSendResult({
        status: 'failed',
        message: 'Please enter a valid 10-digit customer WhatsApp mobile number.',
      });
      return;
    }

    // Manual device share fallback (Free for Starter & all plans)
    if (selectedMethod === 'manual_share') {
      const formattedPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
      if (navigator.share) {
        try {
          await navigator.share({
            title: `${business.name} - #${payload.documentNumber}`,
            text: messageText,
          });
          setSendResult({
            status: 'sent',
            message: 'Shared via device share menu.',
            methodUsed: 'manual_share',
          });
          return;
        } catch {
          // Fall through to wa.me link
        }
      }
      const waLink = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(messageText)}`;
      const a = document.createElement('a');
      a.href = waLink;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      setSendResult({
        status: 'sent',
        message: 'Opened WhatsApp manual share in a new tab.',
        methodUsed: 'manual_share',
      });
      return;
    }

    setSending(true);
    setSendResult({ status: 'idle' });

    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          method: selectedMethod,
          recipientPhone: cleanDigits,
          recipientName: payload.recipientName,
          documentType: payload.documentType,
          documentNumber: payload.documentNumber,
          amount: payload.amount,
          messagePreview: messageText,
          pdfAttached: includePdf,
          idempotencyKey,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'WHATSAPP_QUOTA_EXHAUSTED') {
          setSendResult({
            status: 'quota_exhausted',
            message: data.error || 'Your automatic WhatsApp quota is exhausted.',
          });
        } else {
          setSendResult({
            status: 'failed',
            message: data.error || 'Failed to send WhatsApp message. Quota was not deducted.',
          });
        }
        return;
      }

      // If Method B (Send from My WhatsApp), also trigger the connected number handoff
      if (selectedMethod === 'my_whatsapp') {
        const formattedPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
        const waLink = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(messageText)}`;
        const a = document.createElement('a');
        a.href = waLink;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }

      setSendResult({
        status: 'delivered',
        message:
          selectedMethod === 'vyaparrise'
            ? `Delivered automatically via VYAPARRISE Official WhatsApp Business API (${conn.vyaparrisePhone}).`
            : `Sent from your connected WhatsApp Business number (${conn.myWhatsappPhone || business.phone}).`,
        logId: data.log?.id,
        methodUsed: selectedMethod,
      });

      refreshSubscriptionSummary();
    } catch (err: any) {
      setSendResult({
        status: 'failed',
        message: err.message || 'Network error while sending WhatsApp message.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#1E272E] rounded-3xl max-w-xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 my-auto">
        {/* Top Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black tracking-tight">
                  Send via WhatsApp Connect
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-white/20">
                  #{payload.documentNumber}
                </span>
              </div>
              <p className="text-xs text-white/90">
                Choose your sending method, review the message preview, and send with delivery tracking.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Quota & Plan Entitlement Strip */}
          <div className="p-3 rounded-2xl bg-[#F5F6FA] dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0984E3] shrink-0" />
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Plan:{' '}
                <span className="uppercase text-[#0984E3] font-black">
                  {quota.planId === 'pro' ? 'Professional' : quota.planId}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {quota.unlimited ? (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  Fair-Use Unlimited Automatic WhatsApp
                </span>
              ) : (
                <>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                      isMethodAQuotaExhausted
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-blue-100 text-[#0984E3] dark:bg-blue-950/60 dark:text-cyan-300'
                    }`}
                  >
                    Daily Auto Quota: {quota.usedToday} / {quota.planDailyLimit} today
                  </span>
                  {quota.addonRemaining > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800">
                      Add-on Balance: {quota.addonRemaining} msgs left
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Neither Method Connected Notice */}
          {isNeitherConnected && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    WhatsApp Business Account Not Connected
                  </p>
                  <p className="text-amber-700 dark:text-amber-300/90 mt-0.5">
                    Connect VYAPARRISE Official API or your own WhatsApp Business number in Settings.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onNavigateToSettings) onNavigateToSettings();
                  else setActiveView('settings');
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                Connect WhatsApp
              </button>
            </div>
          )}

          {/* TWO-METHOD SELECTION SYSTEM */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Select Sending Method {isBothConnected && '(Both Connected)'}
              </label>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onNavigateToSettings) onNavigateToSettings();
                  else setActiveView('settings');
                }}
                className="text-[11px] font-bold text-[#0984E3] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Settings className="w-3 h-3" />
                Configure in WhatsApp Connect
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Method A: Send via VYAPARRISE */}
              <button
                type="button"
                onClick={() => setSelectedMethod('vyaparrise')}
                className={`p-3.5 rounded-2xl border-2 text-left transition flex flex-col justify-between cursor-pointer ${
                  selectedMethod === 'vyaparrise'
                    ? 'border-[#0984E3] bg-[#0984E3]/5 dark:bg-[#0984E3]/15 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#0984E3]" />
                      Send via VYAPARRISE
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-[#0984E3] text-white">
                      Method A • Auto API
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    1-click automatic delivery via verified VYAPARRISE WhatsApp Business Platform API.
                  </p>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[10.5px]">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    ● {conn.vyaparriseConnected ? 'API Connected' : 'Disconnected'}
                  </span>
                  <span className="font-mono font-bold text-slate-600 dark:text-slate-300">
                    {quota.unlimited
                      ? 'Unlimited*'
                      : `${Math.max(0, quota.planDailyLimit - quota.usedToday) + (quota.addonRemaining || 0)} left`}
                  </span>
                </div>
              </button>

              {/* Method B: Send from My WhatsApp */}
              <button
                type="button"
                onClick={() => setSelectedMethod('my_whatsapp')}
                className={`p-3.5 rounded-2xl border-2 text-left transition flex flex-col justify-between cursor-pointer ${
                  selectedMethod === 'my_whatsapp'
                    ? 'border-[#00CEC9] bg-[#00CEC9]/10 dark:bg-[#00CEC9]/15 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-teal-600 dark:text-[#00CEC9]" />
                      Send from My WhatsApp
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-teal-600 text-white">
                      Method B • My Number
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Send directly from your own connected shop WhatsApp Business account.
                  </p>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[10.5px]">
                  <span
                    className={`font-semibold ${
                      conn.myWhatsappConnected
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    ● {conn.myWhatsappConnected ? conn.myWhatsappPhone || 'Connected' : 'Not Connected'}
                  </span>
                  <span className="font-bold text-teal-700 dark:text-[#00CEC9]">
                    Direct Send
                  </span>
                </div>
              </button>
            </div>

            {/* Starter / Free Manual Share Option */}
            <div className="flex items-center justify-between pt-1 px-1">
              <span className="text-[11px] text-slate-500">
                On Starter plan without automation? You can always use free manual phone sharing:
              </span>
              <button
                type="button"
                onClick={() => setSelectedMethod('manual_share')}
                className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                  selectedMethod === 'manual_share'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                Free Manual Share
              </button>
            </div>
          </div>

          {/* Method A Quota Exhausted / Starter Add-on Upsell Card */}
          {selectedMethod === 'vyaparrise' && isMethodAQuotaExhausted && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-300 dark:border-amber-800 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                  <h4 className="text-xs font-black text-amber-950 dark:text-amber-200">
                    {quota.planId === 'starter'
                      ? 'Automatic WhatsApp Messaging is not included in Starter Plan'
                      : `Daily Quota Exhausted (${quota.usedToday}/${quota.planDailyLimit} messages used today)`}
                  </h4>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-200/80 text-amber-900">
                  ₹{waStatus?.addonConfig?.monthlyPrice || 99}/mo Add-on
                </span>
              </div>
              <p className="text-[11.5px] text-amber-800 dark:text-amber-300 leading-relaxed">
                Unlock <strong>+300 Automatic WhatsApp Business Messages/month</strong> with the{' '}
                <strong>Automatic WhatsApp Messaging Add-on</strong>, or switch to{' '}
                <strong>Free Manual Share</strong> below.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleBuyWhatsAppAddon}
                  className="px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Buy Automatic WhatsApp Add-on (₹{waStatus?.addonConfig?.monthlyPrice || 99}/mo)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod('manual_share')}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
                >
                  Use Free Manual Share Instead
                </button>
              </div>
            </div>
          )}

          {/* Recipient Phone & PDF Attachment Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Customer WhatsApp Number *
              </label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full px-3.5 py-2 text-xs font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <FileText className="w-4 h-4 text-[#0984E3]" />
                  Attach GST PDF Invoice
                </span>
                <input
                  type="checkbox"
                  checked={includePdf}
                  onChange={(e) => setIncludePdf(e.target.checked)}
                  className="w-4 h-4 accent-[#0984E3] rounded cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* MESSAGE PREVIEW BOX (Section 6 Requirement) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                WhatsApp Message Preview (Editable before sending)
              </label>
              <span className="text-[10.5px] font-semibold text-slate-400">
                Template: Approved Business Invoice
              </span>
            </div>
            <div className="rounded-2xl border-2 border-emerald-500/30 bg-[#ECFDF5]/60 dark:bg-emerald-950/20 p-3">
              <textarea
                rows={6}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="w-full bg-transparent text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none resize-none leading-relaxed"
              />
              {includePdf && (
                <div className="mt-2 pt-2 border-t border-emerald-500/20 flex items-center justify-between text-[11px] text-emerald-800 dark:text-emerald-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Attachment: {payload.documentNumber}_A4_GST_Invoice.pdf
                  </span>
                  <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-emerald-500/15">
                    PDF Ready
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Send Status Feedback */}
          {sendResult.status !== 'idle' && (
            <div
              className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                sendResult.status === 'delivered' || sendResult.status === 'sent'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              {sendResult.status === 'delivered' || sendResult.status === 'sent' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-extrabold">
                  {sendResult.status === 'delivered'
                    ? 'Message Delivered & Logged!'
                    : sendResult.status === 'sent'
                    ? 'Message Dispatched!'
                    : 'Delivery Stopped'}
                </p>
                <p className="mt-0.5 leading-snug">{sendResult.message}</p>
                {sendResult.logId && (
                  <p className="text-[10px] font-mono opacity-75 mt-1">
                    Delivery Log ID: {sendResult.logId}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Footer Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Close
            </button>

            <div className="flex items-center gap-2">
              {sendResult.status === 'failed' && (
                <button
                  type="button"
                  onClick={() => {
                    setIdempotencyKey(`wa_retry_${Date.now()}`);
                    handleSend();
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Send
                </button>
              )}

              <button
                type="button"
                disabled={
                  sending ||
                  loadingStatus ||
                  (selectedMethod === 'vyaparrise' && isMethodAQuotaExhausted)
                }
                onClick={handleSend}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:brightness-105 disabled:opacity-50 text-white text-xs font-black flex items-center gap-2 shadow-md shadow-[#0984E3]/25 transition cursor-pointer"
              >
                {sending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Sending Message...</span>
                  </>
                ) : selectedMethod === 'vyaparrise' ? (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send via VYAPARRISE Auto API</span>
                  </>
                ) : selectedMethod === 'my_whatsapp' ? (
                  <>
                    <ExternalLink className="w-4 h-4" />
                    <span>Send from My WhatsApp</span>
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-4 h-4" />
                    <span>Share Manually (Free)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default WhatsAppSendModal;

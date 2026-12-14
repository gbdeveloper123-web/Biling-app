import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Sparkles,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShoppingCart,
  ShieldCheck,
  Send,
  Link2,
  Unlink,
  History,
  FileText,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatDate, formatCurrency } from '../utils/formatters';
import { WhatsAppSendModal } from './WhatsAppSendModal';

export const WhatsAppConnectPanel: React.FC = () => {
  const { business, addToCart, setActiveView } = useShop();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [waData, setWaData] = useState<any>(null);
  const [myPhoneInput, setMyPhoneInput] = useState(business.phone || '');
  const [myBusinessNameInput, setMyBusinessNameInput] = useState(business.name || '');
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/whatsapp/status?businessId=${encodeURIComponent(business.id)}`);
      const data = await res.json();
      setWaData(data);
      if (data?.connection?.myWhatsappPhone) {
        setMyPhoneInput(data.connection.myWhatsappPhone);
      }
      if (data?.connection?.myWhatsappBusinessName) {
        setMyBusinessNameInput(data.connection.myWhatsappBusinessName);
      }
    } catch (err) {
      console.warn('Error loading WhatsApp Connect status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, [business.id]);

  const handleAction = async (action: string, extraPayload: Record<string, any> = {}) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/whatsapp/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          action,
          ...extraPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update WhatsApp connection');
      setWaData((prev: any) => ({ ...prev, connection: data.connection }));
      setFeedback({ type: 'success', text: 'WhatsApp Connect settings updated.' });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Action failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleBuyWhatsAppAddon = async () => {
    const addonPrice = waData?.addonConfig?.monthlyPrice || 99;
    const addonAllowance = waData?.addonConfig?.messagesPerMonth || 300;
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
    setActiveView('cart');
  };

  const rawConn = waData?.connection || {};
  const conn = {
    vyaparriseEnabled: rawConn.vyaparriseEnabled ?? rawConn.methodAVyaparise?.enabled ?? true,
    vyaparriseConnected: rawConn.vyaparriseConnected ?? rawConn.methodAVyaparise?.connected ?? true,
    vyaparrisePhone:
      rawConn.vyaparrisePhone ||
      rawConn.methodAVyaparise?.verifiedBusinessPhone ||
      '+91 98765 00001 (VYAPARRISE Official)',
    vyaparriseWabaId:
      rawConn.vyaparriseWabaId ||
      rawConn.methodAVyaparise?.wabaId ||
      'WABA-VYAPARRISE-884120',
    myWhatsappEnabled: rawConn.myWhatsappEnabled ?? rawConn.methodBMyWhatsApp?.enabled ?? false,
    myWhatsappConnected:
      rawConn.myWhatsappConnected ?? rawConn.methodBMyWhatsApp?.connected ?? false,
    myWhatsappPhone:
      rawConn.myWhatsappPhone || rawConn.methodBMyWhatsApp?.connectedPhone || '',
    myWhatsappBusinessName:
      rawConn.myWhatsappBusinessName ||
      rawConn.methodBMyWhatsApp?.accountBusinessName ||
      business.name,
    defaultMethod: rawConn.defaultMethod || 'ask_both',
    autoSendOnInvoice:
      rawConn.autoSendOnInvoice ?? rawConn.methodAVyaparise?.autoSendOnInvoiceCreate ?? false,
    includePdfLink: rawConn.includePdfLink ?? rawConn.methodBMyWhatsApp?.includePdfLink ?? true,
    includePaymentLink:
      rawConn.includePaymentLink ?? rawConn.methodBMyWhatsApp?.includePaymentLink ?? true,
  };

  const rawQuota = waData?.quota || {};
  const quota = {
    planId: String(rawQuota.planId || waData?.planId || business.plan || 'starter'),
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

  const logs: any[] = waData?.logs || rawConn.deliveryLogs || [];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1E272E] via-[#0984E3] to-[#00CEC9] p-5 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-black uppercase tracking-wider">
            <MessageSquare className="w-3 h-3" />
            WhatsApp Connect • Two-Method Messaging Engine
          </div>
          <h3 className="text-lg sm:text-xl font-black tracking-tight">
            Connected Business Messaging &amp; Invoice Automation
          </h3>
          <p className="text-xs text-white/85 max-w-2xl leading-relaxed">
            Configure both <strong>Send via VYAPARRISE</strong> (Official WhatsApp Business API with automatic delivery &amp; logs) and <strong>Send from My WhatsApp</strong> (your shop’s own WhatsApp Business number).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTestModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white text-[#0984E3] hover:bg-blue-50 text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Test WhatsApp Send
          </button>
          <button
            type="button"
            onClick={loadStatus}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
            title="Refresh Connection & Quota"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TWO CONNECTION CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* CARD 1: SEND VIA VYAPARRISE (METHOD A) */}
        <div className="rounded-2xl border-2 border-[#0984E3]/40 bg-white dark:bg-[#1E272E] p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      Card 1: Send via VYAPARRISE
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-[#0984E3] text-white">
                      Method A
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Official VYAPARRISE WhatsApp Business Platform API
                  </p>
                </div>
              </div>

              {/* Enable/Disable Toggle */}
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {conn.vyaparriseEnabled ? 'Enabled' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  checked={!!conn.vyaparriseEnabled}
                  onChange={(e) =>
                    handleAction('toggle_vyaparrise', { enabled: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:bg-[#0984E3] relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-5" />
              </label>
            </div>

            {/* Connection Details Box */}
            <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Connection Status:</span>
                <span
                  className={`font-extrabold flex items-center gap-1 ${
                    conn.vyaparriseConnected
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-500'
                  }`}
                >
                  ● {conn.vyaparriseConnected ? 'Verified & Connected' : 'Disconnected'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Verified Sender Number:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {conn.vyaparrisePhone}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">WABA Account ID:</span>
                <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {conn.vyaparriseWabaId}
                </span>
              </div>
            </div>

            {/* Daily Quota & Add-on Entitlement Meter */}
            <div className="p-3.5 rounded-xl border border-[#0984E3]/25 bg-blue-50/40 dark:bg-blue-950/20 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#0984E3]" />
                  Plan Entitlement ({quota.planId.toUpperCase()})
                </span>
                <span className="font-mono font-black text-[#0984E3]">
                  {quota.unlimited
                    ? 'Fair-Use Unlimited'
                    : `${quota.usedToday} / ${quota.planDailyLimit} used today`}
                </span>
              </div>

              {!quota.unlimited && (
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#0984E3] to-[#00CEC9] transition-all"
                    style={{
                      width: `${
                        quota.planDailyLimit > 0
                          ? Math.min(100, Math.round((quota.usedToday / quota.planDailyLimit) * 100))
                          : 100
                      }%`,
                    }}
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">
                  Add-on Quota Remaining:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {quota.addonRemaining || 0} messages
                  </strong>
                </span>
                <span className="text-slate-500">
                  Sent This Month: <strong>{quota.usedThisMonth || 0}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Card 1 Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              {conn.vyaparriseConnected ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleAction('disconnect_vyaparrise')}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Disconnect API
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleAction('connect_vyaparrise')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Reconnect VYAPARRISE API
                </button>
              )}
            </div>

            {!quota.unlimited && (
              <button
                type="button"
                onClick={handleBuyWhatsAppAddon}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Buy WhatsApp Add-on (₹{waData?.addonConfig?.monthlyPrice || 99}/mo)
              </button>
            )}
          </div>
        </div>

        {/* CARD 2: SEND FROM MY WHATSAPP (METHOD B) */}
        <div className="rounded-2xl border-2 border-[#00CEC9]/50 bg-white dark:bg-[#1E272E] p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#00CEC9]/15 text-teal-600 dark:text-[#00CEC9] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      Card 2: Send from My WhatsApp
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-teal-600 text-white">
                      Method B
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Connect your shop’s own WhatsApp Business number
                  </p>
                </div>
              </div>

              {/* Enable/Disable Toggle */}
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {conn.myWhatsappEnabled ? 'Enabled' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  checked={!!conn.myWhatsappEnabled}
                  onChange={(e) =>
                    handleAction('toggle_my_whatsapp', { enabled: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:bg-teal-600 relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-5" />
              </label>
            </div>

            {/* Connection Details Box */}
            <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Account Status:</span>
                <span
                  className={`font-extrabold ${
                    conn.myWhatsappConnected
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  ● {conn.myWhatsappConnected ? 'Connected & Verified' : 'Not Connected'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Connected Shop Number:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {conn.myWhatsappConnected && conn.myWhatsappPhone
                    ? conn.myWhatsappPhone
                    : 'No number linked'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Business Profile Name:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {conn.myWhatsappBusinessName || business.name}
                </span>
              </div>
            </div>

            {/* Sharing Preferences */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-extrabold text-slate-800 dark:text-slate-200">
                Sharing Preferences
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-slate-600 dark:text-slate-400">
                  Include GST Invoice PDF Link in message
                </span>
                <input
                  type="checkbox"
                  checked={conn.includePdfLink !== false}
                  onChange={(e) =>
                    handleAction('update_preferences', { includePdfLink: e.target.checked })
                  }
                  className="w-4 h-4 accent-teal-600 rounded"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-slate-600 dark:text-slate-400">
                  Include Instant UPI Payment Details
                </span>
                <input
                  type="checkbox"
                  checked={conn.includePaymentLink !== false}
                  onChange={(e) =>
                    handleAction('update_preferences', { includePaymentLink: e.target.checked })
                  }
                  className="w-4 h-4 accent-teal-600 rounded"
                />
              </label>
            </div>
          </div>

          {/* Card 2 Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {conn.myWhatsappConnected ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConnectModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  Reconnect / Change Number
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleAction('disconnect_my_whatsapp')}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConnectModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                Connect My WhatsApp Business Account
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Default Method Selection Rule Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E272E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
            Default Method Selection Behavior
          </h4>
          <p className="text-xs text-slate-500">
            When both Method A (VYAPARRISE) and Method B (My WhatsApp) are enabled, choose how the invoice send modal behaves.
          </p>
        </div>
        <select
          value={conn.defaultMethod || 'ask_both'}
          onChange={(e) =>
            handleAction('update_preferences', { defaultMethod: e.target.value })
          }
          className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
        >
          <option value="ask_both">Ask every time when both methods are enabled</option>
          <option value="vyaparrise">Prefer Method A: Send via VYAPARRISE</option>
          <option value="my_whatsapp">Prefer Method B: Send from My WhatsApp</option>
        </select>
      </div>

      {/* WHATSAPP MESSAGE DELIVERY HISTORY & LOGS */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E272E] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#0984E3]" />
              WhatsApp Delivery History &amp; Sending Logs
            </h4>
            <p className="text-xs text-slate-500">
              Real-time log of automatic API deliveries and connected business shares. Failed messages never deduct your quota.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            Showing {logs.length} recent dispatches
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
            <FileText className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              No WhatsApp messages logged yet.
            </p>
            <p className="text-[11px] text-slate-400">
              Send an invoice from Billing or click &ldquo;Test WhatsApp Send&rdquo; above to see live delivery logs.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10.5px] uppercase text-slate-400 font-extrabold">
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Document</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Quota Used</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {log.recipientName}
                      </div>
                      <div className="font-mono text-[10.5px] text-slate-500">
                        {log.recipientPhone}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono font-bold text-[#0984E3]">
                        #{log.documentNumber}
                      </span>
                      <span className="ml-1.5 text-slate-500">
                        ({formatCurrency(log.amount || 0)})
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          log.method === 'vyaparrise'
                            ? 'bg-blue-50 text-[#0984E3] dark:bg-blue-950/50 dark:text-cyan-300'
                            : 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300'
                        }`}
                      >
                        {log.method === 'vyaparrise' ? 'VYAPARRISE API' : 'My WhatsApp'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          log.status === 'delivered' || log.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      {log.quotaDeducted ? (
                        <span className="text-[#0984E3]">1 msg ({log.quotaSource})</span>
                      ) : (
                        <span className="text-slate-400">0 (Free / Not Deducted)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Connect My WhatsApp Modal */}
      {connectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-3xl max-w-md w-full p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-teal-600" />
                Connect My WhatsApp Business
              </h4>
              <button
                type="button"
                onClick={() => setConnectModalOpen(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Authorize your shop’s WhatsApp Business number so you can dispatch invoices and reminders directly from your own business account.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  WhatsApp Business Mobile Number *
                </label>
                <input
                  type="tel"
                  value={myPhoneInput}
                  onChange={(e) => setMyPhoneInput(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Verified Business Display Name *
                </label>
                <input
                  type="text"
                  value={myBusinessNameInput}
                  onChange={(e) => setMyBusinessNameInput(e.target.value)}
                  placeholder={business.name}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConnectModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handleAction('connect_my_whatsapp', {
                    phone: myPhoneInput,
                    businessName: myBusinessNameInput,
                  });
                  setConnectModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Verify &amp; Connect Number
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Test WhatsApp Send Modal */}
      <WhatsAppSendModal
        isOpen={testModalOpen}
        onClose={() => {
          setTestModalOpen(false);
          loadStatus();
        }}
        payload={{
          recipientPhone: business.phone || '9876543210',
          recipientName: 'Rahul Sharma',
          documentType: 'invoice',
          documentNumber: 'INV-001',
          amount: 2500,
          balanceDue: 0,
          pdfIncluded: true,
        }}
      />
    </div>
  );
};
export default WhatsAppConnectPanel;

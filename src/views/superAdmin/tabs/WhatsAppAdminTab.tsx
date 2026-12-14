import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  ShieldCheck,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileText,
  Activity,
  Server,
  Sliders,
} from 'lucide-react';
import { TenantBusiness } from '../../../types/superAdmin';
import { formatDate, formatCurrency } from '../../../utils/formatters';

interface WhatsAppAdminTabProps {
  businesses: TenantBusiness[];
}

export const WhatsAppAdminTab: React.FC<WhatsAppAdminTabProps> = ({ businesses }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [adminData, setAdminData] = useState<any>(null);

  // Editable provider & quota fields
  const [providerName, setProviderName] = useState('Meta Cloud API (Official VYAPARRISE WABA)');
  const [wabaId, setWabaId] = useState('WABA-VYAPARRISE-884120');
  const [verifiedPhone, setVerifiedPhone] = useState('+91 98765 00001');
  const [providerActive, setProviderActive] = useState(true);
  const [starterDailyQuota, setStarterDailyQuota] = useState(0);
  const [proDailyQuota, setProDailyQuota] = useState(10);
  const [businessFairUseDailyLimit, setBusinessFairUseDailyLimit] = useState(1000);
  const [addonMonthlyPrice, setAddonMonthlyPrice] = useState(99);
  const [addonMessagesPerMonth, setAddonMessagesPerMonth] = useState(300);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/super-admin/whatsapp/config');
      if (res.ok) {
        const data = await res.json();
        setAdminData(data);
        if (data.config) {
          setProviderName(data.config.providerName || 'Meta Cloud API (Official VYAPARRISE WABA)');
          setWabaId(data.config.wabaId || 'WABA-VYAPARRISE-884120');
          setVerifiedPhone(data.config.verifiedPhone || '+91 98765 00001');
          setProviderActive(data.config.providerActive !== false);
          setStarterDailyQuota(data.config.starterDailyQuota ?? 0);
          setProDailyQuota(data.config.proDailyQuota ?? 10);
          setBusinessFairUseDailyLimit(data.config.businessFairUseDailyLimit ?? 1000);
          setAddonMonthlyPrice(data.config.addonMonthlyPrice ?? 99);
          setAddonMessagesPerMonth(data.config.addonMessagesPerMonth ?? 300);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch Super Admin WhatsApp config:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/super-admin/whatsapp/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerName,
          wabaId,
          verifiedPhone,
          providerActive,
          starterDailyQuota: Number(starterDailyQuota),
          proDailyQuota: Number(proDailyQuota),
          businessFairUseDailyLimit: Number(businessFairUseDailyLimit),
          addonMonthlyPrice: Number(addonMonthlyPrice),
          addonMessagesPerMonth: Number(addonMessagesPerMonth),
        }),
      });
      if (res.ok) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
        loadConfig();
      }
    } finally {
      setSaving(false);
    }
  };

  const logs: any[] = adminData?.logs || [];
  const templates: any[] = adminData?.config?.templates || [
    {
      id: 'tmpl_inv_01',
      name: 'vyaparrise_gst_invoice_v1',
      category: 'UTILITY',
      status: 'APPROVED',
      body: 'Hello {{1}}, Thank you for shopping with {{2}}. Your invoice #{{3}} for ₹{{4}} is ready.',
    },
    {
      id: 'tmpl_rem_01',
      name: 'vyaparrise_payment_reminder_v1',
      category: 'UTILITY',
      status: 'APPROVED',
      body: 'Hello {{1}}, Friendly reminder from {{2}}: Balance of ₹{{3}} against Invoice #{{4}} is due.',
    },
    {
      id: 'tmpl_quot_01',
      name: 'vyaparrise_quotation_v1',
      category: 'UTILITY',
      status: 'APPROVED',
      body: 'Hello {{1}}, Your estimate/quotation #{{2}} for ₹{{3}} from {{4}} is ready for review.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#0984E3]" />
            <span>WhatsApp Business Platform &amp; Quota Governance</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Control VYAPARRISE Official WhatsApp API provider settings, plan-wise daily messaging quotas, Add-on pricing, approved templates, and delivery logs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedSuccess && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Saved &amp; Synced!
            </span>
          )}
          <button
            type="button"
            onClick={loadConfig}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            API Provider Status
          </span>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-base font-black text-emerald-600 flex items-center gap-1.5">
              ● {providerActive ? 'Operational' : 'Paused'}
            </span>
            <Server className="w-4 h-4 text-[#0984E3]" />
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">{verifiedPhone}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Plan Daily Quotas
          </span>
          <div className="mt-1 text-base font-black text-slate-900">
            {starterDailyQuota} / {proDailyQuota} / Unlimited*
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Starter / Pro / Business</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            WhatsApp Add-on Pricing
          </span>
          <div className="mt-1 text-base font-black text-[#0984E3] font-mono">
            ₹{addonMonthlyPrice}/mo ({addonMessagesPerMonth} msgs)
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Super Admin Controlled</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Total Dispatched Logs
          </span>
          <div className="mt-1 text-base font-black text-slate-900 font-mono">
            {adminData?.totalMessagesSent ?? logs.length} Messages
          </div>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">
            0 Quota Deducted on Failures
          </p>
        </div>
      </div>

      {/* Provider, Quotas & Add-on Configuration Form */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#0984E3]" />
            1. WhatsApp Business API Provider &amp; Plan Quota Settings
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <span>VYAPARRISE Auto API Active</span>
            <input
              type="checkbox"
              checked={providerActive}
              onChange={(e) => setProviderActive(e.target.checked)}
              className="w-4 h-4 accent-[#0984E3] rounded"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Official WhatsApp Business API Provider
            </label>
            <input
              type="text"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-semibold text-slate-900"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Verified WABA Account ID
            </label>
            <input
              type="text"
              value={wabaId}
              onChange={(e) => setWabaId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Verified VYAPARRISE Sender Number
            </label>
            <input
              type="text"
              value={verifiedPhone}
              onChange={(e) => setVerifiedPhone(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Starter Plan Daily Quota
            </label>
            <input
              type="number"
              min={0}
              value={starterDailyQuota}
              onChange={(e) => setStarterDailyQuota(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-900"
            />
            <span className="text-[10px] text-slate-400">Default: 0 (Manual Only)</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Professional Plan Daily Quota
            </label>
            <input
              type="number"
              min={0}
              value={proDailyQuota}
              onChange={(e) => setProDailyQuota(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-[#0984E3]"
            />
            <span className="text-[10px] text-slate-400">Default: 10 messages/day</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Business Plan Fair-Use Cap/Day
            </label>
            <input
              type="number"
              min={100}
              value={businessFairUseDailyLimit}
              onChange={(e) => setBusinessFairUseDailyLimit(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-emerald-700"
            />
            <span className="text-[10px] text-slate-400">Fair-use Unlimited</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              WhatsApp Add-on Price (₹/mo)
            </label>
            <input
              type="number"
              min={1}
              value={addonMonthlyPrice}
              onChange={(e) => setAddonMonthlyPrice(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-900"
            />
            <span className="text-[10px] text-slate-400">Synced with Add-ons Store</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Add-on Allowance (Msgs/Mo)
            </label>
            <input
              type="number"
              min={10}
              value={addonMessagesPerMonth}
              onChange={(e) => setAddonMessagesPerMonth(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-900"
            />
            <span className="text-[10px] text-slate-400">Default: 300 msgs/month</span>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Configuration...' : 'Save WhatsApp Platform Settings'}</span>
          </button>
        </div>
      </form>

      {/* Approved Message Templates */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#0984E3]" />
          2. Approved WhatsApp Business Message Templates
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {templates.map((t) => (
            <div
              key={t.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#0984E3] truncate">{t.name}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                  {t.status}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed font-medium">{t.body}</p>
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Category: {t.category}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Business-Wise WhatsApp Usage Report & Delivery Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0984E3]" />
            3. Business-Wise WhatsApp Usage Report
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10.5px] uppercase text-slate-400 font-extrabold">
                  <th className="py-2 px-2.5">Business</th>
                  <th className="py-2 px-2.5">Plan</th>
                  <th className="py-2 px-2.5">Daily Limit</th>
                  <th className="py-2 px-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {businesses.map((b) => {
                  const limitLabel =
                    b.plan === 'business'
                      ? 'Fair-Use Unlimited'
                      : b.plan === 'pro'
                      ? `${proDailyQuota}/day`
                      : `${starterDailyQuota}/day (Manual)`;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-2.5">
                        <div className="font-bold text-slate-900">{b.name}</div>
                        <div className="text-[10.5px] text-slate-500">{b.phone}</div>
                      </td>
                      <td className="py-2.5 px-2.5 uppercase font-extrabold text-[#0984E3]">
                        {b.plan}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono font-semibold text-slate-700">
                        {limitLabel}
                      </td>
                      <td className="py-2.5 px-2.5 text-right">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Connected
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            4. Platform WhatsApp Delivery &amp; Failure Logs ({logs.length})
          </h2>
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No platform WhatsApp dispatches recorded in this session yet.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10.5px] uppercase text-slate-400 font-extrabold">
                    <th className="py-2 px-2">Time</th>
                    <th className="py-2 px-2">Recipient</th>
                    <th className="py-2 px-2">Method</th>
                    <th className="py-2 px-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-2 font-mono text-[10.5px] text-slate-500">
                        {formatDate(log.createdAt)}
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-bold text-slate-900">{log.recipientName}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          #{log.documentNumber} ({formatCurrency(log.amount || 0)})
                        </div>
                      </td>
                      <td className="py-2 px-2 uppercase text-[10px] font-black text-[#0984E3]">
                        {log.method}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default WhatsAppAdminTab;

import React, { useState } from 'react';
import {
  Puzzle,
  Gift,
  Plus,
  CheckCircle2,
  XCircle,
  GitBranch,
  FileText,
  Boxes,
  Bot,
  Users,
  MessageSquare,
  Crown,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  FreeAccessGrantRecord,
  PlatformAddOnsConfig,
  TenantBusiness,
} from '../../../types/superAdmin';
import { formatCurrency, formatDate } from '../../../utils/formatters';

interface AddOnsAdminTabProps {
  businesses: TenantBusiness[];
  addOnsConfig: PlatformAddOnsConfig | null;
  onSaveAddOnsConfig?: (updated: Partial<PlatformAddOnsConfig>, reason: string) => Promise<void>;
  onRecordAuditLog?: (action: string, targetName: string, newValue: string, reason: string) => void;
}

const INITIAL_FREE_GRANTS: FreeAccessGrantRecord[] = [
  {
    id: 'grant_101',
    businessId: 'biz_1',
    businessName: 'Sharma Kirana & Supermart',
    userName: 'Rajesh Sharma',
    grantType: 'addon',
    itemKey: 'extra_invoice_pack',
    itemName: 'Extra Invoice Pack (+100 Invoices)',
    quantity: 2,
    startDate: '2026-02-01',
    expiryDate: '2026-03-01',
    isLifetime: false,
    reason: 'Festival Volume Bonus',
    adminNote: 'Granted +200 extra invoices for Diwali billing surge',
    grantedBy: 'Super Admin',
    grantedAt: '2026-02-01T10:30:00.000Z',
    status: 'active',
  },
  {
    id: 'grant_102',
    businessId: 'biz_2',
    businessName: 'Metro Electronics Hub',
    userName: 'Vikram Patel',
    grantType: 'addon',
    itemKey: 'additional_branch',
    itemName: 'Additional Branch Add-on (+1 Branch)',
    quantity: 1,
    startDate: '2026-01-15',
    expiryDate: '2026-07-15',
    isLifetime: false,
    reason: 'VIP Early Adopter Partner',
    adminNote: 'Free branch slot for Noida Sector 18 outlet',
    grantedBy: 'Super Admin',
    grantedAt: '2026-01-15T14:00:00.000Z',
    status: 'active',
  },
];

export const AddOnsAdminTab: React.FC<AddOnsAdminTabProps> = ({
  businesses,
  addOnsConfig,
  onRecordAuditLog,
}) => {
  const [freeGrants, setFreeGrants] = useState<FreeAccessGrantRecord[]>(() => {
    try {
      const saved = localStorage.getItem('vyaparrise_superadmin_free_grants_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_FREE_GRANTS;
  });

  const [branchAddonPrice, setBranchAddonPrice] = useState(149);
  const [extraInvoicePackPrice, setExtraInvoicePackPrice] = useState(50);
  const [extraInvoicePackCount, setExtraInvoicePackCount] = useState(100);
  const [branchAddonActive, setBranchAddonActive] = useState(true);
  const [extraInvoicePackActive, setExtraInvoicePackActive] = useState(true);

  const [isGrantModalOpen, setIsGrantModalOpen] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState(businesses[0]?.id || '');
  const [grantType, setGrantType] = useState<'addon' | 'subscription_plan'>('addon');
  const [selectedItemKey, setSelectedItemKey] = useState<FreeAccessGrantRecord['itemKey']>(
    'extra_invoice_pack'
  );
  const [quantity, setQuantity] = useState(1);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState(() =>
    new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
  );
  const [isLifetime, setIsLifetime] = useState(false);
  const [reason, setReason] = useState('Promotional Offer / Customer Support');
  const [adminNote, setAdminNote] = useState('');
  const [searchGrant, setSearchGrant] = useState('');
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const saveGrants = (next: FreeAccessGrantRecord[]) => {
    setFreeGrants(next);
    try {
      localStorage.setItem('vyaparrise_superadmin_free_grants_v1', JSON.stringify(next));
    } catch {}
  };

  const itemCatalog: Record<
    FreeAccessGrantRecord['itemKey'],
    { label: string; category: 'addon' | 'subscription_plan'; defaultUnit: string }
  > = {
    extra_invoice_pack: {
      label: `Extra Invoice Pack (+${extraInvoicePackCount} Invoices @ ₹0 Free)`,
      category: 'addon',
      defaultUnit: 'Pack (+100 Invoices)',
    },
    additional_branch: {
      label: 'Additional Branch Add-on (+1 Branch)',
      category: 'addon',
      defaultUnit: 'Branch Slot',
    },
    additional_products_addon: {
      label: 'Additional Products Add-on (+2,000 Products)',
      category: 'addon',
      defaultUnit: 'Pack (+2,000 Products)',
    },
    ai_assistant_addon: {
      label: 'GOLDNIFI AI Assistant Add-on (+200 Requests)',
      category: 'addon',
      defaultUnit: 'Pack (+200 AI Requests)',
    },
    additional_staff_addon: {
      label: 'Additional Staff Add-on (+1 Staff Seat)',
      category: 'addon',
      defaultUnit: 'Staff Seat',
    },
    whatsapp_messaging_addon: {
      label: 'WhatsApp Messaging Add-on (+300 Auto Messages)',
      category: 'addon',
      defaultUnit: 'Pack (300 Messages)',
    },
    starter: {
      label: 'STARTER Subscription Plan (Complimentary)',
      category: 'subscription_plan',
      defaultUnit: 'Plan Subscription',
    },
    pro: {
      label: 'PROFESSIONAL Subscription Plan (Complimentary)',
      category: 'subscription_plan',
      defaultUnit: 'Plan Subscription',
    },
    business: {
      label: 'BUSINESS Subscription Plan (Complimentary)',
      category: 'subscription_plan',
      defaultUnit: 'Plan Subscription',
    },
  };

  const handleCreateFreeGrant = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBiz =
      businesses.find((b) => b.id === selectedBusinessId) || businesses[0];
    if (!targetBiz || !reason.trim()) return;

    const meta = itemCatalog[selectedItemKey];
    const newGrant: FreeAccessGrantRecord = {
      id: `grant_${Date.now()}`,
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      userName: targetBiz.ownerName,
      grantType,
      itemKey: selectedItemKey,
      itemName: meta.label,
      quantity: Math.max(1, Number(quantity) || 1),
      startDate,
      expiryDate: isLifetime ? 'lifetime' : expiryDate,
      isLifetime,
      reason: reason.trim(),
      adminNote: adminNote.trim() || undefined,
      grantedBy: 'Super Admin',
      grantedAt: new Date().toISOString(),
      status: 'active',
    };

    const updated = [newGrant, ...freeGrants];
    saveGrants(updated);
    onRecordAuditLog?.(
      'GRANT_FREE_ACCESS',
      targetBiz.name,
      `${newGrant.itemName} (Qty: ${newGrant.quantity})`,
      newGrant.reason
    );
    setIsGrantModalOpen(false);
    setBannerMsg(
      `✓ Free access granted to ${targetBiz.name}: ${newGrant.itemName} (Qty: ${newGrant.quantity}) without payment!`
    );
    setTimeout(() => setBannerMsg(null), 5000);
  };

  const handleRevokeGrant = (grant: FreeAccessGrantRecord) => {
    const revokeReason =
      window.prompt(
        `Enter reason for revoking free access (${grant.itemName}) from ${grant.businessName}:`,
        'Administrative revocation / term completed'
      ) || 'Revoked by Super Admin';

    const updated = freeGrants.map((g) =>
      g.id === grant.id
        ? {
            ...g,
            status: 'revoked' as const,
            revokedAt: new Date().toISOString(),
            revokeReason,
          }
        : g
    );
    saveGrants(updated);
    onRecordAuditLog?.(
      'REVOKE_FREE_ACCESS',
      grant.businessName,
      `Revoked ${grant.itemName}`,
      revokeReason
    );
    setBannerMsg(`Free access for ${grant.businessName} has been revoked and logged.`);
    setTimeout(() => setBannerMsg(null), 4000);
  };

  const filteredGrants = freeGrants.filter((g) => {
    if (!searchGrant.trim()) return true;
    const q = searchGrant.toLowerCase();
    return (
      g.businessName.toLowerCase().includes(q) ||
      (g.userName || '').toLowerCase().includes(q) ||
      g.itemName.toLowerCase().includes(q) ||
      g.reason.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Puzzle className="w-5 h-5 text-[#0984E3]" />
              <span>Add-ons Management &amp; Free Access Control</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
              SAC 997331 • 18% GST
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Configure VYAPARRISE add-ons (Additional Branch, Extra Invoice Pack ₹50/100 invoices, AI, Staff, WhatsApp) and grant complimentary access to any business without payment.
          </p>
        </div>

        <button
          onClick={() => setIsGrantModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:opacity-95 text-white font-black text-xs flex items-center gap-2 shadow-sm cursor-pointer shrink-0"
        >
          <Gift className="w-4 h-4" />
          <span>Grant Free Access (Add-on / Plan)</span>
        </button>
      </div>

      {bannerMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between">
          <span>{bannerMsg}</span>
          <button onClick={() => setBannerMsg(null)} className="text-emerald-600 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Approved Add-ons Catalog Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Extra Invoice Pack Add-on (₹50 for 100 Extra Invoices) */}
        <div className="p-5 rounded-2xl bg-white border-2 border-[#0984E3]/30 shadow-2xs space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0984E3] flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-50 text-[#0984E3]">
                  POPULAR TOP-UP
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-0.5">
                  Extra Invoice Pack Add-on
                </h3>
              </div>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={extraInvoicePackActive}
                onChange={(e) => setExtraInvoicePackActive(e.target.checked)}
                className="rounded text-[#0984E3]"
              />
              <span>{extraInvoicePackActive ? 'Active' : 'Paused'}</span>
            </label>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Allows merchants who reach their monthly invoice limit to immediately add{' '}
            <strong>+{extraInvoicePackCount} Extra Invoices</strong> for{' '}
            <strong>₹{extraInvoicePackPrice}</strong> (stackable multiple times).
          </p>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block">
                Pack Price (₹)
              </label>
              <input
                type="number"
                value={extraInvoicePackPrice}
                onChange={(e) => setExtraInvoicePackPrice(Number(e.target.value) || 50)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block">
                Extra Invoices / Pack
              </label>
              <input
                type="number"
                value={extraInvoicePackCount}
                onChange={(e) => setExtraInvoicePackCount(Number(e.target.value) || 100)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono font-bold text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* 2. Additional Branch Add-on */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <GitBranch className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-700">
                  MULTI-STORE EXPANSION
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-0.5">
                  Additional Branch Add-on
                </h3>
              </div>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={branchAddonActive}
                onChange={(e) => setBranchAddonActive(e.target.checked)}
                className="rounded text-[#0984E3]"
              />
              <span>{branchAddonActive ? 'Active' : 'Paused'}</span>
            </label>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Adds <strong>+1 Active Branch Slot</strong> beyond the subscription plan's included branch limit (Starter: 1, Pro: 3, Business: 5).
          </p>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block">
                Monthly Price (₹)
              </label>
              <input
                type="number"
                value={branchAddonPrice}
                onChange={(e) => setBranchAddonPrice(Number(e.target.value) || 149)}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block">
                Branches Included
              </label>
              <input
                type="text"
                disabled
                value="+1 Branch / Unit"
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-600"
              />
            </div>
          </div>
        </div>

        {/* 3. Core Platform Add-ons Summary Card */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2.5">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0984E3]" />
            <span>Active Capacity Add-ons</span>
          </h3>
          <div className="space-y-2 text-xs pt-1">
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Boxes className="w-3.5 h-3.5 text-[#0984E3]" /> Additional Products (+2,000)
              </span>
              <span className="font-mono font-bold text-slate-900">
                ₹{addOnsConfig?.additionalProductsAddon?.monthlyPricePerUnit || 50}/mo
              </span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Bot className="w-3.5 h-3.5 text-purple-600" /> GOLDNIFI AI (+200 Requests)
              </span>
              <span className="font-mono font-bold text-slate-900">
                ₹{addOnsConfig?.aiAssistantAddon?.monthlyPrice || 50}/mo
              </span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Users className="w-3.5 h-3.5 text-emerald-600" /> Additional Staff (+1 Seat)
              </span>
              <span className="font-mono font-bold text-slate-900">
                ₹{addOnsConfig?.additionalStaffAddon?.monthlyPricePerStaff || 79}/mo
              </span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" /> WhatsApp Connect (300 Msgs)
              </span>
              <span className="font-mono font-bold text-slate-900">
                ₹{addOnsConfig?.whatsappMessagingAddon?.monthlyPrice || 99}/mo
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Free Access Tracking Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#0984E3]" />
              <span>Complimentary / Free Access Grants Ledger ({filteredGrants.length})</span>
            </h2>
            <p className="text-xs text-slate-500">
              All manual free add-ons and subscription plans granted by Super Admin with expiry tracking and instant revocation.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchGrant}
              onChange={(e) => setSearchGrant(e.target.value)}
              placeholder="Search business, add-on, or reason..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10.5px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Business &amp; User</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Item Granted</th>
                <th className="py-3 px-3 text-center">Qty</th>
                <th className="py-3 px-3">Granted / Expiry</th>
                <th className="py-3 px-3">Reason &amp; Note</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredGrants.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900">{g.businessName}</div>
                    <div className="text-[11px] text-slate-500">{g.userName || 'Owner'}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-50 text-[#0984E3] border border-blue-200">
                      {g.grantType === 'addon' ? 'Free Add-on' : 'Free Plan'}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-bold text-slate-800">{g.itemName}</td>
                  <td className="py-3 px-3 text-center font-mono font-black text-slate-900">
                    {g.quantity}
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-slate-700">From: {formatDate(g.startDate)}</div>
                    <div className="text-[11px] font-semibold text-[#0984E3]">
                      To: {g.isLifetime || g.expiryDate === 'lifetime' ? 'Lifetime' : formatDate(g.expiryDate)}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-800">{g.reason}</div>
                    {g.adminNote && <div className="text-[10.5px] text-slate-500">{g.adminNote}</div>}
                    {g.revokeReason && (
                      <div className="text-[10.5px] text-rose-600 font-semibold">
                        Revoked: {g.revokeReason}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        g.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {g.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center">
                    {g.status === 'active' ? (
                      <button
                        onClick={() => handleRevokeGrant(g)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-[11px] cursor-pointer"
                      >
                        Revoke
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-400">Revoked</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grant Free Access Modal */}
      {isGrantModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFreeGrant}
            className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-50 text-[#0984E3]">
                  ZERO-CHARGE ADMIN ENTITLEMENT
                </span>
                <h3 className="text-lg font-black text-slate-900 mt-0.5">
                  Grant Free Add-on or Subscription Access
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsGrantModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Select Customer Business / Account
                </label>
                <select
                  value={selectedBusinessId}
                  onChange={(e) => setSelectedBusinessId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.ownerName} ({b.phone}) [Plan: {b.plan.toUpperCase()}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Grant Category</label>
                  <select
                    value={grantType}
                    onChange={(e) => {
                      const nextType = e.target.value as 'addon' | 'subscription_plan';
                      setGrantType(nextType);
                      setSelectedItemKey(
                        nextType === 'addon' ? 'extra_invoice_pack' : 'pro'
                      );
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    <option value="addon">Free Add-on</option>
                    <option value="subscription_plan">Free Subscription Plan</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Quantity / Units</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Select Add-on or Subscription Plan to Unlock Free
                </label>
                <select
                  value={selectedItemKey}
                  onChange={(e) => setSelectedItemKey(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                >
                  {Object.entries(itemCatalog)
                    .filter(([, v]) => v.category === grantType)
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expiry Date</label>
                  <input
                    type="date"
                    disabled={isLifetime}
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isLifetime}
                  onChange={(e) => setIsLifetime(e.target.checked)}
                  className="rounded text-[#0984E3]"
                />
                <span>Grant Lifetime Free Access (No Expiry)</span>
              </label>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Reason for Free Access</label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Promotional Offer, Customer Support Resolution, VIP Partner..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Internal Admin Note (Optional)
                </label>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Logged in Super Admin Audit Trail"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsGrantModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-black cursor-pointer"
              >
                Activate Free Access Now
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

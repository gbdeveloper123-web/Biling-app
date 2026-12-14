import React, { useState, useEffect } from 'react';
import {
  Scale,
  FileText,
  History,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Eye,
  Building2,
  Save,
  Clock,
} from 'lucide-react';
import {
  ALL_LEGAL_POLICY_DOCUMENTS,
  CURRENT_LEGAL_POLICY_VERSION,
  CURRENT_LEGAL_EFFECTIVE_DATE,
  CURRENT_LEGAL_LAST_UPDATED,
  DEFAULT_LEGAL_IDENTITY_CONFIG,
  LegalIdentityConfiguration,
  UserLegalConsentRecord,
  PrivacyOrGrievanceRequest,
  PolicyVersionRecord,
  LegalPolicyId,
  LegalPolicyStatus,
} from '../../../data/legalPoliciesData';
import { LegalPoliciesView } from '../../LegalPoliciesView';

export const LegalComplianceAdminTab: React.FC = () => {
  const [subTab, setSubTab] = useState<
    'policies' | 'identity' | 'consents' | 'history' | 'requests'
  >('policies');
  const [activeVersion, setActiveVersion] = useState(CURRENT_LEGAL_POLICY_VERSION);
  const [effectiveDate, setEffectiveDate] = useState(CURRENT_LEGAL_EFFECTIVE_DATE);
  const [lastUpdatedDate, setLastUpdatedDate] = useState(CURRENT_LEGAL_LAST_UPDATED);
  const [legalIdentity, setLegalIdentity] = useState<LegalIdentityConfiguration>(
    DEFAULT_LEGAL_IDENTITY_CONFIG
  );
  const [consents, setConsents] = useState<UserLegalConsentRecord[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyOrGrievanceRequest[]>([]);
  const [versionHistory, setVersionHistory] = useState<PolicyVersionRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Create/Publish Policy 01 Version Form
  const [newVersionInput, setNewVersionInput] = useState('v1.1.0');
  const [newEffectiveInput, setNewEffectiveInput] = useState('01 December 2026');
  const [newStatusInput, setNewStatusInput] = useState<LegalPolicyStatus>('Published');
  const [changeSummaryInput, setChangeSummaryInput] = useState('');
  const [requiresReconsentInput, setRequiresReconsentInput] = useState(false);
  const [publishBanner, setPublishBanner] = useState<string | null>(null);
  const [identitySaveBanner, setIdentitySaveBanner] = useState<string | null>(null);

  // Preview modal for any of the 11 legal routes
  const [previewPolicyId, setPreviewPolicyId] = useState<LegalPolicyId | null>(null);

  // Resolution note state
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const fetchBootstrap = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/compliance/bootstrap?includeDrafts=true', {
        headers: {
          'x-admin-email': 'gbdeveloper123@gmail.com',
          'x-admin-role': 'super_admin',
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.activePolicyVersion) setActiveVersion(data.activePolicyVersion);
        if (data.effectiveDate) setEffectiveDate(data.effectiveDate);
        if (data.lastUpdatedDate) setLastUpdatedDate(data.lastUpdatedDate);
        if (data.legalIdentityConfig) {
          setLegalIdentity({
            ...DEFAULT_LEGAL_IDENTITY_CONFIG,
            ...data.legalIdentityConfig,
          });
        }
        if (Array.isArray(data.consents)) setConsents(data.consents);
        if (Array.isArray(data.privacyRequests)) setPrivacyRequests(data.privacyRequests);
        if (Array.isArray(data.versionHistory)) setVersionHistory(data.versionHistory);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBootstrap();
  }, []);

  const handleSaveLegalIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/compliance/legal-identity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-email': 'gbdeveloper123@gmail.com',
          'x-admin-role': 'super_admin',
        },
        body: JSON.stringify({
          ...legalIdentity,
          updatedBy: 'gbdeveloper123@gmail.com',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.legalIdentityConfig) {
          setLegalIdentity({
            ...DEFAULT_LEGAL_IDENTITY_CONFIG,
            ...data.legalIdentityConfig,
          });
        }
        setIdentitySaveBanner(
          'Saved GOLDEN BAZAAR Verified Legal Identity & Contact Configuration.'
        );
        setTimeout(() => setIdentitySaveBanner(null), 4000);
      }
    } catch {
      // ignore
    }
  };

  const handleSavePolicyVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVersionInput.trim() || !changeSummaryInput.trim()) return;
    try {
      const res = await fetch('/api/compliance/policy-versions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-email': 'gbdeveloper123@gmail.com',
          'x-admin-role': 'super_admin',
        },
        body: JSON.stringify({
          policyId: 'terms_and_conditions',
          newVersion: newVersionInput.trim(),
          effectiveDate: newEffectiveInput.trim(),
          status: newStatusInput,
          changeSummary: changeSummaryInput.trim(),
          requiresReconsent: requiresReconsentInput,
          updatedBy: 'GOLDEN BAZAAR Compliance Office',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveVersion(data.activePolicyVersion);
        setEffectiveDate(data.effectiveDate);
        setLastUpdatedDate(data.lastUpdatedDate);
        if (Array.isArray(data.versionHistory)) setVersionHistory(data.versionHistory);
        setChangeSummaryInput('');
        setPublishBanner(
          `Saved Policy 01 Version ${newVersionInput.trim()} as ${newStatusInput} (${
            requiresReconsentInput ? 'Material Re-Consent Enabled' : 'Standard Update'
          }).`
        );
        setTimeout(() => setPublishBanner(null), 4500);
      }
    } catch {
      // ignore
    }
  };

  const handleUpdateRequestStatus = async (
    requestId: string,
    status: PrivacyOrGrievanceRequest['status']
  ) => {
    try {
      const res = await fetch(`/api/compliance/privacy-requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          adminResolutionNote:
            resolutionNotes[requestId] || `Updated to ${status} by Compliance Admin`,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.request) {
          setPrivacyRequests((prev) =>
            prev.map((r) => (r.id === requestId ? data.request : r))
          );
        }
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#0984E3] text-xs font-black">
            <Scale className="w-3.5 h-3.5" />
            <span>GOLDEN BAZAAR • POLICY 01 TERMS & CONDITIONS GOVERNANCE</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">
            Policy 01 (Terms & Conditions) Versioning, Legal Identity & 11-Policy Framework
          </h2>
          <p className="text-xs text-slate-500">
            Contracting Entity: <strong>GOLDEN BAZAAR (Sole Proprietorship)</strong> • GSTIN:{' '}
            <strong>09MSHPK3722J1Z9</strong> • Active Published Version:{' '}
            <strong>{activeVersion}</strong> • Effective: {effectiveDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewPolicyId('terms_and_conditions')}
            className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Policy 01: Terms & Conditions</span>
          </button>
          <button
            type="button"
            onClick={fetchBootstrap}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase">
            Published Legal Policies
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">1 / 11</p>
          <p className="text-xs text-emerald-600 font-bold mt-1">
            Policy 01 Published • 10 Framework Routes Ready
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase">
            Active Policy 01 Version
          </p>
          <p className="text-2xl font-black text-[#0984E3] mt-1">{activeVersion}</p>
          <p className="text-xs text-slate-500 mt-1">Effective {effectiveDate}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase">
            Recorded User Consents
          </p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{consents.length}</p>
          <p className="text-xs text-slate-500 mt-1">Versioned & Timestamped</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase">
            Version Records (Draft / Pub / Arch)
          </p>
          <p className="text-2xl font-black text-amber-600 mt-1">{versionHistory.length}</p>
          <p className="text-xs text-slate-500 mt-1">
            {versionHistory.filter((v) => v.status === 'Draft').length} Draft •{' '}
            {versionHistory.filter((v) => v.status === 'Archived').length} Archived
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          {
            id: 'policies',
            label: '1. 11-Policy Framework & Policy 01 Versioning',
            icon: FileText,
          },
          {
            id: 'identity',
            label: '2. GOLDEN BAZAAR Legal Identity & Contact Placeholders',
            icon: Building2,
          },
          {
            id: 'consents',
            label: `3. User Acceptance & Consent Log (${consents.length})`,
            icon: UserCheck,
          },
          {
            id: 'history',
            label: `4. Draft / Published / Archived Versions (${versionHistory.length})`,
            icon: History,
          },
          {
            id: 'requests',
            label: `5. Compliance & Support Inquiries (${privacyRequests.length})`,
            icon: AlertTriangle,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id as any)}
            className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer ${
              subTab === tab.id
                ? 'bg-[#0984E3] text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* SUBTAB 1: 11-POLICY FRAMEWORK & POLICY 01 VERSION CONTROL */}
      {subTab === 'policies' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                11-Policy Navigation Framework Status
              </h3>
              <span className="text-xs font-bold text-[#0984E3]">
                Only Policy 01 Published • Policies 02–11 Reserved
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {ALL_LEGAL_POLICY_DOCUMENTS.map((doc) => (
                <div
                  key={doc.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-mono font-black">
                        Policy {doc.docNumber}
                      </span>
                      <span className="text-xs font-black text-slate-900">
                        {doc.shortTitleEn}
                      </span>
                      <code className="text-[11px] font-mono text-[#0984E3]">
                        {doc.urlPath}
                      </code>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{doc.summaryEn}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {doc.isPublished ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Published ({activeVersion})</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Not Yet Published</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewPolicyId(doc.id)}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0984E3] text-xs font-black cursor-pointer"
                    >
                      {doc.isPublished ? 'Read 24 Sections' : 'Preview Route'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="text-base font-black text-slate-900">
              Manage Policy 01 Versions (Draft / Published / Archived)
            </h3>
            <p className="text-xs text-slate-500">
              Create a private Draft or publish a new version of Policy 01 (Terms & Conditions). Publishing automatically archives the prior Published version without overwriting it.
            </p>

            {publishBanner && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                {publishBanner}
              </div>
            )}

            <form onSubmit={handleSavePolicyVersion} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Version Number *
                </label>
                <input
                  type="text"
                  required
                  value={newVersionInput}
                  onChange={(e) => setNewVersionInput(e.target.value)}
                  placeholder="e.g. v1.1.0"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Version Status *
                </label>
                <select
                  value={newStatusInput}
                  onChange={(e) => setNewStatusInput(e.target.value as LegalPolicyStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  <option value="Published">
                    Published (Archives current published version)
                  </option>
                  <option value="Draft">
                    Draft (Visible only to Super Admin; hidden from public)
                  </option>
                  <option value="Archived">Archived (Historical record)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Effective Date *
                </label>
                <input
                  type="text"
                  required
                  value={newEffectiveInput}
                  onChange={(e) => setNewEffectiveInput(e.target.value)}
                  placeholder="e.g. 01 December 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Change Summary *
                </label>
                <textarea
                  rows={3}
                  required
                  value={changeSummaryInput}
                  onChange={(e) => setChangeSummaryInput(e.target.value)}
                  placeholder="Describe the updates in this version of Policy 01..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresReconsentInput}
                  onChange={(e) => setRequiresReconsentInput(e.target.checked)}
                  className="w-4 h-4 accent-[#0984E3] mt-0.5"
                />
                <span className="text-[11px] font-bold text-amber-900">
                  Material Policy Update — Prompt existing users to review and re-consent on next login
                </span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-black cursor-pointer"
              >
                {newStatusInput === 'Published'
                  ? 'Publish Policy 01 Version'
                  : `Save Policy 01 as ${newStatusInput}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUBTAB 2: GOLDEN BAZAAR LEGAL IDENTITY & VERIFIED CONTACT CONFIGURATION */}
      {subTab === 'identity' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 max-w-4xl">
          <div className="border-b border-slate-200 pb-4 space-y-1">
            <h3 className="text-base font-black text-slate-900">
              GOLDEN BAZAAR Verified Legal Identity & Section 24 Contact Placeholders
            </h3>
            <p className="text-xs text-slate-500">
              Unconfigured contact fields remain hidden on the public Terms & Conditions page so that invented or placeholder data is never published. Configure verified details below when ready for public display in Section 24.
            </p>
          </div>

          {identitySaveBanner && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{identitySaveBanner}</span>
            </div>
          )}

          {/* Immutable Core Legal Identity Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Contracting Business Name
              </span>
              <span className="font-black text-slate-900">
                {legalIdentity.businessName} ({legalIdentity.businessStructure})
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Verified GSTIN
              </span>
              <span className="font-mono font-black text-[#0984E3]">
                {legalIdentity.gstin}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Platform Brand & Business Unit
              </span>
              <span className="font-black text-slate-900">
                {legalIdentity.platformBrand} ({legalIdentity.businessUnitStatement})
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveLegalIdentity} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Proprietor&apos;s Verified Legal Name (Optional — Hidden if Empty)
                </label>
                <input
                  type="text"
                  value={legalIdentity.proprietorLegalName}
                  onChange={(e) =>
                    setLegalIdentity((prev) => ({
                      ...prev,
                      proprietorLegalName: e.target.value,
                    }))
                  }
                  placeholder="[Configure verified proprietor legal name]"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Support / Legal Contact Email (Optional — Hidden if Empty)
                </label>
                <input
                  type="email"
                  value={legalIdentity.supportEmail}
                  onChange={(e) =>
                    setLegalIdentity((prev) => ({
                      ...prev,
                      supportEmail: e.target.value,
                    }))
                  }
                  placeholder="[Configure verified email]"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Contact Telephone Number (Optional — Hidden if Empty)
                </label>
                <input
                  type="text"
                  value={legalIdentity.contactNumber}
                  onChange={(e) =>
                    setLegalIdentity((prev) => ({
                      ...prev,
                      contactNumber: e.target.value,
                    }))
                  }
                  placeholder="[Configure verified number]"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Grievance Officer / Redressal Contact (Optional — Hidden if Empty)
                </label>
                <input
                  type="text"
                  value={legalIdentity.grievanceContact}
                  onChange={(e) =>
                    setLegalIdentity((prev) => ({
                      ...prev,
                      grievanceContact: e.target.value,
                    }))
                  }
                  placeholder="[Configure verified details]"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Registered Business Address (Optional — Hidden if Empty)
              </label>
              <textarea
                rows={2}
                value={legalIdentity.registeredAddress}
                onChange={(e) =>
                  setLegalIdentity((prev) => ({
                    ...prev,
                    registeredAddress: e.target.value,
                  }))
                }
                placeholder="[Configure verified address]"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={legalIdentity.kanpurJurisdictionConfirmed}
                onChange={(e) =>
                  setLegalIdentity((prev) => ({
                    ...prev,
                    kanpurJurisdictionConfirmed: e.target.checked,
                  }))
                }
                className="w-4 h-4 accent-[#0984E3] mt-0.5"
              />
              <div>
                <span className="font-black text-slate-900 block">
                  Confirm Kanpur, Uttar Pradesh Exclusive Court Jurisdiction (Section 22)
                </span>
                <span className="text-[11px] text-slate-500">
                  Leave unchecked unless Kanpur, Uttar Pradesh is verified as the official judicial seat for GOLDEN BAZAAR (GSTIN: 09MSHPK3722J1Z9).
                </span>
              </div>
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-black flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Verified Legal Identity Configuration</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUBTAB 3: USER CONSENT AUDIT LOG */}
      {subTab === 'consents' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-base font-black text-slate-900">
            Versioned Terms & Conditions Acceptance Audit Log
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th className="py-2.5 px-3">User ID / Account Reference</th>
                  <th className="py-2.5 px-3">Accepted Terms Version</th>
                  <th className="py-2.5 px-3">Privacy Policy Status</th>
                  <th className="py-2.5 px-3">Acceptance Method</th>
                  <th className="py-2.5 px-3">Optional Marketing Consent</th>
                  <th className="py-2.5 px-3">Accepted Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consents.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      <div>{c.accountReference || c.identifier}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        UID: {c.userId}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">
                      {c.acceptedTermsVersion || c.policyVersion}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                        {c.acceptedPrivacyVersion || 'unpublished'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700">
                      {c.acceptanceMethod || c.source}
                    </td>
                    <td className="py-2.5 px-3">
                      {c.optionalMarketingConsent ??
                      c.optionalAnalyticsAndUpdatesConsent ? (
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">
                          Opted In
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                          Unchecked (Default)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {new Date(c.acceptedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 4: DRAFT / PUBLISHED / ARCHIVED VERSION HISTORY */}
      {subTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-base font-black text-slate-900">
            Policy 01 Version Lifecycle Records (Draft, Published & Archived)
          </h3>
          <div className="space-y-3">
            {versionHistory.map((vh) => (
              <div
                key={vh.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#0984E3] text-white font-mono font-black">
                      {vh.versionNumber || vh.newVersion}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-black uppercase text-[10px] ${
                        vh.status === 'Published'
                          ? 'bg-emerald-100 text-emerald-800'
                          : vh.status === 'Draft'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {vh.status}
                    </span>
                    <span className="font-black text-slate-900">
                      Policy {vh.policyNumber || '01'}: {vh.policyTitle}
                    </span>
                    {vh.requiresReconsent && (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                        Material Re-Consent Required
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600">{vh.changeSummary}</p>
                </div>
                <div className="text-right text-[11px] text-slate-500 shrink-0">
                  <p className="font-bold text-slate-700">{vh.updatedBy}</p>
                  <p>Effective: {vh.effectiveDate}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 5: COMPLIANCE & SUPPORT INQUIRIES */}
      {subTab === 'requests' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="text-base font-black text-slate-900">
            Legal & Compliance Inquiries
          </h3>
          <div className="space-y-3">
            {privacyRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#0984E3] text-white font-mono font-black">
                      {req.ticketReference}
                    </span>
                    <span className="font-black text-slate-900">{req.subject}</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg font-black uppercase bg-emerald-100 text-emerald-800">
                    {req.status}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">{req.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                  <div className="text-[11px] text-slate-500">
                    Requester: <strong>{req.requesterName}</strong> ({req.requesterEmail})
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Add resolution note..."
                      value={resolutionNotes[req.id] || ''}
                      onChange={(e) =>
                        setResolutionNotes((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateRequestStatus(req.id, 'resolved')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Reader for any of the 11 Policy Routes */}
      {previewPolicyId && (
        <LegalPoliciesView
          initialPolicyId={previewPolicyId}
          isModal={true}
          onBack={() => setPreviewPolicyId(null)}
          backLabel="Close Preview"
        />
      )}
    </div>
  );
};

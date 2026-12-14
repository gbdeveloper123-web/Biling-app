import React from 'react';
import { Clock, ArrowLeft, FileText, ShieldCheck, ChevronRight } from 'lucide-react';
import {
  LegalPolicyDocument,
  LegalPolicyId,
  LegalIdentityConfiguration,
  LEGAL_POLICY_ROUTES,
} from '../data/legalPoliciesData';

interface UnpublishedPolicyViewProps {
  policy: LegalPolicyDocument;
  legalIdentity: LegalIdentityConfiguration;
  activeTermsVersion: string;
  onNavigateToPolicy: (policyId: LegalPolicyId | 'directory') => void;
}

export const UnpublishedPolicyView: React.FC<UnpublishedPolicyViewProps> = ({
  policy,
  legalIdentity,
  activeTermsVersion,
  onNavigateToPolicy,
}) => {
  return (
    <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-6 sm:p-10 shadow-xs max-w-4xl mx-auto space-y-6">
      {/* Top Unpublished Status Badge & Title */}
      <div className="text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center mx-auto">
          <Clock className="w-7 h-7" />
        </div>

        <div className="inline-flex flex-wrap items-center justify-center gap-2">
          <span className="px-3 py-1 rounded-lg bg-[#0984E3]/10 text-[#0984E3] text-xs font-black uppercase tracking-wider">
            Policy {policy.policyNumberFormatted || `0${policy.docNumber}`.slice(-2)} of 11 • {policy.shortTitleEn}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] text-xs font-black uppercase">
            Status: Unpublished
          </span>
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-[#1E272E] dark:text-white tracking-tight">
          Policy Not Yet Published
        </h2>

        <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
          The dedicated route{' '}
          <code className="px-1.5 py-0.5 rounded bg-[#F5F6FA] dark:bg-slate-800 font-mono font-bold text-[#0984E3]">
            {policy.urlPath}
          </code>{' '}
          is registered in the VYAPARRISE 11-Policy Legal Framework for{' '}
          <strong>{policy.fullTitleEn}</strong>. In accordance with{' '}
          <strong>{legalIdentity.businessName}</strong> compliance governance, only{' '}
          <strong>Policy 01 – Terms &amp; Conditions</strong> is currently published, while Policies 02 through 11 remain in unpublished status for separate release.
        </p>
      </div>

      {/* Contracting Entity & Active Governing Policy Summary */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 text-xs space-y-2 max-w-2xl mx-auto">
        <div className="flex items-center gap-2 font-black text-[#1E272E] dark:text-white">
          <ShieldCheck className="w-4 h-4 text-[#0984E3]" />
          <span>Contracting Legal Entity &amp; Governing Policy Record</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[#64748B] dark:text-slate-300">
          <div>
            • Contracting Entity: <strong className="text-[#1E272E] dark:text-white">{legalIdentity.businessName}</strong> ({legalIdentity.businessStructure})
          </div>
          <div>
            • GSTIN: <strong className="font-mono text-[#0984E3]">{legalIdentity.gstin}</strong>
          </div>
          <div>
            • Platform Unit: <strong className="text-[#1E272E] dark:text-white">{legalIdentity.platformBrand}</strong>
          </div>
          <div>
            • Active Governing Document:{' '}
            <strong className="text-[#16A34A]">
              Policy 01 ({activeTermsVersion})
            </strong>
          </div>
        </div>
      </div>

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigateToPolicy('terms_and_conditions')}
          className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-2 transition cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Open Published Policy 01: Terms &amp; Conditions</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToPolicy('directory')}
          className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 hover:border-[#0984E3] text-xs font-bold text-[#1E272E] dark:text-slate-200 transition cursor-pointer"
        >
          View All 11 Policy Routes Index
        </button>
      </div>

      {/* 11-Route Skeleton Overview Table */}
      <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#64748B] dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[#0984E3]" />
            <span>11-Policy Legal Route Skeleton</span>
          </span>
          <span>1 Published • 10 Unpublished</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {LEGAL_POLICY_ROUTES.map((route) => {
            const isCurrent = route.policyId === policy.id;
            return (
              <button
                key={route.path}
                type="button"
                onClick={() => onNavigateToPolicy(route.policyId)}
                className={`p-2.5 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                  isCurrent
                    ? 'bg-[#0984E3]/10 border-[#0984E3] text-[#1E272E] dark:text-white'
                    : 'bg-[#F5F6FA]/60 dark:bg-slate-900/50 hover:border-[#0984E3]/60 border-[#E2E8F0] dark:border-slate-800 text-[#64748B] dark:text-slate-300'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] font-black text-[#0984E3]">
                      {route.policyNumber}.
                    </span>
                    <span className="font-bold text-[#1E272E] dark:text-white truncate">
                      {route.title}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-[#64748B] truncate">
                    {route.path}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                      route.isPublished
                        ? 'bg-[#16A34A]/15 text-[#16A34A]'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {route.isPublished ? 'Published' : 'Unpublished'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

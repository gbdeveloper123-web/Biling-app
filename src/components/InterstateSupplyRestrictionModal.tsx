import React from 'react';
import {
  MapPinOff,
  ShieldAlert,
  ArrowRight,
  X,
  Building2,
  MapPin,
  FileWarning,
  CheckCircle2,
  Scale,
} from 'lucide-react';
import { GstTransactionValidationResult } from '../shared/gstComplianceEngine';

interface InterstateSupplyRestrictionModalProps {
  isOpen: boolean;
  validationResult: GstTransactionValidationResult | null;
  onCancelTransaction: () => void;
  onReviewGstProfile: () => void;
}

export const InterstateSupplyRestrictionModal: React.FC<InterstateSupplyRestrictionModalProps> = ({
  isOpen,
  validationResult,
  onCancelTransaction,
  onReviewGstProfile,
}) => {
  if (!isOpen || !validationResult) return null;

  const isComposition =
    validationResult.ruleCode === 'COMPOSITION_INTER_STATE_OUTWARD_BLOCKED';

  const registrationBadgeLabel = isComposition
    ? 'Composition Scheme (Sec 10)'
    : 'Unregistered / Non-GST Profile';

  const supplyTypeLabel =
    validationResult.supplyType === 'inter_state'
      ? `Inter-State Outward Supply (${validationResult.primarySupplyNature === 'services' ? 'Services' : 'Goods'})`
      : 'Export / SEZ Supply';

  const taxCategoryLabel =
    validationResult.primaryTaxCategory === 'taxable'
      ? 'Taxable Supply'
      : validationResult.primaryTaxCategory === 'exempt'
      ? 'Exempt Supply'
      : 'Nil-Rated Supply';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="p-5 sm:p-6 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <MapPinOff className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Interstate Supply Restricted
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Statutory Rule Check • {validationResult.ruleReference}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelTransaction}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Primary Message */}
          <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 space-y-2">
            <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
              {isComposition ? (
                <>
                  Your business is currently using a <strong>Composition Scheme GST profile</strong>.
                  This transaction appears to be an interstate outward taxable goods supply, which is
                  restricted under Section 10(2)(c) of the CGST Act.
                </>
              ) : (
                <>
                  Your business is currently using an <strong>Unregistered GST profile</strong>. This
                  transaction appears to be an interstate taxable goods supply for which GST
                  registration may be required.
                </>
              )}
            </p>
            <p className="text-xs font-bold text-amber-900 dark:text-amber-300">
              Please verify your GST registration eligibility before continuing.
            </p>
          </div>

          {/* 5 Required Transaction Diagnostic Fields */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700 text-xs">
            <div className="p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#0984E3]" />
                Seller State
              </span>
              <span className="font-bold text-slate-900 dark:text-white font-mono">
                {validationResult.sellerStateName} ({validationResult.sellerStateCode})
              </span>
            </div>

            <div className="p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                Delivery State (Place of Supply)
              </span>
              <span className="font-bold text-rose-600 dark:text-rose-400 font-mono">
                {validationResult.deliveryStateName} ({validationResult.deliveryStateCode})
              </span>
            </div>

            <div className="p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-[#0984E3]" />
                Supply Type
              </span>
              <span className="font-bold text-slate-900 dark:text-white">{supplyTypeLabel}</span>
            </div>

            <div className="p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                <FileWarning className="w-3.5 h-3.5 text-amber-500" />
                Product Tax Category
              </span>
              <span className="font-bold text-slate-900 dark:text-white">{taxCategoryLabel}</span>
            </div>

            <div className="p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                Registration Status
              </span>
              <span className="font-bold text-amber-700 dark:text-amber-300">
                {registrationBadgeLabel}
              </span>
            </div>
          </div>

          {/* Statutory Context Note (Clarifies what IS permitted so user isn't misled) */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <div className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0984E3]" />
              <span>What transactions remain permitted under your current profile?</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>
                <strong>Intra-state sales</strong> within {validationResult.sellerStateName} ({validationResult.sellerStateCode})
              </li>
              <li>
                <strong>Interstate inward purchases</strong> from suppliers in other states
              </li>
              {!isComposition && (
                <>
                  <li>
                    <strong>Exclusively Exempt / Nil-Rated goods</strong> supplied interstate (Sec 23(1)(a))
                  </li>
                  <li>
                    <strong>Interstate services</strong> within aggregate turnover threshold (Notification 10/2017-IT)
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancelTransaction}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-xs font-bold transition cursor-pointer"
          >
            Cancel Transaction
          </button>
          <button
            type="button"
            onClick={onReviewGstProfile}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <span>Review Business GST Profile</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

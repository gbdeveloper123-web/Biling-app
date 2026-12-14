import React from 'react';
import { CheckCircle2, AlertCircle, Inbox } from 'lucide-react';

/**
 * Commercial SaaS Skeleton & Loading Feedback Suite for VYAPARRISE
 * Brand Palette:
 * - Electric Blue: #0984E3
 * - Cyan: #00CEC9
 * - Night Black: #1E272E
 * - Cloud White: #F5F6FA
 * - Border: #E2E8F0
 */

export const ButtonSpinner: React.FC<{
  size?: 'xs' | 'sm' | 'md';
  label?: string;
  className?: string;
}> = ({ size = 'sm', label, className = '' }) => {
  const dim =
    size === 'xs' ? 'w-3 h-3 border-[1.75px]' : size === 'sm' ? 'w-3.5 h-3.5 border-2' : 'w-4 h-4 border-2';
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} role="status" aria-live="polite">
      <span
        className={`${dim} rounded-full border-current border-t-transparent animate-spin motion-reduce:animate-none shrink-0`}
        aria-hidden="true"
      />
      {label && <span>{label}</span>}
    </span>
  );
};

export const KpiCardSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div
      className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4"
      role="status"
      aria-label="Loading key business metrics"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="vy-card-surface p-3.5 sm:p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 rounded bg-slate-200/80 dark:bg-slate-700/60 vy-skeleton-shimmer" />
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 vy-skeleton-shimmer" />
          </div>
          <div className="space-y-1.5">
            <div className="h-6 w-28 rounded bg-slate-200 dark:bg-slate-700 vy-skeleton-shimmer" />
            <div className="h-2.5 w-20 rounded bg-slate-100 dark:bg-slate-800 vy-skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
};

export const TableRowsSkeleton: React.FC<{
  rows?: number;
  columns?: number;
}> = ({ rows = 5, columns = 6 }) => {
  return (
    <div className="w-full divide-y divide-[#E2E8F0] dark:divide-slate-800" role="status" aria-label="Loading table records">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="py-3 px-3 flex items-center justify-between gap-4"
        >
          {Array.from({ length: columns }).map((__, cIdx) => (
            <div
              key={cIdx}
              className={`h-3.5 rounded bg-slate-200/80 dark:bg-slate-700/60 vy-skeleton-shimmer ${
                cIdx === 0
                  ? 'w-20'
                  : cIdx === 1
                  ? 'w-36 flex-1 max-w-[180px]'
                  : cIdx === columns - 1
                  ? 'w-14'
                  : 'w-20'
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

export const ChartPanelSkeleton: React.FC<{ heightClass?: string }> = ({
  heightClass = 'h-48',
}) => {
  const barHeights = ['42%', '64%', '51%', '78%', '60%', '88%', '72%'];
  return (
    <div
      className={`w-full ${heightClass} flex items-end justify-between gap-2.5 pt-6 pb-2 px-2 border-b border-[#E2E8F0] dark:border-slate-800`}
      role="status"
      aria-label="Loading chart data"
    >
      {barHeights.map((height, idx) => (
        <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
          <div
            style={{ height }}
            className="w-full max-w-[36px] rounded-t-lg bg-slate-200/80 dark:bg-slate-700/60 vy-skeleton-shimmer"
          />
          <div className="h-2.5 w-7 rounded bg-slate-200/70 dark:bg-slate-800 vy-skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
};

export interface StepProgressItem {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'completed' | 'error';
}

export const StepProgressBanner: React.FC<{
  title: string;
  subtitle?: string;
  steps: StepProgressItem[];
  onDismiss?: () => void;
}> = ({ title, subtitle, steps, onDismiss }) => {
  const completedCount = steps.filter((s) => s.status === 'completed').length;
  const pct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <div
      className="p-3.5 rounded-xl bg-white dark:bg-[#151D24] border border-[#E2E8F0] dark:border-[#24303C] shadow-xs space-y-2.5"
      role="region"
      aria-label={title}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#1E272E] dark:text-white truncate">{title}</p>
          {subtitle && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono font-bold text-[#0984E3] dark:text-[#00CEC9] tabular-nums">
            {completedCount}/{steps.length} ({pct}%)
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              Close
            </button>
          )}
        </div>
      </div>

      <div className="w-full h-1.5 rounded-full bg-[#F5F6FA] dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#0984E3] to-[#00CEC9] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-0.5">
        {steps.map((step) => (
          <div key={step.id} className="inline-flex items-center gap-1.5 text-[11px]">
            {step.status === 'completed' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
            ) : step.status === 'active' ? (
              <ButtonSpinner size="xs" className="text-[#0984E3]" />
            ) : step.status === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
            )}
            <span
              className={
                step.status === 'completed'
                  ? 'font-semibold text-[#1E272E] dark:text-slate-200'
                  : step.status === 'active'
                  ? 'font-bold text-[#0984E3] dark:text-[#00CEC9]'
                  : step.status === 'error'
                  ? 'font-bold text-[#DC2626]'
                  : 'text-slate-400 dark:text-slate-500'
              }
            >
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const EmptyStateCard: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}) => {
  return (
    <div className="py-10 px-4 text-center max-w-md mx-auto space-y-3">
      <div className="w-11 h-11 rounded-xl bg-[#0984E3]/10 dark:bg-[#0984E3]/20 text-[#0984E3] dark:text-[#00CEC9] flex items-center justify-center mx-auto">
        {icon || <Inbox className="w-5 h-5" />}
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-bold text-[#1E272E] dark:text-white">{title}</h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{description}</p>
      </div>
      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="px-3.5 py-2 rounded-lg bg-[#0984E3] hover:bg-[#0773C5] text-white text-xs font-bold shadow-2xs transition cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1E272E] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  HardDrive,
  Paperclip,
  History,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { CustomerSyncBannerState, SyncConflictRecord } from '../shared/businessLogic/syncQueueTypes';

interface BannerPresentation {
  shortLabel: string;
  headline: string;
  subtitle: string;
  pillClass: string;
  dotClass: string;
}

function getBannerPresentation(
  state: CustomerSyncBannerState,
  pendingCount: number,
  failedCount: number,
  conflictCount: number
): BannerPresentation {
  switch (state) {
    case 'storage_low':
      return {
        shortLabel: 'Storage Low',
        headline: 'Storage Space Low — Action required',
        subtitle: 'Free up device space or sync pending records to keep offline billing smooth.',
        pillClass:
          'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
        dotClass: 'bg-red-500',
      };
    case 'syncing':
      return {
        shortLabel: 'Syncing...',
        headline: 'Syncing — Uploading pending records',
        subtitle: 'Background synchronization is safely updating your Cloud Data Sync records.',
        pillClass:
          'bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] dark:text-sky-300 border-blue-200 dark:border-blue-800',
        dotClass: 'bg-[#0984E3] animate-pulse',
      };
    case 'offline_mode':
      return {
        shortLabel: 'Offline Mode',
        headline: 'Offline Mode — Working on this device',
        subtitle: 'All invoices, stock updates, and payments save safely on this device and sync automatically when internet returns.',
        pillClass:
          'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        dotClass: 'bg-amber-500',
      };
    case 'saved_waiting_sync':
      return {
        shortLabel: `Pending (${pendingCount})`,
        headline: 'Saved on Device — Waiting to Sync',
        subtitle: `${pendingCount} record(s) safely saved on this device and queued for automatic background sync.`,
        pillClass:
          'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        dotClass: 'bg-amber-500',
      };
    case 'sync_failed':
      return {
        shortLabel: conflictCount > 0 ? `Review (${conflictCount})` : `Retry (${failedCount})`,
        headline: 'Sync Failed — Retry available',
        subtitle:
          conflictCount > 0
            ? `${conflictCount} multi-device conflict(s) require review. Your local records remain safely saved.`
            : `${failedCount} record(s) paused after temporary network error. Retry when ready.`,
        pillClass:
          'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        dotClass: 'bg-rose-500',
      };
    case 'all_synced':
      return {
        shortLabel: 'All Synced',
        headline: 'All Data Synced — Up to date',
        subtitle: 'Your device and VYAPARRISE Cloud Data Sync are completely up to date.',
        pillClass:
          'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        dotClass: 'bg-emerald-500',
      };
    case 'online_connected':
    default:
      return {
        shortLabel: 'Connected',
        headline: 'Online — Connected',
        subtitle: 'Connected to Secure Cloud Storage. Background synchronization is active.',
        pillClass:
          'bg-[#F5F6FA] dark:bg-[#1E272E] text-slate-700 dark:text-slate-200 border-[#E2E8F0] dark:border-[#24303C] hover:border-[#0984E3]/40',
        dotClass: 'bg-emerald-500',
      };
  }
}

export const SyncStatusCenter: React.FC = () => {
  const {
    syncSnapshot,
    triggerManualSync,
    retryFailedSync,
    resolveSyncConflict,
    currentStaff,
    isCurrentStaffOwner,
  } = useShop();

  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const canManageSyncAndConflicts =
    isCurrentStaffOwner ||
    currentStaff?.isOwner ||
    currentStaff?.role === 'owner' ||
    currentStaff?.role === 'manager' ||
    currentStaff?.role === 'accountant' ||
    (Array.isArray(currentStaff?.roles) &&
      (currentStaff.roles.includes('manager') || currentStaff.roles.includes('accountant')));

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const {
    isOnline,
    isSyncing,
    bannerState,
    pendingCount,
    failedCount,
    conflictCount,
    pendingAttachmentsCount,
    lastSyncedAt,
    lastError,
    storageHealth,
    syncHistory,
    conflicts,
  } = syncSnapshot;

  const pres = getBannerPresentation(bannerState, pendingCount, failedCount, conflictCount);

  const storageEngineLabel =
    storageHealth.storageEngine === 'windows_atomic_store'
      ? 'Desktop Local Database'
      : storageHealth.storageEngine === 'android_sqlite'
      ? 'Android Native SQLite'
      : storageHealth.storageEngine === 'android_indexeddb'
      ? 'Android Local Database'
      : storageHealth.storageEngine === 'indexeddb'
      ? 'Persistent Browser Storage'
      : 'Local Device Storage';

  const usedMb = (storageHealth.usedBytes / (1024 * 1024)).toFixed(1);
  const quotaMb =
    storageHealth.quotaBytes > 0
      ? (storageHealth.quotaBytes / (1024 * 1024)).toFixed(0)
      : 'N/A';

  const handleResolve = async (
    conflict: SyncConflictRecord,
    resolution: SyncConflictRecord['resolution']
  ) => {
    if (!canManageSyncAndConflicts) return;
    setResolvingId(conflict.id);
    try {
      await resolveSyncConflict(conflict.id, resolution);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={pres.headline}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${pres.pillClass}`}
      >
        {isSyncing ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : bannerState === 'storage_low' ? (
          <HardDrive className="w-3.5 h-3.5 shrink-0" />
        ) : !isOnline ? (
          <CloudOff className="w-3.5 h-3.5 shrink-0" />
        ) : bannerState === 'sync_failed' ? (
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        ) : bannerState === 'saved_waiting_sync' ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="hidden lg:inline whitespace-nowrap">{pres.shortLabel}</span>
        {(pendingCount > 0 || failedCount > 0 || conflictCount > 0) && (
          <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold bg-black/10 dark:bg-white/15 tabular-nums">
            {pendingCount + failedCount + conflictCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[340px] sm:w-[390px] max-h-[82vh] overflow-y-auto rounded-xl bg-white dark:bg-[#161D24] border border-slate-200 dark:border-slate-700 shadow-2xl z-50">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 p-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${pres.dotClass}`} />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  {pres.headline}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {pres.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Close Sync Status"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800">
            <div className="rounded-lg bg-white dark:bg-[#1E272E] border border-slate-200/80 dark:border-slate-700/70 p-2 text-center">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                {pendingCount}
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Pending Records
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1E272E] border border-slate-200/80 dark:border-slate-700/70 p-2 text-center">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums flex items-center justify-center gap-1">
                <Paperclip className="w-3 h-3 text-slate-400" />
                {pendingAttachmentsCount}
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Queued Files
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1E272E] border border-slate-200/80 dark:border-slate-700/70 p-2 text-center">
              <div
                className={`text-sm font-extrabold tabular-nums ${
                  conflictCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {conflictCount}
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Conflicts
              </div>
            </div>
          </div>

          {/* Action Controls & Last Sync */}
          <div className="p-3.5 space-y-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#0984E3]" />
                Last Cloud Sync
              </span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {lastSyncedAt
                  ? new Date(lastSyncedAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Waiting for first sync'}
              </span>
            </div>

            {lastError && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-2 text-[11px] text-amber-800 dark:text-amber-300">
                {lastError}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSyncing || !isOnline}
                onClick={() => triggerManualSync()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-50 text-white transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync Now'}
              </button>

              {failedCount > 0 && (
                <button
                  type="button"
                  disabled={isSyncing || !isOnline}
                  onClick={() => retryFailedSync()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry ({failedCount})
                </button>
              )}
            </div>
          </div>

          {/* Unresolved Conflicts Section */}
          {conflicts.length > 0 && (
            <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4" />
                Multi-Device Conflicts ({conflicts.length})
              </div>
              {!canManageSyncAndConflicts && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Only an Owner, Manager, or Accountant can resolve synchronization conflicts.
                </p>
              )}
              <div className="space-y-2">
                {conflicts.map((conflict) => (
                  <div
                    key={conflict.id}
                    className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/20 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                        {conflict.entityLabel}
                      </span>
                      <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300">
                        {conflict.conflictType.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {conflict.reason}
                    </p>
                    {typeof conflict.confirmedServerStock === 'number' && (
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Confirmed Cloud Stock: <strong>{conflict.confirmedServerStock}</strong>
                        {typeof conflict.requestedQty === 'number' && (
                          <> · Local Qty: <strong>{conflict.requestedQty}</strong></>
                        )}
                      </div>
                    )}
                    {canManageSyncAndConflicts && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {conflict.conflictType === 'stock_shortage' ? (
                          <button
                            type="button"
                            disabled={resolvingId === conflict.id}
                            onClick={() => handleResolve(conflict, 'stock_reconciled')}
                            className="px-2.5 py-1 rounded text-[10px] font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 cursor-pointer"
                          >
                            Mark Stock Reconciled
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={resolvingId === conflict.id}
                              onClick={() => handleResolve(conflict, 'keep_server')}
                              className="px-2.5 py-1 rounded text-[10px] font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 cursor-pointer"
                            >
                              Keep Cloud Version
                            </button>
                            {conflict.conflictType === 'version_mismatch' && (
                              <button
                                type="button"
                                disabled={resolvingId === conflict.id}
                                onClick={() => handleResolve(conflict, 'keep_local')}
                                className="px-2.5 py-1 rounded text-[10px] font-bold bg-[#0984E3] text-white cursor-pointer"
                              >
                                Apply This Device&apos;s Edit
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          disabled={resolvingId === conflict.id}
                          onClick={() => handleResolve(conflict, 'dismissed')}
                          className="px-2 py-1 rounded text-[10px] font-semibold border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Local Storage Health */}
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                {storageEngineLabel}
              </span>
              <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                {usedMb} MB / {quotaMb} MB
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  storageHealth.isLowSpace
                    ? 'bg-red-500'
                    : storageHealth.usagePercent > 65
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(4, storageHealth.usagePercent || 4))}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {storageHealth.persistenceGuaranteeNote}
            </p>
          </div>

          {/* Detailed Sync History (Authorized Roles Only) */}
          {canManageSyncAndConflicts && (
            <div className="p-3">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#0984E3]" />
                  Recent Sync History ({syncHistory.length})
                </span>
                {showHistory ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showHistory && (
                <div className="mt-2.5 space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {syncHistory.length === 0 ? (
                    <p className="text-[11px] text-slate-400 py-2 text-center">
                      No background sync runs recorded yet on this device.
                    </p>
                  ) : (
                    syncHistory.slice(0, 12).map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 p-2 text-[10px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-bold uppercase ${
                              entry.status === 'success'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : entry.status === 'partial'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {entry.status} · {entry.trigger.replace(/_/g, ' ')}
                          </span>
                          <span className="text-slate-400 font-mono">
                            {new Date(entry.timestamp).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5">{entry.summary}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

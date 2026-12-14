import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Briefcase,
  Database,
  GitBranch,
  HardDriveDownload,
  Scale,
  ArrowRight,
  ArrowLeft,
  Upload,
  Download,
  Cloud,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  FileJson,
  Clock,
  ShieldCheck,
  Sparkles,
  Settings,
  Layers,
  History,
  Trash2,
  FolderArchive,
  BookOpen,
} from 'lucide-react';
import { useShop, AdditionalWorkSection } from '../context/ShopContext';
import { BusinessDataMigrationView } from './BusinessDataMigrationView';
import { BranchManagementView } from './BranchManagementView';
import { LegalPoliciesView } from './LegalPoliciesView';
import { FirebaseIntegrationPanel } from '../components/FirebaseIntegrationPanel';

interface AdditionalWorkViewProps {
  forcedSection?: AdditionalWorkSection;
}

interface BackupHistoryEntry {
  id: string;
  action: 'json_export' | 'json_restore' | 'cloud_sync' | 'cloud_restore';
  fileName: string;
  fileSizeBytes?: number;
  summary: string;
  status: 'success' | 'failed';
  performedBy: string;
  performedAt: string;
}

const SECTION_NAV: Array<{
  id: AdditionalWorkSection;
  num?: string;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: Briefcase },
  {
    id: 'data_migration',
    num: '01',
    label: 'Data Migration & Opening Balances',
    shortLabel: '01. Data Migration',
    icon: Database,
  },
  {
    id: 'branches',
    num: '02',
    label: 'Branch Management & Stock Transfers',
    shortLabel: '02. Branches & Transfers',
    icon: GitBranch,
  },
  {
    id: 'backup',
    num: '03',
    label: 'Backup & Data Management',
    shortLabel: '03. Backup & Data',
    icon: HardDriveDownload,
  },
  {
    id: 'legal',
    num: '04',
    label: 'Legal & Document Centre',
    shortLabel: '04. Legal Centre',
    icon: Scale,
  },
];

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdditionalWorkView: React.FC<AdditionalWorkViewProps> = ({ forcedSection }) => {
  const {
    business,
    products,
    customers,
    suppliers,
    invoices,
    purchases,
    expenses,
    branches,
    activeBranch,
    currentStaff,
    additionalWorkSection,
    setAdditionalWorkSection,
    setActiveView,
    openDataMigrationWorkspace,
    migrationJobs,
    migrationDrafts,
    openingBalanceEntries,
    exportDataJson,
    importDataJson,
    isOnline,
    isSyncing,
    lastSyncedAt,
    triggerManualSync,
    restoreFromFirebaseCloud,
  } = useShop();

  const currentSection: AdditionalWorkSection = forcedSection || additionalWorkSection || 'overview';

  const navigateSection = (next: AdditionalWorkSection) => {
    setAdditionalWorkSection(next);
    setActiveView('additional_work');
  };

  // =========================================================================
  // REAL PERSISTED BACKUP & RECOVERY HISTORY (Per Business, Zero Fake Entries)
  // =========================================================================
  const backupStorageKey = `vyaparrise_backup_history_${business.id}`;
  const [backupHistory, setBackupHistory] = useState<BackupHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(backupStorageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(backupStorageKey);
      setBackupHistory(raw ? JSON.parse(raw) : []);
    } catch {
      setBackupHistory([]);
    }
  }, [backupStorageKey]);

  const appendBackupLog = (entry: Omit<BackupHistoryEntry, 'id' | 'performedAt' | 'performedBy'>) => {
    const record: BackupHistoryEntry = {
      ...entry,
      id: `BKP-${Date.now().toString(36).toUpperCase()}`,
      performedBy: currentStaff?.name || business.ownerName || 'Owner',
      performedAt: new Date().toISOString(),
    };
    setBackupHistory((prev) => {
      const updated = [record, ...prev].slice(0, 50);
      try {
        localStorage.setItem(backupStorageKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const [backupNotice, setBackupNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [pendingRestoreFile, setPendingRestoreFile] = useState<{
    fileName: string;
    fileSize: number;
    content: string;
    previewCounts: string;
  } | null>(null);
  const [cloudRestoring, setCloudRestoring] = useState(false);
  const [cloudSyncingNow, setCloudSyncingNow] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const activeBranchesCount = useMemo(
    () => branches.filter((b) => (b.branchStatus || 'Active').toLowerCase() === 'active').length,
    [branches]
  );

  const failedMigrationJobsCount = useMemo(
    () => migrationJobs.filter((j) => j.failedCount > 0).length,
    [migrationJobs]
  );

  // 1. Export Complete JSON Backup
  const handleExportJsonBackup = () => {
    try {
      const jsonStr = exportDataJson();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const dateStamp = new Date().toISOString().split('T')[0];
      const safeName = (business.name || 'VYAPARRISE').replace(/[^a-zA-Z0-9_-]+/g, '_');
      const fileName = `VYAPARRISE_Backup_${safeName}_${dateStamp}.json`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const summary = `${products.length} products, ${invoices.length} invoices, ${customers.length} customers, ${suppliers.length} suppliers`;
      appendBackupLog({
        action: 'json_export',
        fileName,
        fileSizeBytes: blob.size,
        summary,
        status: 'success',
      });
      setBackupNotice({
        type: 'success',
        text: `JSON backup "${fileName}" (${formatBytes(blob.size)}) downloaded successfully.`,
      });
    } catch (err: any) {
      appendBackupLog({
        action: 'json_export',
        fileName: 'export_failed.json',
        summary: err?.message || 'Backup export failed',
        status: 'failed',
      });
      setBackupNotice({
        type: 'error',
        text: 'Could not generate JSON backup. Please try again.',
      });
    }
  };

  // 2. Stage & Validate JSON File Before Restore
  const handleSelectRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupNotice(null);

    if (!file.name.toLowerCase().endsWith('.json')) {
      setBackupNotice({
        type: 'error',
        text: 'Please select a valid .json backup file exported from VYAPARRISE.',
      });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      try {
        const parsed = JSON.parse(content);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure');
        }
        const prodCount = Array.isArray(parsed.products) ? parsed.products.length : 0;
        const invCount = Array.isArray(parsed.invoices) ? parsed.invoices.length : 0;
        const custCount = Array.isArray(parsed.customers) ? parsed.customers.length : 0;
        const supCount = Array.isArray(parsed.suppliers) ? parsed.suppliers.length : 0;
        setPendingRestoreFile({
          fileName: file.name,
          fileSize: file.size,
          content,
          previewCounts: `${prodCount} products • ${invCount} invoices • ${custCount} customers • ${supCount} suppliers`,
        });
      } catch {
        setBackupNotice({
          type: 'error',
          text: 'The selected file is corrupted or not a valid VYAPARRISE JSON backup.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmJsonRestore = () => {
    if (!pendingRestoreFile) return;
    const ok = importDataJson(pendingRestoreFile.content);
    if (ok) {
      appendBackupLog({
        action: 'json_restore',
        fileName: pendingRestoreFile.fileName,
        fileSizeBytes: pendingRestoreFile.fileSize,
        summary: `Restored ${pendingRestoreFile.previewCounts}`,
        status: 'success',
      });
      setBackupNotice({
        type: 'success',
        text: `Backup "${pendingRestoreFile.fileName}" restored successfully into your workspace.`,
      });
    } else {
      appendBackupLog({
        action: 'json_restore',
        fileName: pendingRestoreFile.fileName,
        fileSizeBytes: pendingRestoreFile.fileSize,
        summary: 'Restore rejected due to invalid backup schema',
        status: 'failed',
      });
      setBackupNotice({
        type: 'error',
        text: 'Restore failed. Ensure the JSON file was exported from VYAPARRISE.',
      });
    }
    setPendingRestoreFile(null);
  };

  // 3. Trigger Manual Cloud Sync
  const handleManualCloudSync = async () => {
    setCloudSyncingNow(true);
    setBackupNotice(null);
    try {
      await triggerManualSync();
      appendBackupLog({
        action: 'cloud_sync',
        fileName: 'Firebase Cloud Snapshot',
        summary: `Synced ${products.length} products, ${invoices.length} invoices & ledgers`,
        status: 'success',
      });
      setBackupNotice({
        type: 'success',
        text: 'Business records synced with Firebase Cloud successfully.',
      });
    } catch (err: any) {
      appendBackupLog({
        action: 'cloud_sync',
        fileName: 'Firebase Cloud Snapshot',
        summary: err?.message || 'Cloud sync failed',
        status: 'failed',
      });
      setBackupNotice({
        type: 'error',
        text: 'Cloud sync encountered an error. Check your internet connection and Firebase setup.',
      });
    } finally {
      setCloudSyncingNow(false);
    }
  };

  // 4. Restore from Firebase Cloud
  const handleCloudRestore = async () => {
    setCloudRestoring(true);
    setBackupNotice(null);
    try {
      const ok = await restoreFromFirebaseCloud();
      appendBackupLog({
        action: 'cloud_restore',
        fileName: 'Firebase Cloud Restore',
        summary: ok
          ? 'Restored latest cloud business snapshot'
          : 'No cloud backup found or cloud sync unavailable',
        status: ok ? 'success' : 'failed',
      });
      setBackupNotice(
        ok
          ? {
              type: 'success',
              text: 'Latest cloud data snapshot restored from Firebase successfully.',
            }
          : {
              type: 'info',
              text: 'No newer cloud snapshot was found for this business ID. Sync your current workspace first.',
            }
      );
    } catch {
      setBackupNotice({
        type: 'error',
        text: 'Cloud restore failed. Please verify your Firebase Cloud connection.',
      });
    } finally {
      setCloudRestoring(false);
    }
  };

  const handleClearBackupHistory = () => {
    setBackupHistory([]);
    try {
      localStorage.removeItem(backupStorageKey);
    } catch {}
    setBackupNotice({
      type: 'info',
      text: 'Local backup activity log cleared. Your business data and downloaded files are unaffected.',
    });
  };

  return (
    <div className="w-full min-h-full bg-[#F5F6FA] dark:bg-[#0F1419] text-[#1E272E] dark:text-[#F5F6FA] pb-12">
      {/* Persistent Top Workspace Bar for Additional Work */}
      <div className="bg-white dark:bg-[#161E26] border-b border-[#E2E8F0] dark:border-[#2A3642] px-4 sm:px-6 lg:px-8 py-5">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] text-[10px] font-black uppercase tracking-wider">
                <Briefcase className="w-3.5 h-3.5" />
                Additional Work
              </span>
              {currentSection !== 'overview' && (
                <>
                  <span className="text-slate-400">/</span>
                  <button
                    type="button"
                    onClick={() => navigateSection('overview')}
                    className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-[#0984E3] transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All 4 Modules</span>
                  </button>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#1E272E] dark:text-white">
              Additional Work
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Dedicated business operations workspace for Data Migration, Multi-Branch Stock Transfers, Backup &amp; Recovery, and Legal Compliance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activeBranch && (
              <div className="px-3.5 py-2 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642] text-xs flex items-center gap-2">
                <GitBranch className="w-3.5 h-3.5 text-[#0984E3]" />
                <span className="text-slate-500">Active Branch:</span>
                <span className="font-bold text-[#1E272E] dark:text-white">
                  {activeBranch.branchName} ({activeBranch.branchCode})
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setActiveView('settings')}
              className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#1E272E] hover:border-[#0984E3] text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#0984E3]" />
              <span>Business Settings</span>
            </button>
          </div>
        </div>

        {/* Top Section Navigation Strip (Mobile + Desktop) */}
        <div className="max-w-7xl mx-auto mt-5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {SECTION_NAV.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateSection(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition cursor-pointer border ${
                  isActive
                    ? 'bg-[#0984E3] text-white border-[#0984E3] shadow-xs'
                    : 'bg-[#F5F6FA] dark:bg-[#1E272E] text-slate-700 dark:text-slate-200 border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* OVERVIEW DASHBOARD: 4 SPACIOUS OPERATIONAL CARDS                  */}
      {/* ================================================================= */}
      {currentSection === 'overview' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
          {/* 4 Main Additional Work Module Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 01. DATA MIGRATION & OPENING BALANCES */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] rounded-2xl p-6 sm:p-7 shadow-xs transition flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
                      <Database className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#0984E3]">
                        Module 01 • Transfers &amp; Ledgers
                      </span>
                      <h2 className="text-lg sm:text-xl font-black text-[#1E272E] dark:text-white leading-tight">
                        Data Migration &amp; Opening Balances
                      </h2>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    10 Templates
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Import previous business records from Excel/CSV or set starting Customer, Supplier, Cash, Bank, and branch-wise Opening Stock balances with full GST validation and error reporting.
                </p>

                {/* Live Real Stats */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Imports Run</p>
                    <p className="text-lg font-black tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                      {migrationJobs.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Opening Entries</p>
                    <p className="text-lg font-black tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                      {openingBalanceEntries.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Saved Drafts</p>
                    <p className="text-lg font-black tabular-nums text-[#0984E3] mt-0.5">
                      {migrationDrafts.length}
                    </p>
                  </div>
                </div>

                {/* Capabilities Checklist */}
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Excel / CSV 8-Step Import</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Previous Sales &amp; Purchase Bills</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Customer, Supplier &amp; Stock Opening</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>
                      Error Excel &amp; Retry
                      {failedMigrationJobsCount > 0 ? ` (${failedMigrationJobsCount})` : ''}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642]">
                <button
                  type="button"
                  onClick={() => openDataMigrationWorkspace('dashboard')}
                  className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <span>Open Migration Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openDataMigrationWorkspace('opening_balances')}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold transition cursor-pointer"
                >
                  Opening Balances
                </button>
                <button
                  type="button"
                  onClick={() => openDataMigrationWorkspace('templates')}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A]" />
                  <span>10 Templates</span>
                </button>
              </div>
            </div>

            {/* 02. BRANCH MANAGEMENT & STOCK TRANSFERS */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] rounded-2xl p-6 sm:p-7 shadow-xs transition flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-[#00CEC9]/15 text-[#009996] dark:text-[#00CEC9] flex items-center justify-center shrink-0">
                      <GitBranch className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#009996] dark:text-[#00CEC9]">
                        Module 02 • Multi-Branch Control
                      </span>
                      <h2 className="text-lg sm:text-xl font-black text-[#1E272E] dark:text-white leading-tight">
                        Branch Management &amp; Stock Transfers
                      </h2>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    {activeBranch?.branchCode || 'Main'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Create and manage store branches with unique Branch Codes, assign branch managers &amp; staff, monitor branch-wise stock, and dispatch inter-branch stock transfers with full status tracking.
                </p>

                {/* Live Real Stats */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Branches</p>
                    <p className="text-lg font-black tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                      {branches.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Active Branches</p>
                    <p className="text-lg font-black tabular-nums text-[#16A34A] mt-0.5">
                      {activeBranchesCount}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Tracked SKUs</p>
                    <p className="text-lg font-black tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                      {products.length}
                    </p>
                  </div>
                </div>

                {/* Capabilities Checklist */}
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Add / Edit Branches &amp; Codes</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Manager &amp; Staff Assignment</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Inter-Branch Stock Transfers</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Transfer History &amp; Live Status</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642]">
                <button
                  type="button"
                  onClick={() => navigateSection('branches')}
                  className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <span>Open Branches &amp; Transfers</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 03. BACKUP & DATA MANAGEMENT */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] rounded-2xl p-6 sm:p-7 shadow-xs transition flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center shrink-0">
                      <HardDriveDownload className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#16A34A]">
                        Module 03 • Continuity &amp; Recovery
                      </span>
                      <h2 className="text-lg sm:text-xl font-black text-[#1E272E] dark:text-white leading-tight">
                        Backup &amp; Data Management
                      </h2>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                      isOnline
                        ? 'bg-[#16A34A]/10 text-[#16A34A]'
                        : 'bg-[#F59E0B]/15 text-[#F59E0B]'
                    }`}
                  >
                    {isOnline ? 'Cloud Ready' : 'Offline Mode'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Download complete portable JSON backups, restore records safely from JSON files, sync or recover snapshots from Firebase Cloud, and audit your backup &amp; restore history.
                </p>

                {/* Live Real Stats */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Logged Backups</p>
                    <p className="text-lg font-black tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                      {backupHistory.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Invoices Saved</p>
                    <p className="text-lg font-black tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                      {invoices.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Last Cloud Sync</p>
                    <p className="text-xs font-bold text-[#1E272E] dark:text-white mt-1.5 truncate">
                      {lastSyncedAt
                        ? new Date(lastSyncedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Not synced'}
                    </p>
                  </div>
                </div>

                {/* Capabilities Checklist */}
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Complete JSON Export</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Validated JSON Import</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Firebase Cloud Restore</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Backup History &amp; Recovery</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642]">
                <button
                  type="button"
                  onClick={() => navigateSection('backup')}
                  className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <span>Open Backup &amp; Recovery</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleExportJsonBackup}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>Quick JSON Export</span>
                </button>
              </div>
            </div>

            {/* 04. LEGAL & DOCUMENT CENTRE */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] rounded-2xl p-6 sm:p-7 shadow-xs transition flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-[#1E272E]/10 dark:bg-slate-800 text-[#1E272E] dark:text-slate-100 flex items-center justify-center shrink-0">
                      <Scale className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Module 04 • Compliance &amp; Policies
                      </span>
                      <h2 className="text-lg sm:text-xl font-black text-[#1E272E] dark:text-white leading-tight">
                        Legal &amp; Document Centre
                      </h2>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 shrink-0">
                    EN / हिन्दी
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Review all 11 official VYAPARRISE compliance documents including Terms &amp; Conditions, DPDP Privacy Policy, Refund Policy, Grievance Redressal, and Data Processing Agreement (DPA).
                </p>

                {/* Live Real Stats */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Policy Docs</p>
                    <p className="text-lg font-black tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                      11
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Languages</p>
                    <p className="text-lg font-black text-[#1E272E] dark:text-white mt-0.5">
                      EN &amp; HI
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Compliance</p>
                    <p className="text-xs font-black text-[#16A34A] mt-1.5">DPDP Ready</p>
                  </div>
                </div>

                {/* Capabilities Checklist */}
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Terms &amp; Conditions</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>DPDP Privacy Policy</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Refund &amp; Grievance Policies</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span>Data Processing Agreement (DPA)</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642]">
                <button
                  type="button"
                  onClick={() => navigateSection('legal')}
                  className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <span>Open Legal &amp; Document Centre</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Clear Workspace Architecture Strip (3 Separated Pillars) */}
          <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
              <div className="space-y-1">
                <p className="text-xs font-black text-[#1E272E] dark:text-white flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-[#0984E3]" />
                  <span>1. Settings (14 Sections)</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Business profile, GST, invoices, POS, theme, integrations &amp; account security.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('settings')}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-[#0984E3] shrink-0 cursor-pointer hover:border-[#0984E3]"
              >
                Open
              </button>
            </div>

            <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#0984E3]/8 border border-[#0984E3]/30">
              <div className="space-y-1">
                <p className="text-xs font-black text-[#0984E3] flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  <span>2. Additional Work (Active)</span>
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Data Migration, Branch Stock Transfers, Backup &amp; Recovery, and Legal Centre.
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#0984E3] text-white text-[10px] font-black shrink-0">
                Current
              </span>
            </div>

            <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642]">
              <div className="space-y-1">
                <p className="text-xs font-black text-[#1E272E] dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#00CEC9]" />
                  <span>3. GOLDNIFI AI</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Independent AI chat workspace, AI Tools, HSN Finder &amp; chat history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('ai_assistant')}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-[#0984E3] shrink-0 cursor-pointer hover:border-[#0984E3]"
              >
                Open
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 01. DATA MIGRATION & OPENING BALANCES                             */}
      {/* ================================================================= */}
      {currentSection === 'data_migration' && (
        <BusinessDataMigrationView
          embeddedInAdditionalWork
          onBackToAdditionalWork={() => navigateSection('overview')}
        />
      )}

      {/* ================================================================= */}
      {/* 02. BRANCH MANAGEMENT & STOCK TRANSFERS                           */}
      {/* ================================================================= */}
      {currentSection === 'branches' && (
        <div className="w-full">
          <BranchManagementView />
        </div>
      )}

      {/* ================================================================= */}
      {/* 03. BACKUP & DATA MANAGEMENT                                      */}
      {/* ================================================================= */}
      {currentSection === 'backup' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
          {/* Status Banner */}
          {backupNotice && (
            <div
              className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
                backupNotice.type === 'success'
                  ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#16A34A]'
                  : backupNotice.type === 'error'
                  ? 'bg-[#DC2626]/10 border-[#DC2626]/30 text-[#DC2626]'
                  : 'bg-[#0984E3]/10 border-[#0984E3]/30 text-[#0984E3]'
              }`}
            >
              <div className="flex items-center gap-2">
                {backupNotice.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{backupNotice.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBackupNotice(null)}
                className="text-xs underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Live Dataset Snapshot Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Products', value: products.length },
              { label: 'Sales Invoices', value: invoices.length },
              { label: 'Purchase Bills', value: purchases.length },
              { label: 'Customers', value: customers.length },
              { label: 'Suppliers', value: suppliers.length },
              { label: 'Expenses', value: expenses.length },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl p-4"
              >
                <p className="text-[11px] font-bold text-slate-500">{stat.label}</p>
                <p className="text-xl font-black tabular-nums text-[#1E272E] dark:text-white mt-1">
                  {stat.value.toLocaleString('en-IN')}
                </p>
              </div>
            ))}
          </div>

          {/* Primary Actions Grid: JSON Export, JSON Import, Cloud Restore */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* JSON Export */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center">
                  <FileJson className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-[#1E272E] dark:text-white">
                  Complete JSON Export
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Download a portable JSON snapshot of your entire business including products, GST invoices, purchases, khata ledgers, customers, suppliers, expenses, and settings.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportJsonBackup}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Complete JSON Backup</span>
              </button>
            </div>

            {/* JSON Import & Recovery */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-xl bg-[#00CEC9]/15 text-[#009996] dark:text-[#00CEC9] flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-[#1E272E] dark:text-white">
                  JSON Import &amp; File Recovery
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Restore a previously exported VYAPARRISE JSON backup. Files are validated before restoration so you can confirm the record counts first.
                </p>
              </div>

              {pendingRestoreFile ? (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-2.5">
                  <p className="text-xs font-black text-amber-900 dark:text-amber-200 truncate">
                    Ready: {pendingRestoreFile.fileName} ({formatBytes(pendingRestoreFile.fileSize)})
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Contains: {pendingRestoreFile.previewCounts}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmJsonRestore}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      Confirm Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingRestoreFile(null)}
                      className="py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleSelectRestoreFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => restoreInputRef.current?.click()}
                    className="w-full py-2.5 px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] bg-[#F5F6FA] dark:bg-[#1E272E] text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#0984E3]" />
                    <span>Choose JSON Backup to Restore</span>
                  </button>
                </>
              )}
            </div>

            {/* Cloud Sync & Restore */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
                  <Cloud className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-[#1E272E] dark:text-white">
                  Cloud Backup &amp; Cloud Restore
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Push your current records to Firebase Cloud or recover the latest cloud snapshot directly onto this device.
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Last synced:{' '}
                  <span className="font-mono text-[#1E272E] dark:text-slate-200">
                    {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString('en-IN') : 'Not synced yet'}
                  </span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleManualCloudSync}
                  disabled={cloudSyncingNow || isSyncing}
                  className="py-2.5 px-3 rounded-xl bg-[#16A34A] hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cloudSyncingNow || isSyncing ? 'animate-spin' : ''}`}
                  />
                  <span>{cloudSyncingNow || isSyncing ? 'Syncing...' : 'Sync Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloudRestore}
                  disabled={cloudRestoring}
                  className="py-2.5 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <FolderArchive className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>{cloudRestoring ? 'Restoring...' : 'Cloud Restore'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Backup & Recovery History Table */}
          <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-[#1E272E] dark:text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-[#0984E3]" />
                  <span>Backup &amp; Recovery History ({backupHistory.length})</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Real log of JSON exports, restores, and cloud snapshots performed for {business.name}.
                </p>
              </div>
              {backupHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearBackupHistory}
                  className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] hover:border-rose-400 text-xs font-bold text-slate-500 hover:text-rose-600 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Log</span>
                </button>
              )}
            </div>

            {backupHistory.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#2A3642] text-center space-y-2">
                <Clock className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-[#1E272E] dark:text-white">
                  No backup or recovery actions recorded yet
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Click &ldquo;Download Complete JSON Backup&rdquo; or &ldquo;Sync Now&rdquo; above to create your first verified backup record.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#2A3642]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F5F6FA] dark:bg-[#1E272E] text-slate-500 text-[10px] uppercase border-b border-[#E2E8F0] dark:border-[#2A3642]">
                      <th className="py-3 px-3.5">Date &amp; Time</th>
                      <th className="py-3 px-3.5">Operation</th>
                      <th className="py-3 px-3.5">File / Source</th>
                      <th className="py-3 px-3.5">Size</th>
                      <th className="py-3 px-3.5">Details</th>
                      <th className="py-3 px-3.5">By</th>
                      <th className="py-3 px-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                    {backupHistory.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 px-3.5 font-mono text-[11px] whitespace-nowrap">
                          {new Date(item.performedAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 font-bold whitespace-nowrap">
                          {item.action === 'json_export'
                            ? 'JSON Export'
                            : item.action === 'json_restore'
                            ? 'JSON Restore'
                            : item.action === 'cloud_sync'
                            ? 'Cloud Sync'
                            : 'Cloud Restore'}
                        </td>
                        <td className="py-3 px-3.5 font-mono text-[11px] text-[#0984E3]">
                          {item.fileName}
                        </td>
                        <td className="py-3 px-3.5 font-mono text-[11px]">
                          {formatBytes(item.fileSizeBytes)}
                        </td>
                        <td className="py-3 px-3.5 text-slate-600 dark:text-slate-300">
                          {item.summary}
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">{item.performedBy}</td>
                        <td className="py-3 px-3.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              item.status === 'success'
                                ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                : 'bg-[#DC2626]/10 text-[#DC2626]'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Embedded Existing Firebase Cloud Integration Diagnostics & Sync Controls */}
          <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0] dark:border-[#2A3642]">
              <div>
                <h3 className="text-sm font-black text-[#1E272E] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0984E3]" />
                  <span>Firebase Cloud Sync &amp; Recovery Controls</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time cloud database status and recovery tools synced with your VYAPARRISE account.
                </p>
              </div>
            </div>
            <FirebaseIntegrationPanel />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 04. LEGAL & DOCUMENT CENTRE (ALL 11 DOCS, ENGLISH & HINDI)        */}
      {/* ================================================================= */}
      {currentSection === 'legal' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
          <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E2E8F0] dark:border-[#2A3642]">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#0984E3]" />
                <div>
                  <h2 className="text-base font-black text-[#1E272E] dark:text-white">
                    Legal &amp; Document Centre — All 11 Official Policies (English &amp; Hindi)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Terms &amp; Conditions, DPDP Privacy Policy, Refund Policy, Grievance Policy, DPA &amp; Compliance Documents.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateSection('overview')}
                className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Additional Work</span>
              </button>
            </div>
            <LegalPoliciesView
              businessId={business.id}
              businessName={business.name}
              userName={business.ownerName}
              userEmail={business.email}
              userPhone={business.phone}
            />
          </div>
        </div>
      )}
    </div>
  );
};

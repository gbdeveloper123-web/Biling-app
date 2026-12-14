import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  GitBranch,
  History,
  Info,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  Undo2,
  Upload,
  AlertCircle,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency } from '../utils/formatters';
import {
  ColumnMappingEntry,
  DuplicatePolicy,
  MIGRATION_CATEGORIES,
  ManualOpeningBalanceEntry,
  MigrationCategoryId,
  MigrationDraftRecord,
  MigrationJobRecord,
  MigrationMode,
  MigrationWizardStep,
  ParsedSpreadsheetResult,
  ValidatedMigrationRow,
  getMigrationCategoryConfig,
} from '../types/migration';
import {
  autoMapColumns,
  buildErrorExportRows,
  computeDeterministicContentHash,
  createMigrationSessionId,
  generateCategoryCsvTemplateBlob,
  generateCategoryExcelTemplateBlob,
  generateErrorExcelReportBlob,
  generateProcessedPreviewExcelBlob,
  parseUploadedSpreadsheetFile,
  triggerFileBlobDownload,
} from '../services/excelMigrationEngine';
import {
  calculateOpeningBalanceReconciliation,
  fromPaise,
  toPaise,
  validateMigrationDataset,
} from '../services/migrationValidationEngine';
import {
  triggerAuthorizedFileDownload,
  uploadFileToFirebaseStorage,
} from '../services/firebaseStorageService';
import type { StorageFileMetadata } from '../shared/storagePolicy';

interface PreviewColumnDef {
  key: string;
  label: string;
  align?: 'left' | 'right';
  isMoney?: boolean;
  isNumber?: boolean;
  inputPlaceholder?: string;
}

const getPreviewColumnsForCategory = (catId: MigrationCategoryId): PreviewColumnDef[] => {
  switch (catId) {
    case 'customers':
      return [
        { key: 'customerName', label: 'Customer Name', inputPlaceholder: 'Full name' },
        { key: 'mobileNumber', label: 'Phone Number', inputPlaceholder: '10-digit mobile' },
        { key: 'email', label: 'Email Address', inputPlaceholder: 'Optional email' },
        { key: 'billingAddress', label: 'Address', inputPlaceholder: 'Optional address' },
        { key: 'openingReceivable', label: 'Outstanding Payment', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'suppliers':
      return [
        { key: 'supplierName', label: 'Supplier Name', inputPlaceholder: 'Business name' },
        { key: 'mobileNumber', label: 'Phone Number', inputPlaceholder: '10-digit mobile' },
        { key: 'email', label: 'Email Address', inputPlaceholder: 'Optional email' },
        { key: 'address', label: 'Address', inputPlaceholder: 'Optional address' },
        { key: 'openingPayable', label: 'Outstanding Payment', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'products':
      return [
        { key: 'productName', label: 'Product Name', inputPlaceholder: 'Item name' },
        { key: 'sku', label: 'SKU', inputPlaceholder: 'Unique SKU' },
        { key: 'unit', label: 'Unit', inputPlaceholder: 'PCS' },
        { key: 'purchasePrice', label: 'Purchase Price', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'sellingPrice', label: 'Selling Price', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'mrp', label: 'MRP', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'opening_stock':
      return [
        { key: 'sku', label: 'SKU', inputPlaceholder: 'Product SKU' },
        { key: 'productName', label: 'Product Name', inputPlaceholder: 'Item name' },
        { key: 'branchCode', label: 'Branch Code', inputPlaceholder: 'KAN-001' },
        { key: 'openingQuantity', label: 'Opening Stock', align: 'right', isNumber: true, inputPlaceholder: '0' },
        { key: 'purchaseRate', label: 'Purchase Rate', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'stockValue', label: 'Stock Value', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'sales_bills':
      return [
        { key: 'invoiceNo', label: 'Invoice #', inputPlaceholder: 'INV-001' },
        { key: 'customerName', label: 'Customer Name', inputPlaceholder: 'Customer' },
        { key: 'invoiceDate', label: 'Date', inputPlaceholder: 'YYYY-MM-DD' },
        { key: 'invoiceTotal', label: 'Total Amount', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'amountPaid', label: 'Paid Amount', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'outstandingAmount', label: 'Balance Due', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'purchase_bills':
      return [
        { key: 'supplierInvoiceNo', label: 'Supplier Bill #', inputPlaceholder: 'BILL-001' },
        { key: 'supplierName', label: 'Supplier Name', inputPlaceholder: 'Supplier' },
        { key: 'purchaseDate', label: 'Date', inputPlaceholder: 'YYYY-MM-DD' },
        { key: 'branchCode', label: 'Branch', inputPlaceholder: 'KAN-001' },
        { key: 'invoiceTotal', label: 'Total Amount', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'amountPaid', label: 'Paid Amount', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'outstandingAmount', label: 'Balance Due', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'customer_outstanding':
      return [
        { key: 'customerName', label: 'Customer Name', inputPlaceholder: 'Customer' },
        { key: 'invoiceRef', label: 'Bill Ref', inputPlaceholder: 'Optional ref' },
        { key: 'openingBalanceDate', label: 'As-On Date', inputPlaceholder: 'YYYY-MM-DD' },
        { key: 'invoiceAmount', label: 'Bill Total', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'paidAmount', label: 'Paid', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'outstandingAmount', label: 'Outstanding Payment', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'supplier_outstanding':
      return [
        { key: 'supplierName', label: 'Supplier Name', inputPlaceholder: 'Supplier' },
        { key: 'supplierInvoiceNo', label: 'Bill Ref', inputPlaceholder: 'Optional ref' },
        { key: 'openingBalanceDate', label: 'As-On Date', inputPlaceholder: 'YYYY-MM-DD' },
        { key: 'billAmount', label: 'Bill Total', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'paidAmount', label: 'Paid', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'outstandingAmount', label: 'Outstanding Payment', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    case 'opening_cash_bank':
      return [
        { key: 'accountName', label: 'Account Name', inputPlaceholder: 'Cash / Bank' },
        { key: 'accountType', label: 'Account Type', inputPlaceholder: 'Cash / Bank' },
        { key: 'nature', label: 'Nature', inputPlaceholder: 'Debit / Credit' },
        { key: 'openingBalance', label: 'Opening Balance', align: 'right', isMoney: true, inputPlaceholder: '0' },
        { key: 'asOnDate', label: 'As-On Date', inputPlaceholder: 'YYYY-MM-DD' },
      ];
    case 'expenses':
      return [
        { key: 'expenseDate', label: 'Date', inputPlaceholder: 'YYYY-MM-DD' },
        { key: 'category', label: 'Category', inputPlaceholder: 'Rent / Salary' },
        { key: 'description', label: 'Description', inputPlaceholder: 'Details' },
        { key: 'paymentMode', label: 'Payment Mode', inputPlaceholder: 'cash / upi' },
        { key: 'amount', label: 'Amount', align: 'right', isMoney: true, inputPlaceholder: '0' },
      ];
    default:
      return [];
  }
};

type WorkspaceSection = 'dashboard' | 'import' | 'opening_balances' | 'templates' | 'history';

const WIZARD_STEPS: Array<{ num: MigrationWizardStep; label: string }> = [
  { num: 1, label: 'Select Data' },
  { num: 2, label: 'Download Template' },
  { num: 3, label: 'Upload File' },
  { num: 4, label: 'Map Columns' },
  { num: 5, label: 'Validate Data' },
  { num: 6, label: 'Preview Import' },
  { num: 7, label: 'Confirm Import' },
  { num: 8, label: 'Import Report' },
];

interface BusinessDataMigrationViewProps {
  embeddedInAdditionalWork?: boolean;
  onBackToAdditionalWork?: () => void;
}

export const BusinessDataMigrationView: React.FC<BusinessDataMigrationViewProps> = ({
  embeddedInAdditionalWork = false,
  onBackToAdditionalWork,
}) => {
  const {
    business,
    branches,
    activeBranch,
    customers,
    suppliers,
    products,
    invoices,
    purchases,
    expenses,
    currentStaff,
    isCurrentStaffOwner,
    setActiveView,
    migrationLaunchMode,
    setMigrationLaunchMode,
    migrationJobs,
    migrationDrafts,
    openingBalanceEntries,
    saveMigrationDraft,
    deleteMigrationDraft,
    addOpeningBalanceEntry,
    deleteOpeningBalanceEntry,
    commitMigrationRows,
  } = useShop();

  const [section, setSection] = useState<WorkspaceSection>(migrationLaunchMode || 'dashboard');

  useEffect(() => {
    if (migrationLaunchMode && migrationLaunchMode !== section) {
      setSection(migrationLaunchMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [migrationLaunchMode]);

  const switchSection = (next: WorkspaceSection) => {
    setSection(next);
    setMigrationLaunchMode(next);
  };

  // =========================================================================
  // 8-STEP WIZARD STATE (Preserved when navigating back/forth)
  // =========================================================================
  const [wizardStep, setWizardStep] = useState<MigrationWizardStep>(1);
  const [selectedCategory, setSelectedCategory] = useState<MigrationCategoryId>('customers');
  const [migrationMode, setMigrationMode] = useState<MigrationMode>('opening_balances_only');
  const [cutOffDate, setCutOffDate] = useState<string>(
    () => business.openingBalancesCutOffDate || new Date().toISOString().slice(0, 10)
  );
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    () => activeBranch?.branchId || branches[0]?.branchId || ''
  );

  // Upload & Parse State
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedResult, setParsedResult] = useState<ParsedSpreadsheetResult | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isParsingFile, setIsParsingFile] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storageArchiveStatus, setStorageArchiveStatus] = useState<'idle' | 'uploading' | 'saved' | 'error'>('idle');
  const [storageArchiveProgress, setStorageArchiveProgress] = useState<number>(0);
  const [storageArchivedFile, setStorageArchivedFile] = useState<StorageFileMetadata | null>(null);
  const [storageArchiveError, setStorageArchiveError] = useState<string | null>(null);

  // Mapping State
  const [mappings, setMappings] = useState<ColumnMappingEntry[]>([]);
  const [presetSavedNotice, setPresetSavedNotice] = useState<string | null>(null);

  // Validation & Editable Final Review State (strictly isolated per migration session)
  const [duplicatePolicy, setDuplicatePolicy] = useState<DuplicatePolicy>('skip');
  const [manualResolutions, setManualResolutions] = useState<
    Record<number, 'skip' | 'update' | 'import_anyway'>
  >({});
  const [editedRows, setEditedRows] = useState<Record<number, Record<string, string>>>({});
  const [excludedRowNumbers, setExcludedRowNumbers] = useState<number[]>([]);
  const [editingRowNumber, setEditingRowNumber] = useState<number | null>(null);
  const [expandedEditRowNumber, setExpandedEditRowNumber] = useState<number | null>(null);
  const [previewTab, setPreviewTab] = useState<'records' | 'verification'>('records');
  const [previewFilter, setPreviewFilter] = useState<
    'all' | 'valid' | 'needs_fix' | 'duplicate' | 'edited' | 'excluded'
  >('all');
  const [verificationFilter, setVerificationFilter] = useState<
    'financial' | 'issues_and_edits' | 'all'
  >('financial');
  const [previewSearch, setPreviewSearch] = useState<string>('');
  const [showAllPreviewRows, setShowAllPreviewRows] = useState<boolean>(false);
  const [confirmImportChecked, setConfirmImportChecked] = useState<boolean>(false);
  const [confirmCorrectionsChecked, setConfirmCorrectionsChecked] = useState<boolean>(false);
  const [validationFilter, setValidationFilter] = useState<
    'all' | 'valid' | 'warning' | 'error' | 'duplicate'
  >('all');
  const [validationPage, setValidationPage] = useState<number>(1);
  const [validationSearch, setValidationSearch] = useState<string>('');

  // Execution & Report State
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [execProgress, setExecProgress] = useState<{ pct: number; batch: number; total: number }>({
    pct: 0,
    batch: 0,
    total: 1,
  });
  const [activeIdempotencyKey, setActiveIdempotencyKey] = useState<string>(() =>
    `idem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const [retryJobId, setRetryJobId] = useState<string | undefined>(undefined);
  const [completedJob, setCompletedJob] = useState<MigrationJobRecord | null>(null);
  const [draftSavedToast, setDraftSavedToast] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Manual Opening Balances Form State
  const [obEntryType, setObEntryType] =
    useState<ManualOpeningBalanceEntry['entryType']>('cash');
  const [obAccountName, setObAccountName] = useState<string>('');
  const [obEntityId, setObEntityId] = useState<string>('');
  const [obBranchId, setObBranchId] = useState<string>(
    () => activeBranch?.branchId || branches[0]?.branchId || ''
  );
  const [obQuantity, setObQuantity] = useState<string>('0');
  const [obRate, setObRate] = useState<string>('0');
  const [obAmount, setObAmount] = useState<string>('');
  const [obNature, setObNature] = useState<'debit' | 'credit'>('debit');
  const [obAsOnDate, setObAsOnDate] = useState<string>(
    () => business.openingBalancesCutOffDate || new Date().toISOString().slice(0, 10)
  );
  const [obRefNo, setObRefNo] = useState<string>('');
  const [obNotes, setObNotes] = useState<string>('');
  const [obError, setObError] = useState<string | null>(null);
  const [obSuccess, setObSuccess] = useState<string | null>(null);

  const activeCategoryCfg = useMemo(
    () => getMigrationCategoryConfig(selectedCategory),
    [selectedCategory]
  );

  const branchLookupList = useMemo(
    () =>
      branches.map((b) => ({
        branchId: b.branchId,
        branchCode: b.branchCode,
        branchName: b.branchName,
        status: b.branchStatus,
      })),
    [branches]
  );

  const hasImportPermission = useMemo(() => {
    if (isCurrentStaffOwner) return true;
    const role = (currentStaff?.role || '').toLowerCase();
    if (['owner', 'manager', 'accountant'].includes(role)) return true;
    if (role === 'inventory_manager' && ['products', 'opening_stock'].includes(selectedCategory)) {
      return true;
    }
    return false;
  }, [isCurrentStaffOwner, currentStaff?.role, selectedCategory]);

  // Preset helpers
  const getSavedPreset = (catId: MigrationCategoryId): Record<string, string | null> | undefined => {
    try {
      const raw = localStorage.getItem(`vyaparrise_mig_preset_${business.id}_${catId}`);
      return raw ? JSON.parse(raw) : undefined;
    } catch {
      return undefined;
    }
  };

  const handleSaveMappingPreset = () => {
    const mapObj: Record<string, string | null> = {};
    mappings.forEach((m) => {
      mapObj[m.uploadedColumn] = m.targetFieldKey;
    });
    try {
      localStorage.setItem(
        `vyaparrise_mig_preset_${business.id}_${selectedCategory}`,
        JSON.stringify(mapObj)
      );
      setPresetSavedNotice('Column mapping preset saved for future imports.');
      setTimeout(() => setPresetSavedNotice(null), 3000);
    } catch {}
  };

  const handleResetMappings = () => {
    if (!parsedResult) return;
    setMappings(autoMapColumns(activeCategoryCfg, parsedResult.headers, parsedResult.rows));
    setPresetSavedNotice('Column mappings reset to automatic detection.');
    setTimeout(() => setPresetSavedNotice(null), 2500);
  };

  // Download template handlers
  const handleDownloadTemplate = async (
    catId: MigrationCategoryId,
    format: 'xlsx' | 'csv'
  ) => {
    setDownloadingId(`${catId}_${format}`);
    try {
      const branchPairs = branches.map((b) => ({
        branchCode: b.branchCode,
        branchName: b.branchName,
      }));
      if (format === 'xlsx') {
        const { blob, fileName } = await generateCategoryExcelTemplateBlob(catId, branchPairs);
        triggerFileBlobDownload(blob, fileName);
      } else {
        const { blob, fileName } = generateCategoryCsvTemplateBlob(catId, branchPairs);
        triggerFileBlobDownload(blob, fileName);
      }
    } finally {
      setDownloadingId(null);
    }
  };

  // Session reset helper: guarantees zero stale data leaks between uploads or categories
  const clearSessionEditsAndConfirmations = () => {
    setManualResolutions({});
    setEditedRows({});
    setExcludedRowNumbers([]);
    setEditingRowNumber(null);
    setExpandedEditRowNumber(null);
    setPreviewTab('records');
    setPreviewFilter('all');
    setPreviewSearch('');
    setShowAllPreviewRows(false);
    setConfirmImportChecked(false);
    setConfirmCorrectionsChecked(false);
    setValidationPage(1);
  };

  // File Upload & Parsing handler
  const processUploadedFile = async (file: File, sheetName?: string) => {
    setUploadError(null);
    setIsParsingFile(true);
    setUploadProgress(10);
    // Strict session isolation: clear all prior edits/exclusions/confirmations before parsing new file
    clearSessionEditsAndConfirmations();
    try {
      const parsed = await parseUploadedSpreadsheetFile(file, sheetName, (pct) =>
        setUploadProgress(pct)
      );
      setUploadedFile(file);
      setParsedResult(parsed);
      const savedPreset = getSavedPreset(selectedCategory);
      const mapped = autoMapColumns(activeCategoryCfg, parsed.headers, parsed.rows, savedPreset);
      setMappings(mapped);
      setActiveIdempotencyKey(
        `idem_${selectedCategory}_${parsed.fileContentHash.slice(0, 12)}_${parsed.sessionId.slice(-6)}`
      );
      setRetryJobId(undefined);
      setUploadProgress(100);

      // Archive original Excel/CSV file to Firebase Storage under companies/{companyId}/imports/{importJobId}/
      if (!sheetName && business?.id) {
        setStorageArchiveStatus('uploading');
        setStorageArchiveProgress(0);
        setStorageArchivedFile(null);
        setStorageArchiveError(null);
        void uploadFileToFirebaseStorage({
          file,
          category: 'import_file',
          companyId: business.id,
          userId: currentStaff?.id || 'usr_01',
          uploadedBy: currentStaff?.name || 'Business Owner',
          recordId: parsed.sessionId,
          branchId: selectedBranchId || activeBranch?.branchId,
          onProgress: (pct) => setStorageArchiveProgress(pct),
        })
          .then((result) => {
            if (result.success && result.metadata) {
              setStorageArchivedFile(result.metadata);
              setStorageArchiveStatus('saved');
              setStorageArchiveProgress(100);
            } else {
              setStorageArchiveStatus('error');
              setStorageArchiveError(
                result.error || 'Cloud archive skipped (local parsing succeeded).'
              );
            }
          })
          .catch((archiveErr: any) => {
            setStorageArchiveStatus('error');
            setStorageArchiveError(
              archiveErr?.message || 'Cloud archive skipped (local parsing succeeded).'
            );
          });
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Unable to parse spreadsheet file.');
      setParsedResult(null);
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleSheetChange = async (nextSheet: string) => {
    if (!uploadedFile) return;
    await processUploadedFile(uploadedFile, nextSheet);
  };

  // Detect if the exact same file hash was already imported for this category
  const previouslyImportedMatch = useMemo(() => {
    if (!parsedResult?.fileContentHash) return null;
    return (
      migrationJobs.find(
        (j) =>
          j.category === selectedCategory &&
          j.fileContentHash === parsedResult.fileContentHash &&
          (j.status === 'completed' || j.importedCount > 0)
      ) || null
    );
  }, [parsedResult?.fileContentHash, migrationJobs, selectedCategory]);

  // Inline editing handlers for Step 6 Preview
  const handleInlineFieldEdit = (excelRowNumber: number, fieldKey: string, nextValue: string) => {
    setEditedRows((prev) => ({
      ...prev,
      [excelRowNumber]: {
        ...(prev[excelRowNumber] || {}),
        [fieldKey]: nextValue,
      },
    }));
    setConfirmImportChecked(false);
    setConfirmCorrectionsChecked(false);
  };

  const handleRevertRowEdits = (excelRowNumber: number) => {
    setEditedRows((prev) => {
      const next = { ...prev };
      delete next[excelRowNumber];
      return next;
    });
    setConfirmImportChecked(false);
    setConfirmCorrectionsChecked(false);
  };

  const handleToggleExcludeRow = (excelRowNumber: number) => {
    setExcludedRowNumbers((prev) =>
      prev.includes(excelRowNumber)
        ? prev.filter((n) => n !== excelRowNumber)
        : [...prev, excelRowNumber]
    );
    setConfirmImportChecked(false);
  };

  const getCellEditValue = (row: ValidatedMigrationRow, fieldKey: string): string => {
    const edited = editedRows[row.excelRowNumber];
    if (edited && Object.prototype.hasOwnProperty.call(edited, fieldKey)) {
      return edited[fieldKey];
    }
    const mapping = mappings.find((m) => m.targetFieldKey === fieldKey);
    if (mapping && row.originalRawRow && Object.prototype.hasOwnProperty.call(row.originalRawRow, mapping.uploadedColumn)) {
      return row.originalRawRow[mapping.uploadedColumn] ?? '';
    }
    const normVal = row.normalized[fieldKey];
    if (normVal === undefined || normVal === null) return '';
    return String(normVal);
  };

  // Mandatory mapping completeness check
  const mappingCheck = useMemo(() => {
    const mappedKeys = new Set(
      mappings.map((m) => m.targetFieldKey).filter(Boolean) as string[]
    );
    const missingRequired = activeCategoryCfg.fields.filter((f) => {
      if (!f.required) return false;
      // If branchCode is required, allow omission if user selected a default branch
      if (f.dataType === 'branch_code' && selectedBranchId) return false;
      return !mappedKeys.has(f.key);
    });
    const ambiguousCount = mappings.filter((m) => m.status === 'ambiguous').length;
    return {
      mappedCount: mappedKeys.size,
      missingRequired,
      ambiguousCount,
      canProceed: missingRequired.length === 0,
    };
  }, [mappings, activeCategoryCfg.fields, selectedBranchId]);

  // Live Validation Engine Output (recomputes deterministically whenever edits/exclusions/mappings change)
  const validationOutput = useMemo(() => {
    if (!parsedResult || parsedResult.rows.length === 0) return null;
    return validateMigrationDataset(parsedResult.rows, mappings, {
      sessionId: parsedResult.sessionId,
      sheetName: parsedResult.selectedSheet,
      rowNumbers: parsedResult.rowNumbers,
      businessId: business.id,
      category: selectedCategory,
      migrationMode,
      cutOffDate,
      defaultBranchId: selectedBranchId || undefined,
      duplicatePolicy,
      branches: branchLookupList,
      customers,
      suppliers,
      products,
      invoices,
      purchases,
      expenses,
      openingBalanceEntries,
      manualResolutions,
      editedRows,
      excludedRowNumbers,
    });
  }, [
    parsedResult,
    mappings,
    business.id,
    selectedCategory,
    migrationMode,
    cutOffDate,
    selectedBranchId,
    duplicatePolicy,
    branchLookupList,
    customers,
    suppliers,
    products,
    invoices,
    purchases,
    expenses,
    openingBalanceEntries,
    manualResolutions,
    editedRows,
    excludedRowNumbers,
  ]);

  const previewColumns = useMemo(
    () => getPreviewColumnsForCategory(selectedCategory),
    [selectedCategory]
  );

  const filteredPreviewRows = useMemo(() => {
    if (!validationOutput) return [];
    const q = previewSearch.trim().toLowerCase();
    return validationOutput.rows.filter((r) => {
      if (previewFilter === 'valid' && (r.status !== 'valid' || r.isExcluded || r.duplicate.isDuplicate)) {
        return false;
      }
      if (previewFilter === 'needs_fix' && r.status !== 'error' && !r.hasFinancialMismatch && r.status !== 'warning') {
        return false;
      }
      if (previewFilter === 'duplicate' && !r.duplicate.isDuplicate) return false;
      if (previewFilter === 'edited' && Object.keys(r.editedFields || {}).length === 0) return false;
      if (previewFilter === 'excluded' && !r.isExcluded) return false;
      if (q) {
        const hay = `${r.excelRowNumber} ${Object.values(r.rawRow).join(' ')} ${Object.values(r.normalized).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [validationOutput, previewFilter, previewSearch]);

  const visiblePreviewRows = useMemo(
    () => (showAllPreviewRows ? filteredPreviewRows : filteredPreviewRows.slice(0, 100)),
    [filteredPreviewRows, showAllPreviewRows]
  );

  // Flattened Original Excel vs Detected Verification rows
  const verificationTableRows = useMemo(() => {
    if (!validationOutput) return [];
    const out: Array<{
      excelRowNumber: number;
      sheetName: string;
      recordLabel: string;
      check: ValidatedMigrationRow['verificationChecks'][number];
    }> = [];
    validationOutput.rows.forEach((r) => {
      if (r.isExcluded) return;
      const recordLabel = String(
        r.normalized.customerName ||
          r.normalized.supplierName ||
          r.normalized.productName ||
          r.normalized.invoiceNo ||
          r.normalized.supplierInvoiceNo ||
          r.normalized.accountName ||
          r.normalized.description ||
          `Row ${r.excelRowNumber}`
      );
      r.verificationChecks.forEach((chk) => {
        if (verificationFilter === 'financial' && !chk.isFinancial) return;
        if (
          verificationFilter === 'issues_and_edits' &&
          chk.status !== 'mismatch' &&
          chk.status !== 'user_corrected' &&
          chk.status !== 'warning'
        ) {
          return;
        }
        out.push({
          excelRowNumber: r.excelRowNumber,
          sheetName: r.sheetName,
          recordLabel,
          check: chk,
        });
      });
    });
    return out;
  }, [validationOutput, verificationFilter]);

  const handleDownloadProcessedPreview = async () => {
    if (!validationOutput) return;
    const { blob, fileName } = await generateProcessedPreviewExcelBlob(
      activeCategoryCfg,
      validationOutput.rows
    );
    triggerFileBlobDownload(blob, fileName);
  };

  const filteredValidationRows = useMemo(() => {
    if (!validationOutput) return [];
    const q = validationSearch.trim().toLowerCase();
    return validationOutput.rows.filter((r) => {
      if (validationFilter === 'valid' && r.status !== 'valid') return false;
      if (validationFilter === 'warning' && r.status !== 'warning') return false;
      if (validationFilter === 'error' && r.status !== 'error') return false;
      if (validationFilter === 'duplicate' && !r.duplicate.isDuplicate) return false;
      if (q) {
        const hay = Object.values(r.rawRow).join(' ').toLowerCase();
        const errHay = r.issues.map((i) => i.problem).join(' ').toLowerCase();
        if (!hay.includes(q) && !errHay.includes(q) && !String(r.excelRowNumber).includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [validationOutput, validationFilter, validationSearch]);

  const ROWS_PER_PAGE = 25;
  const totalValPages = Math.max(1, Math.ceil(filteredValidationRows.length / ROWS_PER_PAGE));
  const paginatedValidationRows = useMemo(() => {
    const start = (validationPage - 1) * ROWS_PER_PAGE;
    return filteredValidationRows.slice(start, start + ROWS_PER_PAGE);
  }, [filteredValidationRows, validationPage]);

  // Grouped Invoice Preview for Step 6
  const groupedPreviewItems = useMemo(() => {
    if (!validationOutput || !activeCategoryCfg.supportsGroupingByInvoice) return [];
    const map = new Map<
      string,
      {
        groupKey: string;
        date: string;
        party: string;
        branchCode?: string;
        lineCount: number;
        totalPaise: number;
        hasError: boolean;
      }
    >();
    validationOutput.rows.forEach((r) => {
      if (r.isExcluded) return;
      const gk = r.groupKey || `ROW-${r.excelRowNumber}`;
      const existing = map.get(gk);
      const lineAmt = Number(r.normalized._lineComputedTotal || r.normalized.invoiceTotal || 0);
      if (existing) {
        existing.lineCount += 1;
        existing.totalPaise += toPaise(lineAmt);
        if (r.status === 'error' || r.hasFinancialMismatch) existing.hasError = true;
      } else {
        map.set(gk, {
          groupKey: gk,
          date: String(r.normalized.invoiceDate || r.normalized.purchaseDate || cutOffDate),
          party: String(r.normalized.customerName || r.normalized.supplierName || 'Party'),
          branchCode: r.resolvedBranchCode,
          lineCount: 1,
          totalPaise: toPaise(lineAmt),
          hasError: r.status === 'error' || r.hasFinancialMismatch,
        });
      }
    });
    return Array.from(map.values()).map((g) => ({
      ...g,
      totalAmount: fromPaise(g.totalPaise),
    }));
  }, [validationOutput, activeCategoryCfg.supportsGroupingByInvoice, cutOffDate]);

  // Save Wizard Draft
  const handleSaveDraft = async () => {
    const draft: MigrationDraftRecord = {
      draftId: `draft_${selectedCategory}_${Date.now()}`,
      businessId: business.id,
      category: selectedCategory,
      migrationMode,
      cutOffDate,
      selectedBranchId,
      currentStep: wizardStep,
      fileName: parsedResult?.fileName,
      fileSize: parsedResult?.fileSize,
      headers: parsedResult?.headers,
      rows: parsedResult?.rows?.slice(0, 2000),
      mappings,
      duplicatePolicy,
      savedAt: new Date().toISOString(),
      savedBy: currentStaff?.name || business.ownerName || 'Owner',
    };
    await saveMigrationDraft(draft);
    setDraftSavedToast('Migration draft saved. You can resume anytime from Overview or Settings.');
    setTimeout(() => setDraftSavedToast(null), 3500);
  };

  const handleResumeDraft = (draft: MigrationDraftRecord) => {
    clearSessionEditsAndConfirmations();
    setSelectedCategory(draft.category);
    setMigrationMode(draft.migrationMode);
    setCutOffDate(draft.cutOffDate);
    if (draft.selectedBranchId) setSelectedBranchId(draft.selectedBranchId);
    setDuplicatePolicy(draft.duplicatePolicy || 'skip');
    if (draft.headers && draft.rows) {
      const sessionId = createMigrationSessionId();
      const fileContentHash = computeDeterministicContentHash([
        draft.fileName || 'draft',
        ...draft.headers,
        String(draft.rows.length),
      ]);
      setParsedResult({
        sessionId,
        fileContentHash,
        fileName: draft.fileName || 'resumed_draft.xlsx',
        fileSize: draft.fileSize || 0,
        fileFormat: draft.fileName?.endsWith('.csv') ? 'csv' : 'xlsx',
        sheetNames: ['Draft_Sheet'],
        selectedSheet: 'Draft_Sheet',
        headers: draft.headers,
        rows: draft.rows,
        rowNumbers: draft.rows.map((_, i) => i + 2),
        warnings: [],
      });
      setMappings(draft.mappings || []);
      setActiveIdempotencyKey(`idem_${draft.category}_${fileContentHash.slice(0, 12)}_${sessionId.slice(-6)}`);
    }
    setWizardStep(draft.currentStep || 1);
    switchSection('import');
  };

  // Download Validation Error Excel (.xlsx)
  const handleDownloadValidationErrors = async () => {
    if (!parsedResult || !validationOutput) return;
    const errorExportRows = buildErrorExportRows(validationOutput.rows);
    if (errorExportRows.length === 0) return;
    const { blob, fileName } = await generateErrorExcelReportBlob(
      activeCategoryCfg.name,
      parsedResult.headers,
      errorExportRows
    );
    triggerFileBlobDownload(blob, fileName);
  };

  // Download Job Failed Rows Excel (.xlsx)
  const handleDownloadJobErrors = async (job: MigrationJobRecord) => {
    if (!job.failedRows || job.failedRows.length === 0) return;
    const headers = Object.keys(job.failedRows[0].rawRow || {});
    const { blob, fileName } = await generateErrorExcelReportBlob(
      job.categoryName,
      headers,
      job.failedRows.map((fr) => ({
        excelRowNumber: fr.excelRowNumber,
        rawRow: fr.rawRow,
        errorSummary: fr.errorMessage,
        suggestedFix: fr.suggestedFix || 'Fix invalid values and re-upload.',
      }))
    );
    triggerFileBlobDownload(blob, fileName);
  };

  // Download Job Summary Report (.csv)
  const handleDownloadJobSummaryCsv = (job: MigrationJobRecord) => {
    const lines: string[][] = [
      ['Metric', 'Value'],
      ['Job ID', job.jobId],
      ['Session ID', job.sessionId || '—'],
      ['Business', job.businessName],
      ['Category', job.categoryName],
      ['Migration Mode', job.migrationMode],
      ['Cut-Off Date', job.cutOffDate],
      ['Branch', job.branchCode ? `${job.branchCode} (${job.branchName})` : 'Company Level'],
      ['Source File', job.originalFileName],
      ['Source Sheet', job.selectedSheet || 'Data'],
      ['Total Rows', String(job.totalRows)],
      ['Imported', String(job.importedCount)],
      ['Updated', String(job.updatedCount)],
      ['Skipped', String(job.skippedCount)],
      ['Failed', String(job.failedCount)],
      ['Total Customer Receivables', String(job.financialSummary?.totalReceivables ?? 0)],
      ['Total Supplier Payables', String(job.financialSummary?.totalPayables ?? 0)],
      ['Total Financial Value', String(job.financialSummary?.totalAmount ?? 0)],
      ['Status', job.status],
      ['Imported By', job.importedByName],
      ['Completed At', job.completedAt || job.importedAt],
    ];
    if (job.importedRecords && job.importedRecords.length > 0) {
      lines.push([]);
      lines.push(['Excel Row #', 'Record Name / Ref', 'Phone / SKU / Party', 'Email', 'Total Amount', 'Paid', 'Outstanding / Balance', 'Action', 'User Edited']);
      job.importedRecords.forEach((rec) => {
        lines.push([
          String(rec.excelRowNumber),
          rec.primaryLabel,
          rec.secondaryLabel || '',
          rec.email || '',
          rec.totalAmount !== undefined ? String(rec.totalAmount) : '',
          rec.paidAmount !== undefined ? String(rec.paidAmount) : '',
          rec.balanceAmount !== undefined ? String(rec.balanceAmount) : '',
          rec.action,
          rec.wasUserCorrected ? 'Yes' : 'No',
        ]);
      });
    }
    const csv = lines.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    triggerFileBlobDownload(
      new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }),
      `VYAPARRISE_Migration_Summary_${job.jobId}.csv`
    );
  };

  // Execute Import (Step 7 -> Step 8)
  const handleConfirmExecuteImport = async () => {
    if (!parsedResult || !validationOutput || isExecuting) return;
    if (!confirmImportChecked) return;
    if (validationOutput.editedRowCount > 0 && !confirmCorrectionsChecked) return;
    setIsExecuting(true);
    setExecProgress({ pct: 5, batch: 0, total: 1 });
    try {
      const job = await commitMigrationRows({
        category: selectedCategory,
        migrationMode,
        cutOffDate,
        originalFileName: parsedResult.fileName,
        fileSize: parsedResult.fileSize,
        validatedRows: validationOutput.rows,
        duplicatePolicy,
        selectedBranchId: activeCategoryCfg.branchScoped ? selectedBranchId : undefined,
        idempotencyKey: activeIdempotencyKey,
        sessionId: parsedResult.sessionId,
        fileContentHash: parsedResult.fileContentHash,
        selectedSheet: parsedResult.selectedSheet,
        retryJobId,
        onProgress: (pct, batch, total) => setExecProgress({ pct, batch, total }),
      });
      setCompletedJob(job);
      setWizardStep(8);
    } finally {
      setIsExecuting(false);
    }
  };

  // Retry failed rows safely without duplicating already imported rows
  const handleRetryFailedJob = (job: MigrationJobRecord) => {
    if (!job.failedRows || job.failedRows.length === 0) return;
    clearSessionEditsAndConfirmations();
    const headers = Object.keys(job.failedRows[0].rawRow || {});
    const failedRawRows = job.failedRows.map((fr) => fr.rawRow);
    const failedRowNums = job.failedRows.map((fr) => fr.excelRowNumber);
    const catCfg = getMigrationCategoryConfig(job.category);
    const sessionId = createMigrationSessionId();
    const fileContentHash = computeDeterministicContentHash([
      'retry',
      job.jobId,
      failedRowNums.join(','),
    ]);
    setSelectedCategory(job.category);
    setMigrationMode(job.migrationMode);
    setCutOffDate(job.cutOffDate);
    if (job.branchId) setSelectedBranchId(job.branchId);
    setParsedResult({
      sessionId,
      fileContentHash,
      fileName: `Retry_${job.originalFileName}`,
      fileSize: 0,
      fileFormat: 'xlsx',
      sheetNames: ['Failed_Rows_Retry'],
      selectedSheet: 'Failed_Rows_Retry',
      headers,
      rows: failedRawRows,
      rowNumbers: failedRowNums,
      warnings: [`Loaded ${failedRawRows.length} previously failed row(s) from Job ${job.jobId}. Previously imported rows will not be duplicated.`],
    });
    setMappings(autoMapColumns(catCfg, headers, failedRawRows, getSavedPreset(job.category)));
    setRetryJobId(job.jobId);
    setActiveIdempotencyKey(`retry_${job.jobId}_${sessionId.slice(-6)}`);
    setWizardStep(6);
    switchSection('import');
  };

  const resetWizardForNewImport = (catId?: MigrationCategoryId) => {
    clearSessionEditsAndConfirmations();
    if (catId) setSelectedCategory(catId);
    setUploadedFile(null);
    setParsedResult(null);
    setMappings([]);
    setUploadError(null);
    setCompletedJob(null);
    setRetryJobId(undefined);
    setWizardStep(1);
    switchSection('import');
  };

  // =========================================================================
  // MANUAL OPENING BALANCES HANDLERS & RECONCILIATION
  // =========================================================================
  const obReconciliation = useMemo(
    () => calculateOpeningBalanceReconciliation(openingBalanceEntries),
    [openingBalanceEntries]
  );

  const handleEntryTypeChange = (nextType: ManualOpeningBalanceEntry['entryType']) => {
    setObEntryType(nextType);
    setObAccountName('');
    setObEntityId('');
    setObError(null);
    if (nextType === 'supplier_payable') {
      setObNature('credit');
    } else {
      setObNature('debit');
    }
  };

  const handleSaveManualOpeningBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    setObError(null);
    setObSuccess(null);

    const qtyNum = Number(obQuantity || 0);
    const rateNum = Number(obRate || 0);
    const computedAmt =
      obEntryType === 'opening_stock' && qtyNum > 0 && rateNum > 0
        ? Number((qtyNum * rateNum).toFixed(2))
        : Number(obAmount || 0);

    if (!obAccountName.trim()) {
      setObError('Please select or enter an Account / Party / Product name.');
      return;
    }
    if (!Number.isFinite(computedAmt) || computedAmt <= 0) {
      setObError('Please enter a valid positive opening balance amount.');
      return;
    }
    if (obEntryType === 'opening_stock' && !obBranchId) {
      setObError('Please select a Branch for branch-wise opening stock.');
      return;
    }

    const branchObj = branches.find((b) => b.branchId === obBranchId);
    await addOpeningBalanceEntry({
      entryType: obEntryType,
      accountName: obAccountName.trim(),
      entityId: obEntityId || undefined,
      branchId: obEntryType === 'opening_stock' ? branchObj?.branchId : undefined,
      branchCode: obEntryType === 'opening_stock' ? branchObj?.branchCode : undefined,
      branchName: obEntryType === 'opening_stock' ? branchObj?.branchName : undefined,
      quantity: obEntryType === 'opening_stock' ? qtyNum : undefined,
      rate: obEntryType === 'opening_stock' ? rateNum : undefined,
      amount: computedAmt,
      nature: obNature,
      asOnDate: obAsOnDate,
      referenceNo: obRefNo.trim() || undefined,
      notes: obNotes.trim() || undefined,
    });

    setObAccountName('');
    setObEntityId('');
    setObAmount('');
    setObQuantity('0');
    setObRate('0');
    setObRefNo('');
    setObNotes('');
    setObSuccess('Opening balance entry saved and reflected in business ledgers.');
    setTimeout(() => setObSuccess(null), 3500);
  };

  // Real summary stats (never fabricated)
  const dashboardStats = useMemo(() => {
    const totalJobs = migrationJobs.length;
    const totalRecordsImported = migrationJobs.reduce(
      (s, j) => s + j.importedCount + j.updatedCount,
      0
    );
    const failedJobs = migrationJobs.filter((j) => j.failedCount > 0).length;
    return {
      totalJobs,
      totalRecordsImported,
      failedJobs,
      draftCount: migrationDrafts.length,
    };
  }, [migrationJobs, migrationDrafts.length]);

  return (
    <div className="w-full min-h-full bg-[#F5F6FA] dark:bg-[#0F1419] text-[#1E272E] dark:text-[#F5F6FA] pb-12">
      {/* Top Full-Page Workspace Header */}
      <div className="bg-white dark:bg-[#161E26] border-b border-[#E2E8F0] dark:border-[#2A3642] px-4 sm:px-6 lg:px-8 py-5">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => {
                  if (embeddedInAdditionalWork && onBackToAdditionalWork) {
                    onBackToAdditionalWork();
                  } else {
                    setActiveView('additional_work');
                  }
                }}
                className="inline-flex items-center gap-1 font-semibold hover:text-[#0984E3] transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Additional Work</span>
              </button>
              <span>/</span>
              <span className="font-semibold text-[#0984E3]">
                01. Data Migration &amp; Opening Balances
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#1E272E] dark:text-white">
              Business Data Migration
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Bring your existing business records into VYAPARRISE safely and easily.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeBranch && (
              <div className="px-3 py-2 rounded-xl bg-[#F5F6FA] dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-[#2A3642] text-xs flex items-center gap-2">
                <GitBranch className="w-3.5 h-3.5 text-[#0984E3]" />
                <span className="text-slate-500">Active Branch:</span>
                <span className="font-bold text-[#1E272E] dark:text-white">
                  {activeBranch.branchName} ({activeBranch.branchCode})
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => resetWizardForNewImport()}
              className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>New Import</span>
            </button>
          </div>
        </div>

        {/* Workspace Section Tabs */}
        <div className="max-w-7xl mx-auto mt-5 flex items-center gap-1 overflow-x-auto pb-1">
          {[
            { id: 'dashboard', label: 'Overview', icon: Layers },
            { id: 'import', label: 'Import Wizard (8 Steps)', icon: Upload },
            { id: 'opening_balances', label: 'Opening Balances', icon: Scale },
            { id: 'templates', label: 'Excel Templates (10)', icon: FileSpreadsheet },
            { id: 'history', label: `Import History (${migrationJobs.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchSection(tab.id as WorkspaceSection)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {draftSavedToast && (
          <div className="p-3.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/30 text-[#16A34A] text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{draftSavedToast}</span>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 1: MIGRATION OVERVIEW DASHBOARD                               */}
        {/* ================================================================= */}
        {section === 'dashboard' && (
          <div className="space-y-6">
            {/* Real KPI Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5">
                <p className="text-xs font-bold text-slate-500">Completed Migration Jobs</p>
                <p className="text-2xl font-black tabular-nums text-[#1E272E] dark:text-white mt-1.5">
                  {dashboardStats.totalJobs}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {dashboardStats.totalRecordsImported.toLocaleString('en-IN')} total records migrated
                </p>
              </div>

              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5">
                <p className="text-xs font-bold text-slate-500">Opening Balance Entries</p>
                <p className="text-2xl font-black tabular-nums text-[#1E272E] dark:text-white mt-1.5">
                  {openingBalanceEntries.length}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {obReconciliation.entryCount === 0
                    ? 'No opening balances posted yet'
                    : obReconciliation.isBalanced
                    ? 'Debit & Credit Balanced'
                    : `Diff: ${formatCurrency(obReconciliation.difference)}`}
                </p>
              </div>

              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5">
                <p className="text-xs font-bold text-slate-500">Saved Draft Imports</p>
                <p className="text-2xl font-black tabular-nums text-[#0984E3] mt-1.5">
                  {dashboardStats.draftCount}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Continue without re-uploading
                </p>
              </div>

              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5">
                <p className="text-xs font-bold text-slate-500">Jobs with Failed Rows</p>
                <p className="text-2xl font-black tabular-nums text-[#DC2626] mt-1.5">
                  {dashboardStats.failedJobs}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Download Error Excel &amp; retry safely
                </p>
              </div>
            </div>

            {/* Two Primary Workflows: Import Previous Records vs Enter Opening Balances */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                    Import from Excel / CSV (8-Step Guided Wizard)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Download official multi-sheet .xlsx templates, upload exports from Tally, Busy, Marg, Vyapar, or Excel, map columns, validate GST/branch rules, and safely import in batches.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => resetWizardForNewImport('customers')}
                    className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Start Data Import</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchSection('templates')}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Download className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span>Browse 10 Templates</span>
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-[#00CEC9]/15 text-[#009996] dark:text-[#00CEC9] flex items-center justify-center">
                    <Scale className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                    Manual Opening Balances &amp; Cut-Off Reconciliation
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Set starting Cash, Bank Accounts, Customer Receivables, Supplier Payables, Branch-Wise Opening Stock, and Ledger Accounts with live Debit vs Credit balancing.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => switchSection('opening_balances')}
                    className="px-4 py-2.5 rounded-xl bg-[#1E272E] dark:bg-[#00CEC9] text-white dark:text-[#1E272E] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>Open Opening Balances Setup</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Accounting & Branch Integrity Guarantees */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <p className="font-bold text-[#1E272E] dark:text-white flex items-center gap-1.5">
                  <GitBranch className="w-4 h-4 text-[#0984E3]" />
                  Branch-Strict Stock &amp; Purchases
                </p>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Opening Stock and Previous Purchase Bills require a valid Branch Code and post strictly into that branch&apos;s inventory ledger without altering other modules.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-bold text-[#1E272E] dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
                  Historical Invoice Preservation
                </p>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Original invoice numbers and dates are strictly preserved. Historical bills are tagged as migrated and never trigger automatic WhatsApp/SMS notifications.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-bold text-[#1E272E] dark:text-white flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-[#F59E0B]" />
                  No Silent Overwrites or Double Counting
                </p>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Existing GST invoices cannot be overwritten silently, and Mode A vs Mode B checks warn against importing overlapping unpaid bills and opening balances.
                </p>
              </div>
            </div>

            {/* Continue Draft Imports */}
            {migrationDrafts.length > 0 && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                  Saved Draft Imports ({migrationDrafts.length})
                </h3>
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                  {migrationDrafts.map((draft) => {
                    const cat = getMigrationCategoryConfig(draft.category);
                    return (
                      <div
                        key={draft.draftId}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#1E272E] dark:text-white">
                            {cat.name}{' '}
                            <span className="font-normal text-slate-500">
                              — {draft.fileName || 'No file uploaded yet'} (Step {draft.currentStep} of 8)
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Saved {new Date(draft.savedAt).toLocaleString('en-IN')} by {draft.savedBy}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleResumeDraft(draft)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#0984E3] text-white font-bold cursor-pointer"
                          >
                            Continue Draft
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMigrationDraft(draft.draftId)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] cursor-pointer"
                            title="Delete Draft"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent Imports Table or Honest Empty State */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                  Recent Migration Activity
                </h3>
                {migrationJobs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => switchSection('history')}
                    className="text-xs font-bold text-[#0984E3] hover:underline cursor-pointer"
                  >
                    View All History →
                  </button>
                )}
              </div>

              {migrationJobs.length === 0 ? (
                <div className="py-10 text-center space-y-2 border border-dashed border-[#E2E8F0] dark:border-[#2A3642] rounded-xl">
                  <Database className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-[#1E272E] dark:text-white">
                    No previous imports have been run for {business.name} yet
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Download a formatted Excel template or start the 8-step import wizard to migrate customers, products, opening stock, or previous bills.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">Category</th>
                        <th className="py-2.5 pr-4">File</th>
                        <th className="py-2.5 pr-4">Scope</th>
                        <th className="py-2.5 pr-4 text-right">Imported</th>
                        <th className="py-2.5 pr-4 text-right">Skipped</th>
                        <th className="py-2.5 pr-4 text-right">Failed</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                      {migrationJobs.slice(0, 5).map((job) => (
                        <tr key={job.jobId}>
                          <td className="py-3 pr-4 whitespace-nowrap text-slate-500">
                            {new Date(job.importedAt).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 pr-4 font-bold text-[#1E272E] dark:text-white">
                            {job.categoryName}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                            {job.originalFileName}
                          </td>
                          <td className="py-3 pr-4 font-mono text-[11px]">
                            {job.branchCode ? `${job.branchCode}` : 'Company'}
                          </td>
                          <td className="py-3 pr-4 text-right font-bold tabular-nums text-[#16A34A]">
                            {job.importedCount + job.updatedCount}
                          </td>
                          <td className="py-3 pr-4 text-right tabular-nums text-slate-500">
                            {job.skippedCount}
                          </td>
                          <td className="py-3 pr-4 text-right font-bold tabular-nums text-[#DC2626]">
                            {job.failedCount}
                          </td>
                          <td className="py-3 text-right whitespace-nowrap space-x-2">
                            {job.failedCount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleRetryFailedJob(job)}
                                className="text-[#0984E3] font-bold hover:underline cursor-pointer"
                              >
                                Retry Failed
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setCompletedJob(job);
                                setWizardStep(8);
                                switchSection('import');
                              }}
                              className="text-slate-600 dark:text-slate-300 font-bold hover:text-[#0984E3] cursor-pointer"
                            >
                              Report
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: 8-STEP GUIDED IMPORT WIZARD                                */}
        {/* ================================================================= */}
        {section === 'import' && (
          <div className="space-y-5">
            {/* Interactive 8-Step Progress Bar (State Retained Across Navigation) */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-4 overflow-x-auto">
              <div className="flex items-center justify-between min-w-[740px] gap-2">
                {WIZARD_STEPS.map((st, idx) => {
                  const isCurrent = wizardStep === st.num;
                  const isCompleted = wizardStep > st.num;
                  const canJump =
                    st.num <= wizardStep ||
                    (st.num === 2) ||
                    (st.num === 3) ||
                    (st.num === 4 && Boolean(parsedResult)) ||
                    (st.num === 5 && Boolean(parsedResult) && mappingCheck.canProceed) ||
                    (st.num === 6 && Boolean(validationOutput) && mappingCheck.canProceed) ||
                    (st.num === 7 && Boolean(validationOutput) && mappingCheck.canProceed);
                  return (
                    <React.Fragment key={st.num}>
                      <button
                        type="button"
                        disabled={!canJump || isExecuting}
                        onClick={() => canJump && setWizardStep(st.num)}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition ${
                          isCurrent
                            ? 'bg-[#0984E3] text-white'
                            : isCompleted
                            ? 'bg-[#16A34A]/10 text-[#16A34A] cursor-pointer hover:bg-[#16A34A]/20'
                            : canJump
                            ? 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                            : 'text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                            isCurrent
                              ? 'bg-white text-[#0984E3]'
                              : isCompleted
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {isCompleted ? <Check className="w-3 h-3" /> : st.num}
                        </span>
                        <span className="whitespace-nowrap">{st.label}</span>
                      </button>
                      {idx < WIZARD_STEPS.length - 1 && (
                        <div className="flex-1 h-px bg-[#E2E8F0] dark:bg-[#2A3642] min-w-[12px]" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {!hasImportPermission && (
              <div className="p-4 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] text-xs font-bold flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>
                  Role Restriction: Your active staff role ({currentStaff?.role}) does not have permission to execute imports for {activeCategoryCfg.name}. Switch to Owner, Manager, or Accountant.
                </span>
              </div>
            )}

            {/* STEP 1: SELECT DATA, MODE, CUT-OFF DATE & BRANCH */}
            {wizardStep === 1 && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                      Step 1: Select Migration Mode &amp; Data Category
                    </h2>
                    <p className="text-xs text-slate-500">
                      Choose whether you are bringing starting balances as on a cut-off date or importing full historical invoices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 hover:border-[#0984E3] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span>Save Draft</span>
                  </button>
                </div>

                {/* Mode A vs Mode B Selector */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setMigrationMode('opening_balances_only')}
                    className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                      migrationMode === 'opening_balances_only'
                        ? 'border-[#0984E3] bg-[#0984E3]/5 ring-2 ring-[#0984E3]/15'
                        : 'border-[#E2E8F0] dark:border-[#2A3642] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#0984E3]">
                        Mode A — Opening Balances Only
                      </span>
                      {migrationMode === 'opening_balances_only' && (
                        <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      Recommended for fast cut-over. Import master lists plus net Customer Receivables, Supplier Payables, Cash/Bank Balances, and Branch-Wise Opening Stock as on one Cut-Off Date.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMigrationMode('full_historical_records')}
                    className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                      migrationMode === 'full_historical_records'
                        ? 'border-[#0984E3] bg-[#0984E3]/5 ring-2 ring-[#0984E3]/15'
                        : 'border-[#E2E8F0] dark:border-[#2A3642] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#0984E3]">
                        Mode B — Full Historical Records
                      </span>
                      {migrationMode === 'full_historical_records' && (
                        <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      Import previous GST Sales Invoices, Branch-Wise Purchase Bills, and Expenses preserving original invoice numbers &amp; dates. Marked as Historical Imports with zero automated customer messages.
                    </p>
                  </button>
                </div>

                {/* Cut-Off Date & Target Branch */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642]">
                  <div>
                    <label className="block text-xs font-bold text-[#1E272E] dark:text-white mb-1.5">
                      Accounting Cut-Off / As-On Date *
                    </label>
                    <input
                      type="date"
                      value={cutOffDate}
                      onChange={(e) => setCutOffDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-xs font-semibold"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Used as default As-On date for opening ledgers and stock snapshots.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E272E] dark:text-white mb-1.5">
                      Default Target Branch (Required for Stock &amp; Purchase Bills)
                    </label>
                    <select
                      value={selectedBranchId}
                      onChange={(e) => setSelectedBranchId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-xs font-semibold"
                    >
                      {branches.map((b) => (
                        <option key={b.branchId} value={b.branchId}>
                          {b.branchCode} — {b.branchName} ({b.branchStatus})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Rows with an explicit Branch Code column override this default strictly per branch.
                    </p>
                  </div>
                </div>

                {/* 10 Supported Data Categories */}
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Select Data Category to Import (10 Supported Modules)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {MIGRATION_CATEGORIES.map((cat) => {
                      const isSel = selectedCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            clearSessionEditsAndConfirmations();
                            setSelectedCategory(cat.id);
                            setParsedResult(null);
                            setUploadedFile(null);
                            setMappings([]);
                          }}
                          className={`p-4 rounded-xl border text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                            isSel
                              ? 'border-[#0984E3] bg-[#0984E3]/5 ring-2 ring-[#0984E3]/15'
                              : 'border-[#E2E8F0] dark:border-[#2A3642] hover:border-slate-300'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-black text-[#1E272E] dark:text-white">
                                {cat.name}
                              </span>
                              {cat.branchScoped && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3]">
                                  Branch-Scoped
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                              {cat.description}
                            </p>
                          </div>
                          <div className="text-[10px] font-semibold text-slate-400">
                            {cat.fields.filter((f) => f.required).length} required ·{' '}
                            {cat.fields.length} total columns
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642] flex justify-end">
                  <button
                    type="button"
                    onClick={() => setWizardStep(2)}
                    className="px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition"
                  >
                    <span>Next: Download Template</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: DOWNLOAD TEMPLATE & SCHEMA GUIDE */}
            {wizardStep === 2 && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                      Step 2: Download {activeCategoryCfg.name} Template
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Our Excel workbook includes styled Electric Blue headers, frozen top row, native dropdown lists, valid sample data, and an Instructions sheet.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate(selectedCategory, 'xlsx')}
                      disabled={downloadingId === `${selectedCategory}_xlsx`}
                      className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate(selectedCategory, 'csv')}
                      disabled={downloadingId === `${selectedCategory}_csv`}
                      className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-2 cursor-pointer transition"
                    >
                      <FileText className="w-4 h-4 text-[#0984E3]" />
                      <span>Download CSV (.csv)</span>
                    </button>
                  </div>
                </div>

                {/* Extra Category Rules */}
                <div className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642] space-y-1.5 text-xs">
                  <p className="font-bold text-[#1E272E] dark:text-white flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-[#0984E3]" />
                    Important Rules for {activeCategoryCfg.name}
                  </p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc pl-5">
                    {activeCategoryCfg.extraInstructions.map((rule, i) => (
                      <li key={i}>{rule}</li>
                    ))}
                  </ul>
                </div>

                {/* Column Schema Table */}
                <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                        <th className="py-2.5 px-3">Column Header</th>
                        <th className="py-2.5 px-3">Requirement</th>
                        <th className="py-2.5 px-3">Format</th>
                        <th className="py-2.5 px-3">Sample Value</th>
                        <th className="py-2.5 px-3">Notes &amp; Blank Handling</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                      {activeCategoryCfg.fields.map((f) => (
                        <tr key={f.key}>
                          <td className="py-2.5 px-3 font-bold text-[#1E272E] dark:text-white whitespace-nowrap">
                            {f.label} {f.required && <span className="text-[#DC2626]">*</span>}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                f.required
                                  ? 'bg-[#DC2626]/10 text-[#DC2626]'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                              }`}
                            >
                              {f.required ? 'Mandatory' : 'Optional'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {f.enumValues ? f.enumValues.join(' / ') : f.dataType}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-[#0984E3]">
                            {f.dataType === 'branch_code'
                              ? branches[0]?.branchCode || f.sampleValue
                              : f.sampleValue}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">
                            {f.description} {f.blankNote}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setWizardStep(1)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className="px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <span>Already Have File? Proceed to Upload</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: UPLOAD FILE */}
            {wizardStep === 3 && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                      Step 3: Upload Your {activeCategoryCfg.name} Spreadsheet
                    </h2>
                    <p className="text-xs text-slate-500">
                      Upload a clean .xlsx (Excel Workbook) or .csv file (max 10 MB, up to 10,000 rows). Macros and formulas are never executed.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span>Save Draft</span>
                  </button>
                </div>

                {/* Drag-and-Drop Zone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) processUploadedFile(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-10 rounded-2xl border-2 border-dashed text-center transition cursor-pointer ${
                    isDragOver
                      ? 'border-[#0984E3] bg-[#0984E3]/5'
                      : 'border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.csv,.xls"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) processUploadedFile(file);
                      e.target.value = '';
                    }}
                  />
                  <div className="w-12 h-12 rounded-2xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center mx-auto mb-3">
                    {isParsingFile ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : (
                      <Upload className="w-6 h-6" />
                    )}
                  </div>
                  <p className="text-sm font-black text-[#1E272E] dark:text-white">
                    Drag &amp; drop your Excel (.xlsx) or CSV file here, or click to browse
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Supported: Modern Excel (.xlsx) &amp; UTF-8 CSV (.csv) · Max 10 MB · Legacy binary .xls should be Saved As .xlsx or .csv first
                  </p>
                </div>

                {isParsingFile && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span>Inspecting workbook structure &amp; sanitizing cells...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#0984E3] transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadError && (
                  <div className="p-4 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] text-xs font-bold flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p>Upload Validation Failed</p>
                      <p className="font-normal mt-0.5">{uploadError}</p>
                    </div>
                  </div>
                )}

                {parsedResult && (
                  <div className="p-4 rounded-xl bg-[#16A34A]/5 border border-[#16A34A]/30 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                        <div>
                          <p className="text-xs font-black text-[#1E272E] dark:text-white">
                            {parsedResult.fileName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {(parsedResult.fileSize / 1024).toFixed(1)} KB ·{' '}
                            {parsedResult.rows.length.toLocaleString('en-IN')} data rows ·{' '}
                            {parsedResult.headers.length} columns detected
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clearSessionEditsAndConfirmations();
                          setParsedResult(null);
                          setUploadedFile(null);
                          setMappings([]);
                          setStorageArchiveStatus('idle');
                          setStorageArchivedFile(null);
                          setStorageArchiveError(null);
                        }}
                        className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Remove &amp; Upload Another File
                      </button>
                    </div>
                    {storageArchiveStatus !== 'idle' && (
                      <div className="pt-2 border-t border-[#16A34A]/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        {storageArchiveStatus === 'uploading' && (
                          <span className="text-[#0984E3] font-semibold flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Archiving original file to Firebase Storage ({storageArchiveProgress}%)...
                          </span>
                        )}
                        {storageArchiveStatus === 'saved' && storageArchivedFile && (
                          <>
                            <span className="text-[#16A34A] font-semibold flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Original Excel/CSV archived securely in Cloud Storage
                            </span>
                            <button
                              type="button"
                              onClick={() => triggerAuthorizedFileDownload(storageArchivedFile)}
                              className="inline-flex items-center gap-1 font-bold text-[#0984E3] hover:underline"
                            >
                              <Download className="w-3 h-3" />
                              Download Archived Copy
                            </button>
                          </>
                        )}
                        {storageArchiveStatus === 'error' && (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            Cloud Storage archive notice: {storageArchiveError}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
                      <span className="font-mono">Session: {parsedResult.sessionId}</span>
                      <span>·</span>
                      <span className="font-mono">Sheet: {parsedResult.selectedSheet}</span>
                    </div>

                    {previouslyImportedMatch && (
                      <div className="p-3 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#B45309] dark:text-amber-300 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">Duplicate File Re-Upload Detected</p>
                          <p className="mt-0.5">
                            An identical file ({previouslyImportedMatch.originalFileName}) was already imported on{' '}
                            {new Date(previouslyImportedMatch.importedAt).toLocaleString('en-IN')} (Job{' '}
                            <span className="font-mono">{previouslyImportedMatch.jobId}</span>). Duplicate protection is active so existing records will be flagged and skipped unless you explicitly choose otherwise.
                          </p>
                        </div>
                      </div>
                    )}

                    {parsedResult.sheetNames.length > 1 && (
                      <div className="flex items-center gap-2 pt-2 border-t border-[#16A34A]/20 text-xs">
                        <span className="font-bold text-slate-600 dark:text-slate-300">
                          Active Worksheet:
                        </span>
                        <select
                          value={parsedResult.selectedSheet}
                          onChange={(e) => handleSheetChange(e.target.value)}
                          className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-xs font-semibold"
                        >
                          {parsedResult.sheetNames.map((sn) => (
                            <option key={sn} value={sn}>
                              {sn}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {parsedResult.warnings.length > 0 && (
                      <div className="p-3 rounded-lg bg-[#F59E0B]/10 text-[#B45309] dark:text-amber-300 text-[11px] space-y-1">
                        {parsedResult.warnings.map((w, idx) => (
                          <p key={idx}>• {w}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setWizardStep(2)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={!parsedResult}
                    onClick={() => setWizardStep(4)}
                    className="px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <span>Next: Map Columns</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: COLUMN MAPPING */}
            {wizardStep === 4 && parsedResult && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                      Step 4: Map Uploaded Columns to VYAPARRISE Fields
                    </h2>
                    <p className="text-xs text-slate-500">
                      Unambiguous columns are auto-matched. Confirm any ambiguous or unmapped columns before validating.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSaveMappingPreset}
                      className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 hover:border-[#0984E3] cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>Save Mapping Preset</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetMappings}
                      className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 hover:border-slate-400 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {presetSavedNotice && (
                  <div className="p-3 rounded-xl bg-[#16A34A]/10 text-[#16A34A] text-xs font-bold">
                    {presetSavedNotice}
                  </div>
                )}

                {mappingCheck.missingRequired.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] text-xs font-bold">
                    Missing mandatory fields:{' '}
                    {mappingCheck.missingRequired.map((f) => f.label).join(', ')}. Please map these columns to continue.
                  </div>
                )}

                <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                        <th className="py-2.5 px-3">Uploaded File Column</th>
                        <th className="py-2.5 px-3">Sample Value (Row 2)</th>
                        <th className="py-2.5 px-3">Match Status</th>
                        <th className="py-2.5 px-3">Map to VYAPARRISE Field</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                      {mappings.map((m, idx) => (
                        <tr key={m.uploadedColumn}>
                          <td className="py-2.5 px-3 font-bold text-[#1E272E] dark:text-white">
                            {m.uploadedColumn}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 max-w-[220px] truncate">
                            {m.sampleValue || <span className="italic text-slate-400">(blank)</span>}
                          </td>
                          <td className="py-2.5 px-3">
                            {m.status === 'auto_matched' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#16A34A]/10 text-[#16A34A]">
                                Auto-Matched
                              </span>
                            )}
                            {m.status === 'manual' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3]">
                                Confirmed
                              </span>
                            )}
                            {m.status === 'ambiguous' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#B45309] dark:text-amber-300">
                                Needs Confirmation
                              </span>
                            )}
                            {(m.status === 'unmapped' || m.status === 'ignored') && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                {m.status === 'ignored' ? 'Ignored' : 'Unmapped'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={m.targetFieldKey || '__IGNORE__'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMappings((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          targetFieldKey: val === '__IGNORE__' ? null : val,
                                          status: val === '__IGNORE__' ? 'ignored' : 'manual',
                                        }
                                      : item
                                  )
                                );
                              }}
                              className="w-full max-w-xs h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920] text-xs font-semibold"
                            >
                              <option value="__IGNORE__">— Ignore this column —</option>
                              {activeCategoryCfg.fields.map((f) => (
                                <option key={f.key} value={f.key}>
                                  {f.label}
                                  {f.required ? ' *' : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={!mappingCheck.canProceed}
                    onClick={() => {
                      setValidationPage(1);
                      setWizardStep(5);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <span>Next: Validate Data</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: DATA VALIDATION & DUPLICATE HANDLING */}
            {wizardStep === 5 && validationOutput && parsedResult && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                      Step 5: Data Validation &amp; Duplicate Audit
                    </h2>
                    <p className="text-xs text-slate-500">
                      Review errors, warnings, and duplicate matches before anything is written to your database.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(validationOutput.errorCount > 0 || validationOutput.warningCount > 0) && (
                      <button
                        type="button"
                        onClick={handleDownloadValidationErrors}
                        className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          Download Error Excel ({validationOutput.errorCount + validationOutput.warningCount})
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>Save Draft</span>
                    </button>
                  </div>
                </div>

                {/* Validation Summary KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[11px] font-bold text-slate-500">Total Rows</p>
                    <p className="text-xl font-black tabular-nums mt-0.5">{validationOutput.totalRows}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#16A34A]/5 border border-[#16A34A]/25">
                    <p className="text-[11px] font-bold text-[#16A34A]">Valid Rows</p>
                    <p className="text-xl font-black tabular-nums text-[#16A34A] mt-0.5">
                      {validationOutput.validCount}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/25">
                    <p className="text-[11px] font-bold text-[#B45309] dark:text-amber-300">Warnings</p>
                    <p className="text-xl font-black tabular-nums text-[#B45309] dark:text-amber-300 mt-0.5">
                      {validationOutput.warningCount}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25">
                    <p className="text-[11px] font-bold text-[#DC2626]">Errors (Blocked)</p>
                    <p className="text-xl font-black tabular-nums text-[#DC2626] mt-0.5">
                      {validationOutput.errorCount}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0984E3]/10 border border-[#0984E3]/25">
                    <p className="text-[11px] font-bold text-[#0984E3]">Duplicates Found</p>
                    <p className="text-xl font-black tabular-nums text-[#0984E3] mt-0.5">
                      {validationOutput.duplicateCount}
                    </p>
                  </div>
                </div>

                {/* GSTIN Advisory & Double-Counting Guard */}
                {activeCategoryCfg.fields.some((f) => f.dataType === 'gstin') && (
                  <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642] text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <Info className="w-4 h-4 text-[#0984E3] shrink-0" />
                    <span>
                      GSTIN checks validate the 15-character Indian format structure only; format validity does not verify active GST registration status on the government portal.
                    </span>
                  </div>
                )}

                {validationOutput.doubleCountingWarning && (
                  <div className="p-3.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[#B45309] dark:text-amber-300 text-xs font-bold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{validationOutput.doubleCountingWarning}</span>
                  </div>
                )}

                {/* Duplicate Policy Controls */}
                {validationOutput.duplicateCount > 0 && (
                  <div className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-bold text-[#1E272E] dark:text-white">
                        Duplicate Handling Policy ({validationOutput.duplicateCount} matched)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Matched by SKU/Barcode, GSTIN, Mobile, or Invoice No (never by name alone). Existing GST invoices are always skipped.
                      </p>
                    </div>
                    <select
                      value={duplicatePolicy}
                      onChange={(e) => setDuplicatePolicy(e.target.value as DuplicatePolicy)}
                      className="h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-xs font-bold"
                    >
                      <option value="skip">Skip Duplicates (Recommended)</option>
                      {!activeCategoryCfg.supportsGroupingByInvoice && (
                        <option value="update_safe">Update Safe Non-Financial Fields</option>
                      )}
                      <option value="review_manual">Review Duplicates Individually Below</option>
                    </select>
                  </div>
                )}

                {/* Filter & Search Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `All (${validationOutput.totalRows})` },
                        { id: 'valid', label: `Valid (${validationOutput.validCount})` },
                        { id: 'warning', label: `Warnings (${validationOutput.warningCount})` },
                        { id: 'error', label: `Errors (${validationOutput.errorCount})` },
                        { id: 'duplicate', label: `Duplicates (${validationOutput.duplicateCount})` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setValidationFilter(f.id);
                          setValidationPage(1);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                          validationFilter === f.id
                            ? 'bg-[#0984E3] text-white'
                            : 'bg-[#F5F6FA] dark:bg-[#121920] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={validationSearch}
                      onChange={(e) => {
                        setValidationSearch(e.target.value);
                        setValidationPage(1);
                      }}
                      placeholder="Search rows or errors..."
                      className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920] text-xs"
                    />
                  </div>
                </div>

                {/* Paginated Validation Table */}
                <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                        <th className="py-2.5 px-3">Row #</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Record Preview</th>
                        {activeCategoryCfg.branchScoped && (
                          <th className="py-2.5 px-3">Branch</th>
                        )}
                        <th className="py-2.5 px-3">Issues / Duplicate Match &amp; Suggested Fix</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                      {paginatedValidationRows.map((row) => {
                        const previewSummary = activeCategoryCfg.fields
                          .slice(0, 3)
                          .map((f) => `${f.label}: ${row.normalized[f.key] || '—'}`)
                          .join(' · ');
                        return (
                          <tr key={row.excelRowNumber} className="align-top">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-500">
                              #{row.excelRowNumber}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {row.status === 'valid' && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#16A34A]/10 text-[#16A34A]">
                                  Valid
                                </span>
                              )}
                              {row.status === 'warning' && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#B45309] dark:text-amber-300">
                                  Warning
                                </span>
                              )}
                              {row.status === 'error' && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DC2626]/10 text-[#DC2626]">
                                  Error
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 max-w-xs text-slate-700 dark:text-slate-200">
                              <p className="truncate font-medium">{previewSummary}</p>
                            </td>
                            {activeCategoryCfg.branchScoped && (
                              <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                                {row.resolvedBranchCode ? (
                                  <span className="font-bold text-[#0984E3]">
                                    {row.resolvedBranchCode}
                                  </span>
                                ) : (
                                  <span className="text-[#DC2626] font-bold">Invalid</span>
                                )}
                              </td>
                            )}
                            <td className="py-2.5 px-3 space-y-1.5">
                              {row.issues.length === 0 && !row.duplicate.isDuplicate && (
                                <span className="text-[11px] text-[#16A34A]">
                                  Ready to import
                                </span>
                              )}
                              {row.duplicate.isDuplicate && (
                                <div className="p-2 rounded-lg bg-[#0984E3]/10 text-[11px] flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-[#0984E3]">
                                    Duplicate of {row.duplicate.existingLabel} via {row.duplicate.matchedBy}
                                  </span>
                                  {duplicatePolicy === 'review_manual' && row.duplicate.allowSafeUpdate && (
                                    <select
                                      value={row.duplicate.manualResolution || 'skip'}
                                      onChange={(e) =>
                                        setManualResolutions((prev) => ({
                                          ...prev,
                                          [row.excelRowNumber]: e.target.value as any,
                                        }))
                                      }
                                      className="h-7 px-2 rounded border border-[#0984E3]/40 bg-white dark:bg-[#161E26] text-[11px] font-bold"
                                    >
                                      <option value="skip">Skip</option>
                                      <option value="update">Update Safe Fields</option>
                                    </select>
                                  )}
                                </div>
                              )}
                              {row.issues.map((iss, i) => (
                                <div
                                  key={i}
                                  className={`text-[11px] ${
                                    iss.severity === 'error'
                                      ? 'text-[#DC2626]'
                                      : 'text-[#B45309] dark:text-amber-300'
                                  }`}
                                >
                                  <strong>{iss.fieldLabel}:</strong> {iss.problem}{' '}
                                  <span className="text-slate-500">Fix: {iss.suggestedCorrection}</span>
                                </div>
                              ))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalValPages > 1 && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Page {validationPage} of {totalValPages} ({filteredValidationRows.length} rows)
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={validationPage <= 1}
                        onClick={() => setValidationPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] disabled:opacity-40 cursor-pointer"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={validationPage >= totalValPages}
                        onClick={() => setValidationPage((p) => Math.min(totalValPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setWizardStep(4)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Mapping</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWizardStep(6)}
                    className="px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <span>
                      {validationOutput.estimatedImpact.recordsToImport > 0
                        ? `Review & Edit ${validationOutput.rows.length} Record(s) in Preview`
                        : `Fix ${validationOutput.errorCount} Row(s) Directly in Preview`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 6: COMPLETE EDITABLE FINAL REVIEW & ORIGINAL VS DETECTED VERIFICATION */}
            {wizardStep === 6 && validationOutput && parsedResult && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black text-[#1E272E] dark:text-white flex items-center gap-2">
                      <FileCheck2 className="w-5 h-5 text-[#0984E3]" />
                      <span>Step 6: Final Review, Inline Edit &amp; Accuracy Verification</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Review every record from <strong className="text-slate-700 dark:text-slate-200">{parsedResult.fileName}</strong> (Sheet: <span className="font-mono">{parsedResult.selectedSheet}</span>). Click <strong>Edit</strong> on any row to rewrite or fix mistakes before importing.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadProcessedPreview}
                      className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>Download Preview (.xlsx)</span>
                    </button>
                    {validationOutput.editedRowCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditedRows({});
                          setEditingRowNumber(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-[#F59E0B]/40 text-[#B45309] dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Revert All Edits ({validationOutput.editedRowCount})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Duplicate Re-Upload / Financial Mismatch Alerts */}
                {previouslyImportedMatch && (
                  <div className="p-3.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[#B45309] dark:text-amber-300 text-xs flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Re-Uploaded File Notice</p>
                      <p className="mt-0.5">
                        This exact file was imported earlier on {new Date(previouslyImportedMatch.importedAt).toLocaleString('en-IN')}. Existing records are marked as Duplicate and will be skipped automatically unless you change their action below.
                      </p>
                    </div>
                  </div>
                )}

                {validationOutput.mismatchCount > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] text-xs flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Financial Mismatch Blocked ({validationOutput.mismatchCount} row{validationOutput.mismatchCount > 1 ? 's' : ''})
                      </p>
                      <p className="mt-0.5">
                        One or more monetary cells in your Excel file did not match a clean numeric amount. Open the <strong>Original Excel vs Detected Verification</strong> tab or click <strong>Edit</strong> on the flagged row to rewrite the exact value before importing.
                      </p>
                    </div>
                  </div>
                )}

                {/* Category-Specific Exact Financial & Count KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[11px] font-bold text-slate-500">
                      {selectedCategory === 'customers'
                        ? 'Total Customers'
                        : selectedCategory === 'suppliers'
                          ? 'Total Suppliers'
                          : 'Total Records'}
                    </p>
                    <p className="text-2xl font-black tabular-nums mt-1">{validationOutput.totalRows}</p>
                    <p className="text-[10px] text-slate-500">
                      {validationOutput.editedRowCount > 0
                        ? `${validationOutput.editedRowCount} edited by you`
                        : 'Directly from Excel'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#16A34A]/5 border border-[#16A34A]/25">
                    <p className="text-[11px] font-bold text-[#16A34A]">Ready to Import</p>
                    <p className="text-2xl font-black tabular-nums text-[#16A34A] mt-1">
                      {validationOutput.estimatedImpact.recordsToImport}
                    </p>
                    {validationOutput.groupedPreviewCount ? (
                      <p className="text-[10px] text-slate-500">
                        Grouped into {validationOutput.groupedPreviewCount} bill(s)
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-500">Approved &amp; validated</p>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#DC2626]/5 border border-[#DC2626]/25">
                    <p className="text-[11px] font-bold text-[#DC2626]">Needs Correction</p>
                    <p className="text-2xl font-black tabular-nums text-[#DC2626] mt-1">
                      {validationOutput.errorCount}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {validationOutput.warningCount} warning(s) · {validationOutput.excludedCount} removed
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#F59E0B]/5 border border-[#F59E0B]/25">
                    <p className="text-[11px] font-bold text-[#B45309] dark:text-amber-300">Duplicates</p>
                    <p className="text-2xl font-black tabular-nums text-[#B45309] dark:text-amber-300 mt-1">
                      {validationOutput.duplicateCount}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Policy: {duplicatePolicy === 'skip' ? 'Skip' : duplicatePolicy === 'update_safe' ? 'Update Safe' : 'Manual'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0984E3]/5 border border-[#0984E3]/25">
                    <p className="text-[11px] font-bold text-[#0984E3]">
                      {selectedCategory === 'customers' || selectedCategory === 'customer_outstanding'
                        ? 'Total Customer Receivable'
                        : selectedCategory === 'suppliers' || selectedCategory === 'supplier_outstanding'
                          ? 'Total Supplier Payable'
                          : 'Total Value Impact'}
                    </p>
                    <p className="text-xl font-black tabular-nums text-[#0984E3] mt-1">
                      {selectedCategory === 'customers' || selectedCategory === 'customer_outstanding'
                        ? formatCurrency(validationOutput.estimatedImpact.totalReceivablesImpact)
                        : selectedCategory === 'suppliers' || selectedCategory === 'supplier_outstanding'
                          ? formatCurrency(validationOutput.estimatedImpact.totalPayablesImpact)
                          : formatCurrency(validationOutput.estimatedImpact.totalAmountImpact)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {validationOutput.estimatedImpact.totalQuantityDelta > 0
                        ? `+${validationOutput.estimatedImpact.totalQuantityDelta} total stock units`
                        : 'Exact approved total'}
                    </p>
                  </div>
                </div>

                {/* Preview View Tabs: All Editable Records vs Original Excel vs Detected Verification */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1 border-b border-[#E2E8F0] dark:border-[#2A3642] pb-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('records')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                        previewTab === 'records'
                          ? 'bg-[#0984E3] text-white shadow-sm'
                          : 'bg-[#F5F6FA] dark:bg-[#121920] text-slate-600 dark:text-slate-300 hover:text-[#0984E3]'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>All Records — Review &amp; Edit ({validationOutput.rows.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('verification')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                        previewTab === 'verification'
                          ? 'bg-[#0984E3] text-white shadow-sm'
                          : 'bg-[#F5F6FA] dark:bg-[#121920] text-slate-600 dark:text-slate-300 hover:text-[#0984E3]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Original Excel vs Detected Verification</span>
                      {validationOutput.mismatchCount > 0 && (
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-[#DC2626] text-white text-[10px]">
                          {validationOutput.mismatchCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {previewTab === 'records' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={previewSearch}
                          onChange={(e) => setPreviewSearch(e.target.value)}
                          placeholder="Search name, phone, row..."
                          className="h-8 pl-8 pr-3 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-[#F5F6FA] dark:bg-[#121920] text-xs w-48"
                        />
                      </div>
                      <select
                        value={previewFilter}
                        onChange={(e) => setPreviewFilter(e.target.value as any)}
                        className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-xs font-semibold"
                      >
                        <option value="all">All Rows ({validationOutput.rows.length})</option>
                        <option value="valid">Valid Ready</option>
                        <option value="needs_fix">Needs Fix / Warnings</option>
                        <option value="duplicate">Duplicates ({validationOutput.duplicateCount})</option>
                        <option value="edited">Edited by You ({validationOutput.editedRowCount})</option>
                        <option value="excluded">Removed ({validationOutput.excludedCount})</option>
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <select
                        value={verificationFilter}
                        onChange={(e) => setVerificationFilter(e.target.value as any)}
                        className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-xs font-semibold"
                      >
                        <option value="financial">Financial Fields Only</option>
                        <option value="issues_and_edits">Mismatches, Warnings &amp; User Edits</option>
                        <option value="all">All Mapped Fields</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* TAB 1: FULL INTERACTIVE INLINE-EDITABLE RECORDS TABLE */}
                {previewTab === 'records' && (
                  <div className="space-y-3">
                    <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                            <th className="py-2.5 px-3 whitespace-nowrap">Excel Row</th>
                            {previewColumns.map((col) => (
                              <th
                                key={col.key}
                                className={`py-2.5 px-3 whitespace-nowrap ${col.align === 'right' ? 'text-right' : ''}`}
                              >
                                {col.label}
                              </th>
                            ))}
                            <th className="py-2.5 px-3 whitespace-nowrap">Status &amp; Verification</th>
                            <th className="py-2.5 px-3 text-right whitespace-nowrap">Edit / Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                          {visiblePreviewRows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={previewColumns.length + 3}
                                className="py-8 text-center text-slate-400 text-xs"
                              >
                                No records match this filter.
                              </td>
                            </tr>
                          ) : (
                            visiblePreviewRows.map((row) => {
                              const isEditing = editingRowNumber === row.excelRowNumber;
                              const isExpanded = expandedEditRowNumber === row.excelRowNumber;
                              const editedCount = Object.keys(row.editedFields || {}).length;
                              const rowBg = row.isExcluded
                                ? 'bg-slate-100/70 dark:bg-slate-900/50 opacity-60'
                                : row.status === 'error' || row.hasFinancialMismatch
                                  ? 'bg-[#DC2626]/[0.03]'
                                  : editedCount > 0
                                    ? 'bg-[#0984E3]/[0.03]'
                                    : '';

                              return (
                                <React.Fragment key={row.excelRowNumber}>
                                  <tr className={`align-top transition ${rowBg}`}>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                                        #{row.excelRowNumber}
                                      </span>
                                      {editedCount > 0 && (
                                        <span className="block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3] w-fit">
                                          Edited
                                        </span>
                                      )}
                                    </td>

                                    {previewColumns.map((col) => {
                                      const fieldSchema = activeCategoryCfg.fields.find((f) => f.key === col.key);
                                      const isFieldEdited = Object.prototype.hasOwnProperty.call(
                                        row.editedFields || {},
                                        col.key
                                      );
                                      const checkObj = row.verificationChecks.find((c) => c.fieldKey === col.key);
                                      const val = row.normalized[col.key];
                                      const formattedVal =
                                        col.isMoney && val !== undefined && val !== ''
                                          ? formatCurrency(Number(val || 0))
                                          : val !== undefined && val !== null && String(val).trim() !== ''
                                            ? String(val)
                                            : '';

                                      return (
                                        <td
                                          key={col.key}
                                          className={`py-2.5 px-3 ${col.align === 'right' ? 'text-right' : ''}`}
                                        >
                                          {isEditing && !row.isExcluded ? (
                                            fieldSchema?.enumValues ? (
                                              <select
                                                value={getCellEditValue(row, col.key)}
                                                onChange={(e) =>
                                                  handleInlineFieldEdit(row.excelRowNumber, col.key, e.target.value)
                                                }
                                                className="w-full min-w-[100px] h-8 px-2 rounded-lg border border-[#0984E3] bg-white dark:bg-[#121920] text-xs font-semibold"
                                              >
                                                <option value="">(blank)</option>
                                                {fieldSchema.enumValues.map((ev) => (
                                                  <option key={ev} value={ev}>
                                                    {ev}
                                                  </option>
                                                ))}
                                              </select>
                                            ) : (
                                              <input
                                                type={fieldSchema?.dataType === 'date' ? 'date' : 'text'}
                                                value={getCellEditValue(row, col.key)}
                                                placeholder={col.inputPlaceholder}
                                                onChange={(e) =>
                                                  handleInlineFieldEdit(row.excelRowNumber, col.key, e.target.value)
                                                }
                                                className={`w-full min-w-[105px] h-8 px-2 rounded-lg border border-[#0984E3] bg-white dark:bg-[#121920] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0984E3]/25 ${
                                                  col.align === 'right' ? 'text-right font-mono' : ''
                                                }`}
                                              />
                                            )
                                          ) : (
                                            <div
                                              onClick={() => {
                                                if (!row.isExcluded) setEditingRowNumber(row.excelRowNumber);
                                              }}
                                              title="Click to edit or rewrite this value"
                                              className={`group cursor-pointer rounded px-1 -mx-1 hover:bg-[#0984E3]/10 transition ${
                                                row.isExcluded ? 'line-through' : ''
                                              }`}
                                            >
                                              <span
                                                className={`font-semibold ${
                                                  col.isMoney || col.isNumber
                                                    ? 'font-mono tabular-nums font-bold text-[#1E272E] dark:text-white'
                                                    : 'text-[#1E272E] dark:text-slate-100'
                                                }`}
                                              >
                                                {formattedVal || (
                                                  <span className="italic font-normal text-slate-400">(blank)</span>
                                                )}
                                              </span>
                                              {isFieldEdited && checkObj && (
                                                <span className="block text-[10px] text-[#0984E3] font-medium">
                                                  Excel: {checkObj.originalExcelValue || '(blank)'}
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </td>
                                      );
                                    })}

                                    {/* Status, Duplicate Action & Inline Issues */}
                                    <td className="py-2.5 px-3 min-w-[200px]">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {row.isExcluded ? (
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200">
                                            Removed
                                          </span>
                                        ) : row.hasFinancialMismatch ? (
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DC2626]/15 text-[#DC2626]">
                                            Mismatch — Blocked
                                          </span>
                                        ) : row.status === 'error' ? (
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DC2626]/15 text-[#DC2626]">
                                            Needs Fix
                                          </span>
                                        ) : row.duplicate.isDuplicate ? (
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#B45309] dark:text-amber-300">
                                            Duplicate
                                          </span>
                                        ) : row.status === 'warning' ? (
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#B45309] dark:text-amber-300">
                                            Warning
                                          </span>
                                        ) : (
                                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#16A34A]/15 text-[#16A34A]">
                                            Verified
                                          </span>
                                        )}

                                        {row.duplicate.isDuplicate && !row.isExcluded && (
                                          <select
                                            value={
                                              row.duplicate.manualResolution ||
                                              (duplicatePolicy === 'update_safe' && row.duplicate.allowSafeUpdate
                                                ? 'update'
                                                : 'skip')
                                            }
                                            onChange={(e) =>
                                              setManualResolutions((prev) => ({
                                                ...prev,
                                                [row.excelRowNumber]: e.target.value as 'skip' | 'update' | 'import_anyway',
                                              }))
                                            }
                                            className="h-6 px-1.5 rounded border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-[10px] font-bold"
                                          >
                                            <option value="skip">Skip Duplicate</option>
                                            {row.duplicate.allowSafeUpdate && (
                                              <option value="update">Update Existing</option>
                                            )}
                                            <option value="import_anyway">Import Anyway</option>
                                          </select>
                                        )}
                                      </div>

                                      {!row.isExcluded && row.issues.length > 0 && (
                                        <div className="mt-1 space-y-0.5">
                                          {row.issues.slice(0, 2).map((iss, idx) => (
                                            <p
                                              key={idx}
                                              className={`text-[10px] leading-snug ${
                                                iss.severity === 'error'
                                                  ? 'text-[#DC2626]'
                                                  : 'text-[#B45309] dark:text-amber-300'
                                              }`}
                                            >
                                              <strong>{iss.fieldLabel}:</strong> {iss.problem}
                                            </p>
                                          ))}
                                        </div>
                                      )}
                                    </td>

                                    {/* Row Action Buttons */}
                                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-1">
                                        {!row.isExcluded && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditingRowNumber(isEditing ? null : row.excelRowNumber)
                                            }
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                                              isEditing
                                                ? 'bg-[#16A34A] text-white'
                                                : 'border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-[#0984E3]'
                                            }`}
                                          >
                                            {isEditing ? (
                                              <>
                                                <Check className="w-3 h-3" />
                                                <span>Done</span>
                                              </>
                                            ) : (
                                              <>
                                                <Edit3 className="w-3 h-3" />
                                                <span>Edit</span>
                                              </>
                                            )}
                                          </button>
                                        )}

                                        {!row.isExcluded && (
                                          <button
                                            type="button"
                                            title="Edit all template fields for this row"
                                            onClick={() =>
                                              setExpandedEditRowNumber(isExpanded ? null : row.excelRowNumber)
                                            }
                                            className="p-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-slate-500 cursor-pointer"
                                          >
                                            {isExpanded ? (
                                              <ChevronUp className="w-3.5 h-3.5" />
                                            ) : (
                                              <ChevronDown className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                        )}

                                        {editedCount > 0 && !row.isExcluded && (
                                          <button
                                            type="button"
                                            title="Revert to original Excel values"
                                            onClick={() => handleRevertRowEdits(row.excelRowNumber)}
                                            className="p-1.5 rounded-lg border border-[#F59E0B]/40 text-[#B45309] dark:text-amber-300 cursor-pointer"
                                          >
                                            <Undo2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          title={row.isExcluded ? 'Restore row for import' : 'Remove row from import'}
                                          onClick={() => handleToggleExcludeRow(row.excelRowNumber)}
                                          className={`p-1.5 rounded-lg border cursor-pointer ${
                                            row.isExcluded
                                              ? 'border-[#16A34A]/40 text-[#16A34A]'
                                              : 'border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#DC2626] text-slate-400 hover:text-[#DC2626]'
                                          }`}
                                        >
                                          {row.isExcluded ? (
                                            <RotateCcw className="w-3.5 h-3.5" />
                                          ) : (
                                            <Trash2 className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                      </div>
                                    </td>
                                  </tr>

                                  {/* Expanded Full-Field Editor Drawer (All Template Fields) */}
                                  {isExpanded && !row.isExcluded && (
                                    <tr className="bg-[#F5F6FA] dark:bg-[#121920]">
                                      <td colSpan={previewColumns.length + 3} className="p-4">
                                        <div className="flex items-center justify-between mb-3">
                                          <p className="text-xs font-black text-[#1E272E] dark:text-white">
                                            Edit All Fields — Excel Row #{row.excelRowNumber} (Sheet: {row.sheetName})
                                          </p>
                                          <button
                                            type="button"
                                            onClick={() => setExpandedEditRowNumber(null)}
                                            className="text-xs font-bold text-[#0984E3] hover:underline cursor-pointer"
                                          >
                                            Close Editor
                                          </button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                          {activeCategoryCfg.fields.map((field) => {
                                            const origCheck = row.verificationChecks.find(
                                              (c) => c.fieldKey === field.key
                                            );
                                            const isMod = Object.prototype.hasOwnProperty.call(
                                              row.editedFields || {},
                                              field.key
                                            );
                                            return (
                                              <div key={field.key} className="space-y-1">
                                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                                  {field.label}
                                                  {field.required && <span className="text-[#DC2626]"> *</span>}
                                                  {isMod && (
                                                    <span className="ml-1.5 text-[10px] text-[#0984E3]">(Edited)</span>
                                                  )}
                                                </label>
                                                {field.enumValues ? (
                                                  <select
                                                    value={getCellEditValue(row, field.key)}
                                                    onChange={(e) =>
                                                      handleInlineFieldEdit(
                                                        row.excelRowNumber,
                                                        field.key,
                                                        e.target.value
                                                      )
                                                    }
                                                    className="w-full h-8 px-2 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#161E26] text-xs font-semibold"
                                                  >
                                                    <option value="">(blank)</option>
                                                    {field.enumValues.map((ev) => (
                                                      <option key={ev} value={ev}>
                                                        {ev}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  <input
                                                    type={field.dataType === 'date' ? 'date' : 'text'}
                                                    value={getCellEditValue(row, field.key)}
                                                    onChange={(e) =>
                                                      handleInlineFieldEdit(
                                                        row.excelRowNumber,
                                                        field.key,
                                                        e.target.value
                                                      )
                                                    }
                                                    placeholder={field.description}
                                                    className="w-full h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#2A3642] focus:border-[#0984E3] bg-white dark:bg-[#161E26] text-xs font-semibold"
                                                  />
                                                )}
                                                {origCheck && (
                                                  <p className="text-[10px] text-slate-400 truncate">
                                                    Original Excel: {origCheck.originalExcelValue || '(blank)'}
                                                  </p>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })
                          )}
                        </tbody>
                        {/* Exact Grand Total Footer Row */}
                        <tfoot>
                          <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-t-2 border-[#E2E8F0] dark:border-[#2A3642] font-black text-xs">
                            <td colSpan={Math.max(1, previewColumns.length)} className="py-3 px-3 text-[#1E272E] dark:text-white">
                              {selectedCategory === 'customers' || selectedCategory === 'customer_outstanding'
                                ? `Approved Total Customer Outstanding Receivable (${validationOutput.estimatedImpact.recordsToImport} record(s))`
                                : selectedCategory === 'suppliers' || selectedCategory === 'supplier_outstanding'
                                  ? `Approved Total Supplier Outstanding Payable (${validationOutput.estimatedImpact.recordsToImport} record(s))`
                                  : `Approved Total Financial Impact (${validationOutput.estimatedImpact.recordsToImport} record(s))`}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-sm text-[#0984E3]">
                              {selectedCategory === 'customers' || selectedCategory === 'customer_outstanding'
                                ? formatCurrency(validationOutput.estimatedImpact.totalReceivablesImpact)
                                : selectedCategory === 'suppliers' || selectedCategory === 'supplier_outstanding'
                                  ? formatCurrency(validationOutput.estimatedImpact.totalPayablesImpact)
                                  : formatCurrency(validationOutput.estimatedImpact.totalAmountImpact)}
                            </td>
                            <td colSpan={2} className="py-3 px-3 text-right text-[11px] font-semibold text-slate-500">
                              Exact integer-paise calculation
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {filteredPreviewRows.length > 100 && (
                      <div className="flex items-center justify-between text-xs px-1">
                        <span className="text-slate-500">
                          Showing {visiblePreviewRows.length} of {filteredPreviewRows.length} matching records
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAllPreviewRows((v) => !v)}
                          className="font-bold text-[#0984E3] hover:underline cursor-pointer"
                        >
                          {showAllPreviewRows
                            ? 'Show First 100 Rows'
                            : `Show All ${filteredPreviewRows.length} Records`}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: ORIGINAL EXCEL VS DETECTED VALUE VERIFICATION TABLE */}
                {previewTab === 'verification' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-[#0984E3]/5 border border-[#0984E3]/20 text-xs text-slate-600 dark:text-slate-300">
                      Side-by-side audit comparing every cell read directly from your uploaded Excel file against the detected/final value that will be saved to VYAPARRISE. Any financial mismatch is highlighted and blocked automatically.
                    </div>
                    <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl max-h-[460px] overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                            <th className="py-2.5 px-3">Row #</th>
                            <th className="py-2.5 px-3">Record</th>
                            <th className="py-2.5 px-3">Field</th>
                            <th className="py-2.5 px-3">Original Excel Value</th>
                            <th className="py-2.5 px-3">Detected / Final Value</th>
                            <th className="py-2.5 px-3">Verification</th>
                            <th className="py-2.5 px-3 text-right">Fix</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                          {verificationTableRows.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-slate-400">
                                No verification checks match this filter.
                              </td>
                            </tr>
                          ) : (
                            verificationTableRows.slice(0, 300).map((item, idx) => (
                              <tr
                                key={`${item.excelRowNumber}_${item.check.fieldKey}_${idx}`}
                                className={
                                  item.check.status === 'mismatch'
                                    ? 'bg-[#DC2626]/5'
                                    : item.check.status === 'user_corrected'
                                      ? 'bg-[#0984E3]/5'
                                      : ''
                                }
                              >
                                <td className="py-2 px-3 font-mono font-bold">#{item.excelRowNumber}</td>
                                <td className="py-2 px-3 font-semibold max-w-[160px] truncate">
                                  {item.recordLabel}
                                </td>
                                <td className="py-2 px-3 font-bold text-slate-600 dark:text-slate-300">
                                  {item.check.fieldLabel}
                                </td>
                                <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">
                                  {item.check.originalExcelValue || (
                                    <span className="italic text-slate-400">(blank)</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 font-mono font-bold text-[#1E272E] dark:text-white">
                                  {item.check.detectedValue || (
                                    <span className="italic font-normal text-slate-400">(blank)</span>
                                  )}
                                </td>
                                <td className="py-2 px-3">
                                  {item.check.status === 'match' && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#16A34A]/15 text-[#16A34A]">
                                      Exact Match
                                    </span>
                                  )}
                                  {item.check.status === 'user_corrected' && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0984E3]/15 text-[#0984E3]">
                                      User Corrected
                                    </span>
                                  )}
                                  {item.check.status === 'mismatch' && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DC2626]/15 text-[#DC2626]">
                                      Mismatch — Blocked
                                    </span>
                                  )}
                                  {item.check.status === 'warning' && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#B45309] dark:text-amber-300">
                                      Warning
                                    </span>
                                  )}
                                  {item.check.status === 'missing' && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                      Blank
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPreviewTab('records');
                                      setPreviewFilter('all');
                                      setEditingRowNumber(item.excelRowNumber);
                                      setShowAllPreviewRows(true);
                                    }}
                                    className="text-[11px] font-bold text-[#0984E3] hover:underline cursor-pointer"
                                  >
                                    Edit Row
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Branch Allocation Breakdown */}
                {validationOutput.estimatedImpact.branchAllocations.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                      Strict Branch-Wise Stock &amp; Purchase Allocation
                    </h3>
                    <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                            <th className="py-2.5 px-3">Branch Code</th>
                            <th className="py-2.5 px-3">Branch Name</th>
                            <th className="py-2.5 px-3 text-right">Rows</th>
                            <th className="py-2.5 px-3 text-right">Quantity</th>
                            <th className="py-2.5 px-3 text-right">Value Impact</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                          {validationOutput.estimatedImpact.branchAllocations.map((ba) => (
                            <tr key={ba.branchId}>
                              <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">
                                {ba.branchCode}
                              </td>
                              <td className="py-2.5 px-3 font-bold">{ba.branchName}</td>
                              <td className="py-2.5 px-3 text-right tabular-nums">
                                {ba.recordCount}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums font-bold">
                                +{ba.quantity}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums font-bold">
                                {formatCurrency(ba.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Grouped Multi-Row Bill Preview */}
                {groupedPreviewItems.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                      Grouped Invoice Preview ({groupedPreviewItems.length} Bills)
                    </h3>
                    <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl max-h-64 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                            <th className="py-2 px-3">Original Bill #</th>
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3">Party</th>
                            {activeCategoryCfg.branchScoped && <th className="py-2 px-3">Branch</th>}
                            <th className="py-2 px-3 text-right">Line Items</th>
                            <th className="py-2 px-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                          {groupedPreviewItems.map((g) => (
                            <tr key={g.groupKey}>
                              <td className="py-2 px-3 font-mono font-bold">{g.groupKey}</td>
                              <td className="py-2 px-3 text-slate-500">{g.date}</td>
                              <td className="py-2 px-3 font-semibold">{g.party}</td>
                              {activeCategoryCfg.branchScoped && (
                                <td className="py-2 px-3 font-mono text-[#0984E3]">
                                  {g.branchCode || '—'}
                                </td>
                              )}
                              <td className="py-2 px-3 text-right tabular-nums">{g.lineCount}</td>
                              <td className="py-2 px-3 text-right tabular-nums font-bold">
                                {formatCurrency(g.totalAmount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setWizardStep(5)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Validation</span>
                  </button>
                  <button
                    type="button"
                    disabled={validationOutput.estimatedImpact.recordsToImport === 0}
                    onClick={() => {
                      setEditingRowNumber(null);
                      setConfirmImportChecked(false);
                      setConfirmCorrectionsChecked(false);
                      setWizardStep(7);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <span>
                      Proceed to Final Confirmation ({validationOutput.estimatedImpact.recordsToImport} Record(s))
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 7: EXPLICIT FINAL CONFIRMATION & BATCH PROGRESS */}
            {wizardStep === 7 && validationOutput && parsedResult && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-5">
                <div>
                  <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                    Step 7: Explicit Final Confirmation &amp; Safe Batch Import
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify the final record count and exact financial total below before writing to your live VYAPARRISE database.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642] text-xs">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Target Business:</span>
                      <span className="font-bold">{business.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Data Category:</span>
                      <span className="font-bold text-[#0984E3]">{activeCategoryCfg.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Migration Mode:</span>
                      <span className="font-bold">
                        {migrationMode === 'opening_balances_only'
                          ? 'Mode A — Opening Balances Only'
                          : 'Mode B — Full Historical Records'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Cut-Off Date:</span>
                      <span className="font-mono font-bold">{cutOffDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Migration Session ID:</span>
                      <span className="font-mono text-[11px]">{parsedResult.sessionId}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Source File &amp; Sheet:</span>
                      <span className="font-bold truncate max-w-[220px]">
                        {parsedResult.fileName} ({parsedResult.selectedSheet})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Approved Records to Import:</span>
                      <span className="font-bold text-[#16A34A]">
                        {validationOutput.estimatedImpact.recordsToImport} record(s)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Skipped / Removed / Blocked:</span>
                      <span className="font-bold text-slate-600 dark:text-slate-300">
                        {validationOutput.estimatedImpact.recordsToSkip} row(s)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Manually Rewritten Rows:</span>
                      <span className="font-bold text-[#0984E3]">
                        {validationOutput.editedRowCount} row(s)
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-[#E2E8F0] dark:border-[#2A3642]">
                      <span className="font-bold text-[#1E272E] dark:text-white">
                        {selectedCategory === 'customers' || selectedCategory === 'customer_outstanding'
                          ? 'Total Customer Outstanding Receivable:'
                          : selectedCategory === 'suppliers' || selectedCategory === 'supplier_outstanding'
                            ? 'Total Supplier Outstanding Payable:'
                            : 'Total Financial Value Impact:'}
                      </span>
                      <span className="font-mono font-black text-sm text-[#0984E3]">
                        {selectedCategory === 'customers' || selectedCategory === 'customer_outstanding'
                          ? formatCurrency(validationOutput.estimatedImpact.totalReceivablesImpact)
                          : selectedCategory === 'suppliers' || selectedCategory === 'supplier_outstanding'
                            ? formatCurrency(validationOutput.estimatedImpact.totalPayablesImpact)
                            : formatCurrency(validationOutput.estimatedImpact.totalAmountImpact)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#16A34A]/5 border border-[#16A34A]/25 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                  <p className="font-bold text-[#16A34A] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    Zero Data Mismatch &amp; Accounting Safety Verified
                  </p>
                  <p>
                    • Every amount is imported strictly from your uploaded Excel file (plus any explicit edits you confirmed) with exact paise precision.
                  </p>
                  <p>
                    • Customer Receivables and Supplier Payables remain strictly separate; opening balances never create fake payments, income, or expense entries.
                  </p>
                  <p>
                    • Zero automated WhatsApp messages, SMS alerts, or emails will be sent to customers or suppliers.
                  </p>
                </div>

                {/* Mandatory Explicit Confirmation Checkboxes */}
                <div className="space-y-2.5 p-4 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]">
                  <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmImportChecked}
                      onChange={(e) => setConfirmImportChecked(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-[#16A34A] cursor-pointer"
                    />
                    <span className="font-semibold text-[#1E272E] dark:text-white leading-relaxed">
                      I have reviewed the preview and confirm that all{' '}
                      <strong>{validationOutput.estimatedImpact.recordsToImport}</strong> approved record(s) and their exact financial totals should be imported into{' '}
                      <strong>{business.name}</strong>.
                    </span>
                  </label>

                  {validationOutput.editedRowCount > 0 && (
                    <label className="flex items-start gap-2.5 text-xs cursor-pointer pt-2 border-t border-[#E2E8F0] dark:border-[#2A3642]">
                      <input
                        type="checkbox"
                        checked={confirmCorrectionsChecked}
                        onChange={(e) => setConfirmCorrectionsChecked(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded accent-[#0984E3] cursor-pointer"
                      />
                      <span className="font-semibold text-[#0984E3] leading-relaxed">
                        I explicitly confirm my manual edits on{' '}
                        <strong>{validationOutput.editedRowCount}</strong> row(s) overriding the original Excel values.
                      </span>
                    </label>
                  )}
                </div>

                {isExecuting && (
                  <div className="p-4 rounded-xl bg-[#0984E3]/5 border border-[#0984E3]/25 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#0984E3]">
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Importing Batch {execProgress.batch} of {execProgress.total}...
                      </span>
                      <span>{execProgress.pct}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#0984E3] transition-all duration-200"
                        style={{ width: `${execProgress.pct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2A3642] flex items-center justify-between">
                  <button
                    type="button"
                    disabled={isExecuting}
                    onClick={() => setWizardStep(6)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Review &amp; Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      isExecuting ||
                      !hasImportPermission ||
                      !confirmImportChecked ||
                      (validationOutput.editedRowCount > 0 && !confirmCorrectionsChecked) ||
                      validationOutput.estimatedImpact.recordsToImport === 0
                    }
                    onClick={handleConfirmExecuteImport}
                    className="px-6 py-3 rounded-xl bg-[#16A34A] hover:bg-green-700 disabled:opacity-40 text-white text-xs font-black flex items-center gap-2 shadow-sm cursor-pointer transition"
                  >
                    {isExecuting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      {isExecuting
                        ? 'Executing Batch Import...'
                        : `Confirm & Import ${validationOutput.estimatedImpact.recordsToImport} Record(s)`}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* STEP 8: DETAILED FINAL IMPORT SUMMARY */}
            {wizardStep === 8 && completedJob && (
              <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-[#2A3642]">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        completedJob.status === 'completed'
                          ? 'bg-[#16A34A]/15 text-[#16A34A]'
                          : completedJob.status === 'partial_failure'
                          ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                          : 'bg-[#DC2626]/15 text-[#DC2626]'
                      }`}
                    >
                      {completedJob.status === 'completed' ? (
                        <CheckCircle2 className="w-6 h-6" />
                      ) : (
                        <AlertTriangle className="w-6 h-6" />
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-mono text-slate-500">
                        Job ID: {completedJob.jobId}
                        {completedJob.sessionId ? ` · Session: ${completedJob.sessionId}` : ''}
                      </p>
                      <h2 className="text-xl font-black text-[#1E272E] dark:text-white">
                        {completedJob.status === 'completed'
                          ? 'Data Migration Completed Successfully'
                          : completedJob.status === 'partial_failure'
                          ? 'Migration Completed with Partial Row Failures'
                          : 'Migration Job Failed — Action Required'}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {completedJob.categoryName} · {completedJob.originalFileName}
                        {completedJob.selectedSheet ? ` (Sheet: ${completedJob.selectedSheet})` : ''} · Imported by{' '}
                        {completedJob.importedByName}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Result Counters */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[11px] font-bold text-slate-500">Total Rows</p>
                    <p className="text-2xl font-black tabular-nums mt-1">{completedJob.totalRows}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#16A34A]/5 border border-[#16A34A]/25">
                    <p className="text-[11px] font-bold text-[#16A34A]">Imported</p>
                    <p className="text-2xl font-black tabular-nums text-[#16A34A] mt-1">
                      {completedJob.importedCount}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0984E3]/5 border border-[#0984E3]/25">
                    <p className="text-[11px] font-bold text-[#0984E3]">Updated</p>
                    <p className="text-2xl font-black tabular-nums text-[#0984E3] mt-1">
                      {completedJob.updatedCount}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[11px] font-bold text-slate-500">Skipped</p>
                    <p className="text-2xl font-black tabular-nums mt-1">{completedJob.skippedCount}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#DC2626]/5 border border-[#DC2626]/25">
                    <p className="text-[11px] font-bold text-[#DC2626]">Failed</p>
                    <p className="text-2xl font-black tabular-nums text-[#DC2626] mt-1">
                      {completedJob.failedCount}
                    </p>
                  </div>
                </div>

                {/* Financial Totals Banner */}
                {completedJob.financialSummary && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#0984E3]/5 border border-[#0984E3]/25">
                    {(completedJob.category === 'customers' ||
                      completedJob.category === 'customer_outstanding' ||
                      completedJob.category === 'sales_bills') && (
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">
                          Total Customer Outstanding Receivables
                        </p>
                        <p className="text-xl font-black font-mono tabular-nums text-[#16A34A] mt-0.5">
                          {formatCurrency(completedJob.financialSummary.totalReceivables)}
                        </p>
                      </div>
                    )}
                    {(completedJob.category === 'suppliers' ||
                      completedJob.category === 'supplier_outstanding' ||
                      completedJob.category === 'purchase_bills') && (
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">
                          Total Supplier Outstanding Payables
                        </p>
                        <p className="text-xl font-black font-mono tabular-nums text-[#DC2626] mt-0.5">
                          {formatCurrency(completedJob.financialSummary.totalPayables)}
                        </p>
                      </div>
                    )}
                    <div>
                      <p className="text-[11px] font-bold text-slate-500">Total Value Imported</p>
                      <p className="text-xl font-black font-mono tabular-nums text-[#0984E3] mt-0.5">
                        {formatCurrency(completedJob.financialSummary.totalAmount)}
                      </p>
                    </div>
                    {completedJob.financialSummary.totalQuantity > 0 && (
                      <div>
                        <p className="text-[11px] font-bold text-slate-500">Total Stock Quantity Imported</p>
                        <p className="text-xl font-black font-mono tabular-nums text-[#1E272E] dark:text-white mt-0.5">
                          {completedJob.financialSummary.totalQuantity.toLocaleString('en-IN')} units
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Complete Imported Records Breakdown Table */}
                {completedJob.importedRecords && completedJob.importedRecords.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                        Detailed Summary of Imported {completedJob.categoryName} ({completedJob.importedRecords.length} Records)
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        100% traceable to original Excel row numbers
                      </span>
                    </div>

                    <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3642] rounded-xl max-h-[420px] overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                            <th className="py-2.5 px-3">Row #</th>
                            {(completedJob.category === 'customers' ||
                              completedJob.category === 'suppliers') && (
                              <>
                                <th className="py-2.5 px-3">
                                  {completedJob.category === 'customers' ? 'Customer Name' : 'Supplier Name'}
                                </th>
                                <th className="py-2.5 px-3">Phone Number</th>
                                <th className="py-2.5 px-3">Email Address</th>
                                <th className="py-2.5 px-3 text-right">Outstanding Payment</th>
                              </>
                            )}
                            {completedJob.category === 'products' && (
                              <>
                                <th className="py-2.5 px-3">Product Name</th>
                                <th className="py-2.5 px-3">SKU</th>
                                <th className="py-2.5 px-3">Unit</th>
                                <th className="py-2.5 px-3 text-right">Purchase Price</th>
                                <th className="py-2.5 px-3 text-right">Selling Price</th>
                                <th className="py-2.5 px-3 text-right">MRP</th>
                              </>
                            )}
                            {completedJob.category === 'opening_stock' && (
                              <>
                                <th className="py-2.5 px-3">Product Name</th>
                                <th className="py-2.5 px-3">SKU</th>
                                <th className="py-2.5 px-3">Branch</th>
                                <th className="py-2.5 px-3 text-right">Opening Stock</th>
                                <th className="py-2.5 px-3 text-right">Rate</th>
                                <th className="py-2.5 px-3 text-right">Stock Value</th>
                              </>
                            )}
                            {(completedJob.category === 'sales_bills' ||
                              completedJob.category === 'purchase_bills' ||
                              completedJob.category === 'customer_outstanding' ||
                              completedJob.category === 'supplier_outstanding') && (
                              <>
                                <th className="py-2.5 px-3">
                                  {completedJob.category === 'sales_bills'
                                    ? 'Invoice #'
                                    : completedJob.category === 'purchase_bills'
                                      ? 'Supplier Bill #'
                                      : 'Party Name'}
                                </th>
                                <th className="py-2.5 px-3">
                                  {completedJob.category === 'sales_bills' ||
                                  completedJob.category === 'purchase_bills'
                                    ? 'Party'
                                    : 'Bill Ref'}
                                </th>
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3 text-right">Total</th>
                                <th className="py-2.5 px-3 text-right">Paid</th>
                                <th className="py-2.5 px-3 text-right">Outstanding / Balance</th>
                              </>
                            )}
                            {(completedJob.category === 'opening_cash_bank' ||
                              completedJob.category === 'expenses') && (
                              <>
                                <th className="py-2.5 px-3">
                                  {completedJob.category === 'opening_cash_bank' ? 'Account Name' : 'Description'}
                                </th>
                                <th className="py-2.5 px-3">
                                  {completedJob.category === 'opening_cash_bank' ? 'Type' : 'Category'}
                                </th>
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3">Details</th>
                                <th className="py-2.5 px-3 text-right">Amount</th>
                              </>
                            )}
                            <th className="py-2.5 px-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                          {completedJob.importedRecords.map((rec) => (
                            <tr key={`${rec.entityId}_${rec.excelRowNumber}`}>
                              <td className="py-2 px-3 font-mono font-bold text-slate-500">
                                #{rec.excelRowNumber}
                              </td>

                              {(completedJob.category === 'customers' ||
                                completedJob.category === 'suppliers') && (
                                <>
                                  <td className="py-2 px-3 font-bold text-[#1E272E] dark:text-white">
                                    {rec.primaryLabel}
                                  </td>
                                  <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">
                                    {rec.secondaryLabel || <span className="italic text-slate-400">—</span>}
                                  </td>
                                  <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                                    {rec.email || <span className="italic text-slate-400">—</span>}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-[#1E272E] dark:text-white">
                                    {formatCurrency(rec.balanceAmount || 0)}
                                  </td>
                                </>
                              )}

                              {completedJob.category === 'products' && (
                                <>
                                  <td className="py-2 px-3 font-bold">{rec.primaryLabel}</td>
                                  <td className="py-2 px-3 font-mono text-[#0984E3]">{rec.secondaryLabel}</td>
                                  <td className="py-2 px-3">{rec.unit || 'PCS'}</td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                                    {formatCurrency(rec.purchasePrice || 0)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">
                                    {formatCurrency(rec.sellingPrice || 0)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                                    {formatCurrency(rec.balanceAmount || 0)}
                                  </td>
                                </>
                              )}

                              {completedJob.category === 'opening_stock' && (
                                <>
                                  <td className="py-2 px-3 font-bold">{rec.primaryLabel}</td>
                                  <td className="py-2 px-3 font-mono">{rec.secondaryLabel}</td>
                                  <td className="py-2 px-3 font-mono text-[#0984E3]">{rec.branchCode || '—'}</td>
                                  <td className="py-2 px-3 text-right font-mono font-bold">
                                    {rec.quantity || 0} {rec.unit || 'PCS'}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono">
                                    {formatCurrency(rec.purchasePrice || 0)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold">
                                    {formatCurrency(rec.totalAmount || 0)}
                                  </td>
                                </>
                              )}

                              {(completedJob.category === 'sales_bills' ||
                                completedJob.category === 'purchase_bills' ||
                                completedJob.category === 'customer_outstanding' ||
                                completedJob.category === 'supplier_outstanding') && (
                                <>
                                  <td className="py-2 px-3 font-bold">{rec.primaryLabel}</td>
                                  <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                                    {rec.secondaryLabel || '—'}
                                  </td>
                                  <td className="py-2 px-3 font-mono text-slate-500">{rec.date || '—'}</td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                                    {formatCurrency(rec.totalAmount || 0)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono tabular-nums text-[#16A34A]">
                                    {formatCurrency(rec.paidAmount || 0)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                                    {formatCurrency(rec.balanceAmount || 0)}
                                  </td>
                                </>
                              )}

                              {(completedJob.category === 'opening_cash_bank' ||
                                completedJob.category === 'expenses') && (
                                <>
                                  <td className="py-2 px-3 font-bold">{rec.primaryLabel}</td>
                                  <td className="py-2 px-3">{rec.secondaryLabel}</td>
                                  <td className="py-2 px-3 font-mono text-slate-500">{rec.date || '—'}</td>
                                  <td className="py-2 px-3 text-slate-500">{rec.extraNotes || '—'}</td>
                                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                                    {formatCurrency(rec.totalAmount || 0)}
                                  </td>
                                </>
                              )}

                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                    rec.action === 'updated'
                                      ? 'bg-[#0984E3]/15 text-[#0984E3]'
                                      : 'bg-[#16A34A]/15 text-[#16A34A]'
                                  }`}
                                >
                                  {rec.action === 'updated' ? 'Updated' : 'Imported'}
                                </span>
                                {rec.wasUserCorrected && (
                                  <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                    Edited
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        {completedJob.financialSummary && (
                          <tfoot>
                            <tr className="bg-[#F5F6FA] dark:bg-[#121920] border-t-2 border-[#E2E8F0] dark:border-[#2A3642] font-black text-xs">
                              <td colSpan={4} className="py-3 px-3">
                                {completedJob.category === 'customers' ||
                                completedJob.category === 'customer_outstanding'
                                  ? 'Total Customer Outstanding Receivables Imported'
                                  : completedJob.category === 'suppliers' ||
                                      completedJob.category === 'supplier_outstanding'
                                    ? 'Total Supplier Outstanding Payables Imported'
                                    : 'Total Imported Value'}
                              </td>
                              <td colSpan={4} className="py-3 px-3 text-right font-mono text-sm text-[#0984E3]">
                                {completedJob.category === 'customers' ||
                                completedJob.category === 'customer_outstanding'
                                  ? formatCurrency(completedJob.financialSummary.totalReceivables)
                                  : completedJob.category === 'suppliers' ||
                                      completedJob.category === 'supplier_outstanding'
                                    ? formatCurrency(completedJob.financialSummary.totalPayables)
                                    : formatCurrency(completedJob.financialSummary.totalAmount)}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveView(getMigrationCategoryConfig(completedJob.category).targetAppView)
                    }
                    className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>View Imported {completedJob.categoryName}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadJobSummaryCsv(completedJob)}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#0984E3]" />
                    <span>Download Summary Report (.csv)</span>
                  </button>

                  {completedJob.failedCount > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownloadJobErrors(completedJob)}
                        className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Error Excel ({completedJob.failedCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRetryFailedJob(completedJob)}
                        className="px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>Fix &amp; Retry Failed Records</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => resetWizardForNewImport()}
                    className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] text-xs font-bold cursor-pointer"
                  >
                    Start Another Import
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: MANUAL OPENING BALANCES & DEBIT/CREDIT RECONCILIATION      */}
        {/* ================================================================= */}
        {section === 'opening_balances' && (
          <div className="space-y-6">
            {/* Live Debit vs Credit Reconciliation Bar (Never Forces Silent Equality) */}
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-black text-[#1E272E] dark:text-white flex items-center gap-2">
                    <Scale className="w-4 h-4 text-[#0984E3]" />
                    <span>Opening Balance Reconciliation Summary</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Transparent Debit vs Credit comparison. Any opening difference is displayed explicitly rather than forced to balance.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="px-4 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Debit (Dr)</p>
                    <p className="text-base font-black tabular-nums text-[#1E272E] dark:text-white">
                      {formatCurrency(obReconciliation.totalDebit)}
                    </p>
                  </div>
                  <div className="px-4 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#121920] border border-[#E2E8F0] dark:border-[#2A3642]">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Credit (Cr)</p>
                    <p className="text-base font-black tabular-nums text-[#1E272E] dark:text-white">
                      {formatCurrency(obReconciliation.totalCredit)}
                    </p>
                  </div>
                  <div
                    className={`px-4 py-2.5 rounded-xl border ${
                      obReconciliation.entryCount === 0
                        ? 'bg-[#F5F6FA] dark:bg-[#121920] border-[#E2E8F0] dark:border-[#2A3642]'
                        : obReconciliation.isBalanced
                        ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#16A34A]'
                        : 'bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#B45309] dark:text-amber-300'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase">
                      {obReconciliation.entryCount === 0
                        ? 'Status'
                        : obReconciliation.isBalanced
                        ? 'Balanced'
                        : `Difference (${obReconciliation.higherSide === 'debit' ? 'Dr Higher' : 'Cr Higher'})`}
                    </p>
                    <p className="text-base font-black tabular-nums">
                      {obReconciliation.entryCount === 0
                        ? 'No Entries Yet'
                        : obReconciliation.isBalanced
                        ? '₹0.00'
                        : formatCurrency(obReconciliation.difference)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Entry Form + Posted Entries Table */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveManualOpeningBalance}
                className="lg:col-span-5 bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5 space-y-4 h-fit"
              >
                <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                  Add Manual Opening Balance
                </h3>

                {obError && (
                  <div className="p-3 rounded-xl bg-[#DC2626]/10 text-[#DC2626] text-xs font-bold">
                    {obError}
                  </div>
                )}
                {obSuccess && (
                  <div className="p-3 rounded-xl bg-[#16A34A]/10 text-[#16A34A] text-xs font-bold">
                    {obSuccess}
                  </div>
                )}

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold mb-1">Opening Balance Category *</label>
                    <select
                      value={obEntryType}
                      onChange={(e) =>
                        handleEntryTypeChange(e.target.value as ManualOpeningBalanceEntry['entryType'])
                      }
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920] font-semibold"
                    >
                      <option value="cash">Cash-in-Hand Opening Balance</option>
                      <option value="bank">Bank Account Opening Balance</option>
                      <option value="customer_receivable">Customer Opening Receivable (Udhaar)</option>
                      <option value="supplier_payable">Supplier Opening Payable</option>
                      <option value="opening_stock">Branch-Wise Opening Stock</option>
                      <option value="other_ledger">Other Ledger / Capital / Loan Account</option>
                    </select>
                  </div>

                  {/* Account / Party / Product Input */}
                  {obEntryType === 'customer_receivable' ? (
                    <div>
                      <label className="block font-bold mb-1">Customer Name *</label>
                      <input
                        list="mig-customer-list"
                        value={obAccountName}
                        onChange={(e) => {
                          setObAccountName(e.target.value);
                          const m = customers.find((c) => c.name === e.target.value);
                          setObEntityId(m?.id || '');
                        }}
                        placeholder="Select existing or enter new customer"
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                      />
                      <datalist id="mig-customer-list">
                        {customers.map((c) => (
                          <option key={c.id} value={c.name} />
                        ))}
                      </datalist>
                    </div>
                  ) : obEntryType === 'supplier_payable' ? (
                    <div>
                      <label className="block font-bold mb-1">Supplier Name *</label>
                      <input
                        list="mig-supplier-list"
                        value={obAccountName}
                        onChange={(e) => {
                          setObAccountName(e.target.value);
                          const m = suppliers.find((s) => s.businessName === e.target.value);
                          setObEntityId(m?.id || '');
                        }}
                        placeholder="Select existing or enter new supplier"
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                      />
                      <datalist id="mig-supplier-list">
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.businessName} />
                        ))}
                      </datalist>
                    </div>
                  ) : obEntryType === 'opening_stock' ? (
                    <>
                      <div>
                        <label className="block font-bold mb-1">Target Branch *</label>
                        <select
                          value={obBranchId}
                          onChange={(e) => setObBranchId(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920] font-semibold"
                        >
                          {branches.map((b) => (
                            <option key={b.branchId} value={b.branchId}>
                              {b.branchCode} — {b.branchName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Product *</label>
                        <select
                          value={obEntityId}
                          onChange={(e) => {
                            const p = products.find((pr) => pr.id === e.target.value);
                            setObEntityId(e.target.value);
                            setObAccountName(p ? p.name : '');
                            if (p) setObRate(String(p.purchasePrice || 0));
                          }}
                          className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920] font-semibold"
                        >
                          <option value="">— Select Product —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold mb-1">Opening Quantity *</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={obQuantity}
                            onChange={(e) => setObQuantity(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold mb-1">Valuation Rate (₹)</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={obRate}
                            onChange={(e) => setObRate(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="block font-bold mb-1">Account / Ledger Name *</label>
                      <input
                        type="text"
                        value={obAccountName}
                        onChange={(e) => setObAccountName(e.target.value)}
                        placeholder={
                          obEntryType === 'cash'
                            ? 'e.g. Main Counter Cash Register'
                            : obEntryType === 'bank'
                            ? 'e.g. HDFC Current Account - 8821'
                            : 'e.g. Proprietor Capital Account'
                        }
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">
                        {obEntryType === 'opening_stock' ? 'Computed Value (₹)' : 'Opening Amount (₹) *'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={
                          obEntryType === 'opening_stock' && Number(obQuantity) > 0 && Number(obRate) > 0
                            ? String(Number((Number(obQuantity) * Number(obRate)).toFixed(2)))
                            : obAmount
                        }
                        onChange={(e) => setObAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Debit / Credit Nature *</label>
                      <select
                        value={obNature}
                        onChange={(e) => setObNature(e.target.value as 'debit' | 'credit')}
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920] font-semibold"
                      >
                        <option value="debit">Debit (Dr) — Asset / Receivable</option>
                        <option value="credit">Credit (Cr) — Liability / Capital</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">As-On Cut-Off Date *</label>
                      <input
                        type="date"
                        value={obAsOnDate}
                        onChange={(e) => setObAsOnDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Reference No (Optional)</label>
                      <input
                        type="text"
                        value={obRefNo}
                        onChange={(e) => setObRefNo(e.target.value)}
                        placeholder="e.g. FY25-CLOSING"
                        className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold mb-1">Notes</label>
                    <input
                      type="text"
                      value={obNotes}
                      onChange={(e) => setObNotes(e.target.value)}
                      placeholder="Audit note or bank reconciliation ref"
                      className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] bg-white dark:bg-[#121920]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Post Opening Balance Entry</span>
                </button>
              </form>

              {/* Posted Opening Balances List */}
              <div className="lg:col-span-7 bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                    Posted Opening Balances ({openingBalanceEntries.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => resetWizardForNewImport('opening_cash_bank')}
                    className="text-xs font-bold text-[#0984E3] hover:underline cursor-pointer"
                  >
                    Bulk Import via Excel →
                  </button>
                </div>

                {openingBalanceEntries.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-[#E2E8F0] dark:border-[#2A3642] rounded-xl space-y-1.5">
                    <Scale className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-xs font-bold text-[#1E272E] dark:text-white">
                      No opening balances entered yet
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Use the form on the left to add Cash, Bank, Receivables, Payables, or Branch Opening Stock.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                          <th className="py-2 pr-3">Account / Ledger</th>
                          <th className="py-2 pr-3">Category</th>
                          <th className="py-2 pr-3">As-On</th>
                          <th className="py-2 pr-3 text-right">Debit (Dr)</th>
                          <th className="py-2 pr-3 text-right">Credit (Cr)</th>
                          <th className="py-2 text-right">Remove</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                        {openingBalanceEntries.map((entry) => (
                          <tr key={entry.id}>
                            <td className="py-2.5 pr-3">
                              <p className="font-bold text-[#1E272E] dark:text-white">
                                {entry.accountName}
                              </p>
                              {entry.branchCode && (
                                <p className="text-[10px] font-mono text-[#0984E3]">
                                  Branch: {entry.branchCode} ({entry.branchName}) · Qty:{' '}
                                  {entry.quantity}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-[11px] text-slate-500 capitalize">
                              {entry.entryType.replace(/_/g, ' ')}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">
                              {entry.asOnDate}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-bold tabular-nums">
                              {entry.nature === 'debit' ? formatCurrency(entry.amount) : '—'}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-bold tabular-nums">
                              {entry.nature === 'credit' ? formatCurrency(entry.amount) : '—'}
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => deleteOpeningBalanceEntry(entry.id)}
                                className="p-1 text-slate-400 hover:text-[#DC2626] cursor-pointer"
                                title="Remove Entry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
        )}

        {/* ================================================================= */}
        {/* TAB 4: EXCEL & CSV TEMPLATES LIBRARY (ALL 10 CATEGORIES)          */}
        {/* ================================================================= */}
        {section === 'templates' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5">
              <h2 className="text-base font-black text-[#1E272E] dark:text-white">
                Official VYAPARRISE Migration Templates (.xlsx &amp; .csv)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every .xlsx template contains styled headers, frozen header row, column widths, sample row, native dropdown lists (including your active Branch Codes), and an Instructions worksheet.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {MIGRATION_CATEGORIES.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                        {cat.name}
                      </h3>
                      {cat.branchScoped ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3]">
                          Branch-Wise
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                          Company-Level
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">{cat.description}</p>
                    <p className="text-[11px] text-slate-400">
                      Mandatory:{' '}
                      {cat.fields
                        .filter((f) => f.required)
                        .map((f) => f.label)
                        .join(', ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#2A3642]">
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate(cat.id, 'xlsx')}
                      className="px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate(cat.id, 'csv')}
                      className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] hover:border-[#0984E3] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => resetWizardForNewImport(cat.id)}
                      className="ml-auto text-xs font-bold text-[#0984E3] hover:underline cursor-pointer"
                    >
                      Import Now →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 5: IMPORT HISTORY & AUDIT REPORTS                             */}
        {/* ================================================================= */}
        {section === 'history' && (
          <div className="bg-white dark:bg-[#161E26] border border-[#E2E8F0] dark:border-[#2A3642] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-[#1E272E] dark:text-white">
                  Migration History &amp; Audit Trail
                </h2>
                <p className="text-xs text-slate-500">
                  Complete immutable record of every migration job executed for {business.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => resetWizardForNewImport()}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
              >
                New Import
              </button>
            </div>

            {migrationJobs.length === 0 ? (
              <div className="py-14 text-center border border-dashed border-[#E2E8F0] dark:border-[#2A3642] rounded-xl space-y-2">
                <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-[#1E272E] dark:text-white">
                  No migration history recorded yet
                </p>
                <p className="text-xs text-slate-500">
                  Once you complete an import, its full audit summary, row counts, and downloadable error sheets will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#2A3642] text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 pr-3">Job ID &amp; Time</th>
                      <th className="py-2.5 pr-3">Category</th>
                      <th className="py-2.5 pr-3">File &amp; Scope</th>
                      <th className="py-2.5 pr-3 text-right">Imported</th>
                      <th className="py-2.5 pr-3 text-right">Skipped</th>
                      <th className="py-2.5 pr-3 text-right">Failed</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2A3642]">
                    {migrationJobs.map((job) => (
                      <tr key={job.jobId}>
                        <td className="py-3 pr-3">
                          <p className="font-mono text-[11px] font-bold">{job.jobId.slice(0, 20)}</p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(job.importedAt).toLocaleString('en-IN')} · {job.importedByName}
                          </p>
                        </td>
                        <td className="py-3 pr-3 font-bold">{job.categoryName}</td>
                        <td className="py-3 pr-3">
                          <p className="truncate max-w-[180px]">{job.originalFileName}</p>
                          <p className="text-[10px] font-mono text-slate-500">
                            {job.branchCode ? `Branch ${job.branchCode}` : 'Company-Level'} · Cut-off{' '}
                            {job.cutOffDate}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-right font-bold tabular-nums text-[#16A34A]">
                          {job.importedCount + job.updatedCount}
                        </td>
                        <td className="py-3 pr-3 text-right tabular-nums text-slate-500">
                          {job.skippedCount}
                        </td>
                        <td className="py-3 pr-3 text-right font-bold tabular-nums text-[#DC2626]">
                          {job.failedCount}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded capitalize ${
                              job.status === 'completed'
                                ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                : job.status === 'partial_failure'
                                ? 'bg-[#F59E0B]/15 text-[#B45309] dark:text-amber-300'
                                : 'bg-[#DC2626]/10 text-[#DC2626]'
                            }`}
                          >
                            {job.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadJobSummaryCsv(job)}
                            className="text-slate-600 dark:text-slate-300 font-bold hover:text-[#0984E3] cursor-pointer"
                          >
                            Summary
                          </button>
                          {job.failedCount > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDownloadJobErrors(job)}
                                className="text-[#DC2626] font-bold hover:underline cursor-pointer"
                              >
                                Errors
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRetryFailedJob(job)}
                                className="text-[#0984E3] font-bold hover:underline cursor-pointer"
                              >
                                Retry
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

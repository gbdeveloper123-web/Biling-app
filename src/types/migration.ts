export type MigrationCategoryId =
  | 'customers'
  | 'suppliers'
  | 'products'
  | 'opening_stock'
  | 'sales_bills'
  | 'purchase_bills'
  | 'opening_cash_bank'
  | 'expenses'
  | 'customer_outstanding'
  | 'supplier_outstanding';

export type MigrationMode = 'opening_balances_only' | 'full_historical_records';

export type OnboardingMigrationPreference =
  | 'import_data'
  | 'opening_balances'
  | 'start_fresh'
  | 'skipped';

export type DuplicatePolicy = 'skip' | 'update_safe' | 'review_manual';

export type MigrationWizardStep =
  | 1 // Select Data
  | 2 // Download Template
  | 3 // Upload File
  | 4 // Map Columns
  | 5 // Validate Data
  | 6 // Preview Import
  | 7 // Confirm Import
  | 8; // Import Report

export interface MigrationFieldSchema {
  key: string;
  label: string;
  required: boolean;
  dataType: 'string' | 'number' | 'date' | 'phone' | 'email' | 'gstin' | 'enum' | 'branch_code';
  enumValues?: string[];
  aliases: string[];
  sampleValue: string;
  description: string;
  blankNote: string;
  colWidth?: number;
}

export interface MigrationCategoryConfig {
  id: MigrationCategoryId;
  name: string;
  shortName: string;
  templateFileName: string;
  description: string;
  group: 'masters' | 'opening_balances' | 'historical_bills';
  branchScoped: boolean;
  supportsGroupingByInvoice?: boolean;
  targetAppView:
    | 'customers'
    | 'suppliers'
    | 'inventory'
    | 'invoices'
    | 'purchases'
    | 'expenses'
    | 'khata'
    | 'reports';
  fields: MigrationFieldSchema[];
  extraInstructions: string[];
}

export interface ParsedSpreadsheetResult {
  sessionId: string;
  fileContentHash: string;
  fileName: string;
  fileSize: number;
  fileFormat: 'xlsx' | 'csv';
  sheetNames: string[];
  selectedSheet: string;
  headers: string[];
  rows: Record<string, string>[];
  rowNumbers: number[]; // Exact 1-based Excel row numbers matching each entry in rows
  warnings: string[];
}

export interface ColumnMappingEntry {
  uploadedColumn: string;
  targetFieldKey: string | null; // null = ignore
  status: 'auto_matched' | 'ambiguous' | 'manual' | 'unmapped' | 'ignored';
  suggestedKey?: string;
  sampleValue: string;
}

export interface RowValidationIssue {
  rowNumber: number; // Exact 1-based Excel row number from source sheet
  fieldKey: string;
  fieldLabel: string;
  uploadedValue: string;
  severity: 'error' | 'warning';
  problem: string;
  suggestedCorrection: string;
}

export interface DuplicateMatchInfo {
  isDuplicate: boolean;
  matchedEntityId?: string;
  matchedBy?: string;
  existingLabel?: string;
  allowSafeUpdate: boolean;
  manualResolution?: 'skip' | 'update' | 'import_anyway';
}

export interface FieldVerificationCheck {
  fieldKey: string;
  fieldLabel: string;
  uploadedColumn: string;
  originalExcelValue: string;
  detectedValue: string;
  userEditedValue?: string;
  isFinancial: boolean;
  status: 'match' | 'user_corrected' | 'mismatch' | 'missing' | 'warning';
  message?: string;
}

export interface ValidatedMigrationRow {
  rowIndex: number; // 0-based index in data array
  excelRowNumber: number; // Exact 1-based Excel row number from original sheet
  sheetName: string;
  originalRawRow: Record<string, string>; // Immutable original Excel cell values
  rawRow: Record<string, string>; // Active raw values (with user edits applied)
  editedFields: Record<string, string>; // fieldKey -> user-corrected string value
  isExcluded?: boolean; // User chose to remove this row before import
  normalized: Record<string, any>;
  explicitFields: Record<string, boolean>; // fieldKey -> true if cell was non-empty
  hasFinancialMismatch: boolean;
  verificationChecks: FieldVerificationCheck[];
  status: 'valid' | 'warning' | 'error';
  issues: RowValidationIssue[];
  duplicate: DuplicateMatchInfo;
  groupKey?: string; // invoiceNumber or purchaseReference for grouped bills
  resolvedBranchId?: string;
  resolvedBranchCode?: string;
  resolvedBranchName?: string;
}

export interface ValidationEngineOutput {
  sessionId?: string;
  totalRows: number;
  validCount: number;
  warningCount: number;
  errorCount: number;
  duplicateCount: number;
  mismatchCount: number;
  excludedCount: number;
  editedRowCount: number;
  rows: ValidatedMigrationRow[];
  groupedPreviewCount?: number;
  estimatedImpact: {
    recordsToImport: number;
    recordsToSkip: number;
    totalQuantityDelta: number;
    totalAmountImpact: number;
    totalReceivablesImpact: number;
    totalPayablesImpact: number;
    branchAllocations: Array<{
      branchId: string;
      branchCode: string;
      branchName: string;
      recordCount: number;
      quantity: number;
      amount: number;
    }>;
  };
  doubleCountingWarning?: string;
}

export interface ImportedRecordSummary {
  entityId: string;
  excelRowNumber: number;
  sheetName: string;
  action: 'imported' | 'updated';
  wasUserCorrected: boolean;
  primaryLabel: string; // Customer Name / Supplier Name / Product Name / Invoice No
  secondaryLabel?: string; // Phone / SKU / Party Name
  email?: string;
  address?: string;
  date?: string;
  unit?: string;
  quantity?: number;
  purchasePrice?: number;
  sellingPrice?: number;
  totalAmount?: number;
  paidAmount?: number;
  balanceAmount?: number; // Outstanding Payment / Receivable / Payable / Due
  branchCode?: string;
  extraNotes?: string;
}

export interface MigrationJobRecord {
  jobId: string;
  sessionId?: string;
  idempotencyKey: string;
  fileContentHash?: string;
  selectedSheet?: string;
  businessId: string;
  businessName: string;
  category: MigrationCategoryId;
  categoryName: string;
  migrationMode: MigrationMode;
  cutOffDate: string;
  branchId?: string;
  branchCode?: string;
  branchName?: string;
  originalFileName: string;
  fileSize: number;
  totalRows: number;
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  duplicateCount: number;
  status: 'completed' | 'partial_failure' | 'failed' | 'in_progress';
  importedByUserId: string;
  importedByName: string;
  importedAt: string;
  completedAt?: string;
  failedRows: Array<{
    excelRowNumber: number;
    rawRow: Record<string, string>;
    errorMessage: string;
    suggestedFix?: string;
  }>;
  importedEntityIds: string[];
  importedRecords?: ImportedRecordSummary[];
  financialSummary?: {
    totalAmount: number;
    totalReceivables: number;
    totalPayables: number;
    totalQuantity: number;
  };
  processedRowNumbers: number[];
  batchesCompleted: number;
  totalBatches: number;
  notes?: string;
}

export interface MigrationDraftRecord {
  draftId: string;
  businessId: string;
  category: MigrationCategoryId;
  migrationMode: MigrationMode;
  cutOffDate: string;
  selectedBranchId?: string;
  currentStep: MigrationWizardStep;
  fileName?: string;
  fileSize?: number;
  headers?: string[];
  rows?: Record<string, string>[];
  mappings?: ColumnMappingEntry[];
  duplicatePolicy: DuplicatePolicy;
  savedAt: string;
  savedBy: string;
}

export interface ManualOpeningBalanceEntry {
  id: string;
  businessId: string;
  entryType:
    | 'customer_receivable'
    | 'supplier_payable'
    | 'cash'
    | 'bank'
    | 'opening_stock'
    | 'other_ledger';
  accountName: string;
  entityId?: string;
  branchId?: string;
  branchCode?: string;
  branchName?: string;
  quantity?: number;
  unit?: string;
  rate?: number;
  amount: number;
  nature: 'debit' | 'credit';
  asOnDate: string;
  referenceNo?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export const MIGRATION_CATEGORIES: MigrationCategoryConfig[] = [
  {
    id: 'customers',
    name: 'Customers',
    shortName: 'Customers',
    templateFileName: 'VYAPARRISE_Customer_Import_Template',
    description: 'Import customer directory, GSTINs, credit limits, and opening receivable/payable balances.',
    group: 'masters',
    branchScoped: false,
    targetAppView: 'customers',
    extraInstructions: [
      'Customer Name is mandatory. Enter a valid 10-digit Indian Phone Number for every customer.',
      'Outstanding Payment means: How much money does the customer owe to my business? (Leave blank or 0 if nothing is pending.)',
      'GSTIN must be 15 alphanumeric characters if registered (format check only; verify active status on GST portal).',
      'Do not enter Outstanding Payment here if you are also importing full unpaid historical sales bills for the same period.',
    ],
    fields: [
      {
        key: 'customerName',
        label: 'Customer Name',
        required: true,
        dataType: 'string',
        aliases: ['customer name', 'party name', 'name', 'buyer name', 'client name', 'account name', 'customer'],
        sampleValue: 'Rahul Sharma',
        description: 'Full name or shop name of the customer.',
        blankNote: 'Mandatory. Row will be flagged if blank.',
        colWidth: 26,
      },
      {
        key: 'customerCode',
        label: 'Customer Code',
        required: false,
        dataType: 'string',
        aliases: ['customer code', 'party code', 'code', 'cust id'],
        sampleValue: 'CUST-001',
        description: 'Optional internal code from your previous software.',
        blankNote: 'Leave blank to auto-assign internally.',
        colWidth: 16,
      },
      {
        key: 'mobileNumber',
        label: 'Phone Number',
        required: false,
        dataType: 'phone',
        aliases: ['phone number', 'phone', 'phone no', 'mobile', 'mobile number', 'mobile no', 'contact', 'contact no', 'contact number', 'whatsapp'],
        sampleValue: '9876543210',
        description: '10-digit customer phone number without spaces.',
        blankNote: 'Recommended. Missing or invalid phone numbers are flagged during review.',
        colWidth: 18,
      },
      {
        key: 'email',
        label: 'Email Address',
        required: false,
        dataType: 'email',
        aliases: ['email', 'email address', 'email id', 'mail', 'e-mail'],
        sampleValue: 'rahul@example.com',
        description: 'Customer email address.',
        blankNote: 'Leave blank if unavailable (never auto-filled from another customer).',
        colWidth: 26,
      },
      {
        key: 'billingAddress',
        label: 'Billing Address',
        required: false,
        dataType: 'string',
        aliases: ['billing address', 'address', 'street', 'bill address'],
        sampleValue: '42 Civil Lines, Kanpur',
        description: 'Complete billing address.',
        blankNote: 'Leave blank if unavailable.',
        colWidth: 30,
      },
      {
        key: 'shippingAddress',
        label: 'Shipping Address',
        required: false,
        dataType: 'string',
        aliases: ['shipping address', 'delivery address', 'ship address'],
        sampleValue: '42 Civil Lines, Kanpur',
        description: 'Delivery address if different from billing.',
        blankNote: 'Defaults to Billing Address if blank.',
        colWidth: 28,
      },
      {
        key: 'state',
        label: 'State',
        required: false,
        dataType: 'string',
        aliases: ['state', 'place of supply', 'state name'],
        sampleValue: 'Uttar Pradesh',
        description: 'Indian State name for intra/inter-state GST determination.',
        blankNote: 'Defaults to your business state if blank.',
        colWidth: 18,
      },
      {
        key: 'pinCode',
        label: 'PIN Code',
        required: false,
        dataType: 'string',
        aliases: ['pin', 'pin code', 'pincode', 'postal code', 'zip'],
        sampleValue: '208001',
        description: '6-digit Indian postal PIN code.',
        blankNote: 'Leave blank if unavailable.',
        colWidth: 14,
      },
      {
        key: 'gstin',
        label: 'GSTIN',
        required: false,
        dataType: 'gstin',
        aliases: ['gstin', 'gstin/uin', 'gst no', 'gst number', 'party gstin'],
        sampleValue: '09AABCS1429B1Z5',
        description: '15-character GST Identification Number.',
        blankNote: 'Leave blank for unregistered B2C customers.',
        colWidth: 20,
      },
      {
        key: 'customerType',
        label: 'Customer Type',
        required: false,
        dataType: 'enum',
        enumValues: ['B2B', 'B2C', 'Wholesale', 'Retail', 'Distributor'],
        aliases: ['customer type', 'type', 'category', 'segment'],
        sampleValue: 'B2B',
        description: 'Classification of customer.',
        blankNote: 'Defaults to Retail if blank.',
        colWidth: 16,
      },
      {
        key: 'creditLimit',
        label: 'Credit Limit',
        required: false,
        dataType: 'number',
        aliases: ['credit limit', 'max credit', 'limit'],
        sampleValue: '50000',
        description: 'Maximum credit exposure allowed in INR.',
        blankNote: 'Defaults to 0 (no limit set).',
        colWidth: 16,
      },
      {
        key: 'openingReceivable',
        label: 'Outstanding Payment',
        required: false,
        dataType: 'number',
        aliases: [
          'outstanding payment',
          'outstanding',
          'outstanding amount',
          'outstanding balance',
          'opening receivable',
          'opening receivable balance',
          'opening balance',
          'receivable',
          'receivable balance',
          'udhaar',
          'debit balance',
          'balance due',
          'due amount',
          'pending payment',
          'amount owed',
        ],
        sampleValue: '20000',
        description: 'How much money does the customer owe to my business? (Receivable / Udhaar in INR).',
        blankNote: 'Leave blank or 0 if customer owes nothing. Never invented or altered.',
        colWidth: 24,
      },
      {
        key: 'openingPayable',
        label: 'Advance / Credit Balance',
        required: false,
        dataType: 'number',
        aliases: ['advance credit balance', 'opening payable', 'opening payable balance', 'advance received', 'credit balance', 'customer advance'],
        sampleValue: '0',
        description: 'Advance money paid by customer to your business (optional).',
        blankNote: 'Leave blank or 0 if none.',
        colWidth: 22,
      },
      {
        key: 'notes',
        label: 'Notes',
        required: false,
        dataType: 'string',
        aliases: ['notes', 'remarks', 'comment'],
        sampleValue: 'Regular 15-day credit party',
        description: 'Additional internal notes.',
        blankNote: 'Leave blank if none.',
        colWidth: 26,
      },
    ],
  },
  {
    id: 'suppliers',
    name: 'Suppliers',
    shortName: 'Suppliers',
    templateFileName: 'VYAPARRISE_Supplier_Import_Template',
    description: 'Import vendor/supplier master list, contact details, GSTINs, and outstanding payables owed by your business.',
    group: 'masters',
    branchScoped: false,
    targetAppView: 'suppliers',
    extraInstructions: [
      'Supplier Name is mandatory. Enter a valid 10-digit Indian Phone Number for every supplier.',
      'Outstanding Payment means: How much money does my business still owe to this supplier? (Supplier Payable).',
      'Do not enter customer receivables here — keep supplier payables separate.',
      'Use 15-character GSTIN for registered vendors.',
    ],
    fields: [
      {
        key: 'supplierName',
        label: 'Supplier Name',
        required: true,
        dataType: 'string',
        aliases: ['supplier name', 'vendor name', 'party name', 'business name', 'name', 'supplier'],
        sampleValue: 'ABC Traders',
        description: 'Business or trade name of the supplier.',
        blankNote: 'Mandatory.',
        colWidth: 28,
      },
      {
        key: 'supplierCode',
        label: 'Supplier Code',
        required: false,
        dataType: 'string',
        aliases: ['supplier code', 'vendor code', 'code'],
        sampleValue: 'SUP-001',
        description: 'Optional vendor code.',
        blankNote: 'Auto-assigned if blank.',
        colWidth: 16,
      },
      {
        key: 'mobileNumber',
        label: 'Phone Number',
        required: false,
        dataType: 'phone',
        aliases: ['phone number', 'phone', 'phone no', 'mobile', 'mobile number', 'mobile no', 'contact', 'contact no', 'contact number'],
        sampleValue: '9876543210',
        description: '10-digit supplier phone number.',
        blankNote: 'Recommended. Missing or invalid phone numbers are flagged during review.',
        colWidth: 18,
      },
      {
        key: 'email',
        label: 'Email Address',
        required: false,
        dataType: 'email',
        aliases: ['email', 'email address', 'email id', 'mail', 'e-mail'],
        sampleValue: 'abc@example.com',
        description: 'Supplier email address.',
        blankNote: 'Leave blank if unavailable (never auto-filled from another supplier).',
        colWidth: 26,
      },
      {
        key: 'address',
        label: 'Address',
        required: false,
        dataType: 'string',
        aliases: ['address', 'billing address', 'street'],
        sampleValue: '18 Industrial Area, Lucknow',
        description: 'Supplier address.',
        blankNote: 'Optional.',
        colWidth: 30,
      },
      {
        key: 'state',
        label: 'State',
        required: false,
        dataType: 'string',
        aliases: ['state', 'state name'],
        sampleValue: 'Uttar Pradesh',
        description: 'Supplier state.',
        blankNote: 'Defaults to business state if blank.',
        colWidth: 18,
      },
      {
        key: 'pinCode',
        label: 'PIN Code',
        required: false,
        dataType: 'string',
        aliases: ['pin', 'pin code', 'pincode'],
        sampleValue: '226001',
        description: '6-digit PIN code.',
        blankNote: 'Optional.',
        colWidth: 14,
      },
      {
        key: 'gstin',
        label: 'GSTIN',
        required: false,
        dataType: 'gstin',
        aliases: ['gstin', 'gstin/uin', 'gst no', 'supplier gstin'],
        sampleValue: '09AABCB2211K1Z8',
        description: '15-character GSTIN.',
        blankNote: 'Leave blank for unregistered suppliers.',
        colWidth: 20,
      },
      {
        key: 'supplierType',
        label: 'Supplier Type',
        required: false,
        dataType: 'enum',
        enumValues: ['Manufacturer', 'Wholesaler', 'Distributor', 'Importer', 'Service Provider'],
        aliases: ['supplier type', 'vendor type', 'type'],
        sampleValue: 'Wholesaler',
        description: 'Supplier business category.',
        blankNote: 'Defaults to Wholesaler.',
        colWidth: 18,
      },
      {
        key: 'openingPayable',
        label: 'Outstanding Payment',
        required: false,
        dataType: 'number',
        aliases: [
          'outstanding payment',
          'outstanding',
          'outstanding amount',
          'outstanding balance',
          'opening payable',
          'opening payable balance',
          'payable',
          'payable amount',
          'payable balance',
          'credit balance',
          'opening balance',
          'due amount',
          'balance due',
          'amount owed',
        ],
        sampleValue: '15000',
        description: 'How much money does my business still owe to this supplier? (Payable in INR).',
        blankNote: 'Leave blank or 0 if nothing is owed. Never invented or altered.',
        colWidth: 24,
      },
      {
        key: 'openingAdvance',
        label: 'Advance Paid to Supplier',
        required: false,
        dataType: 'number',
        aliases: ['advance paid to supplier', 'opening advance', 'opening advance balance', 'advance paid', 'debit balance'],
        sampleValue: '0',
        description: 'Prepaid advance balance already given to this supplier (optional).',
        blankNote: 'Leave blank or 0 if none.',
        colWidth: 22,
      },
      {
        key: 'notes',
        label: 'Notes',
        required: false,
        dataType: 'string',
        aliases: ['notes', 'remarks', 'payment terms'],
        sampleValue: '30 Days net credit terms',
        description: 'Additional supplier remarks.',
        blankNote: 'Optional.',
        colWidth: 24,
      },
    ],
  },
  {
    id: 'products',
    name: 'Products',
    shortName: 'Products',
    templateFileName: 'VYAPARRISE_Product_Import_Template',
    description: 'Import item catalog with SKU, Barcode, HSN Code, GST rates, purchase/selling prices, and MRP.',
    group: 'masters',
    branchScoped: false,
    targetAppView: 'inventory',
    extraInstructions: [
      'Product Name, SKU, and Selling Price are mandatory.',
      'Accepted GST Rates: 0, 3, 5, 12, 18, 28.',
      'Duplicate products are detected by SKU or Barcode so existing items are never duplicated.',
      'Use the Opening Stock template separately to assign branch-wise stock quantities.',
    ],
    fields: [
      {
        key: 'productName',
        label: 'Product Name',
        required: true,
        dataType: 'string',
        aliases: ['product name', 'item name', 'item', 'name', 'description'],
        sampleValue: 'Samsung 25W USB-C Fast Charger',
        description: 'Display name of the product.',
        blankNote: 'Mandatory.',
        colWidth: 30,
      },
      {
        key: 'sku',
        label: 'SKU',
        required: true,
        dataType: 'string',
        aliases: ['sku', 'item code', 'product code', 'part no'],
        sampleValue: 'ELEC-CHG-25W',
        description: 'Unique Stock Keeping Unit code.',
        blankNote: 'Mandatory and must be unique.',
        colWidth: 18,
      },
      {
        key: 'barcode',
        label: 'Barcode',
        required: false,
        dataType: 'string',
        aliases: ['barcode', 'ean', 'upc', 'gtin'],
        sampleValue: '8901234567890',
        description: 'EAN-13 / CODE128 barcode value.',
        blankNote: 'Leave blank if not assigned.',
        colWidth: 18,
      },
      {
        key: 'category',
        label: 'Category',
        required: false,
        dataType: 'string',
        aliases: ['category', 'group', 'item group', 'department'],
        sampleValue: 'Electronics',
        description: 'Primary product category.',
        blankNote: 'Defaults to General.',
        colWidth: 18,
      },
      {
        key: 'brand',
        label: 'Brand',
        required: false,
        dataType: 'string',
        aliases: ['brand', 'manufacturer', 'make'],
        sampleValue: 'Samsung',
        description: 'Brand or manufacturer name.',
        blankNote: 'Optional.',
        colWidth: 16,
      },
      {
        key: 'unit',
        label: 'Unit',
        required: false,
        dataType: 'enum',
        enumValues: ['PCS', 'KG', 'GM', 'LTR', 'ML', 'BOX', 'PKT', 'SET', 'MTR', 'DOZ', 'BAG'],
        aliases: ['unit', 'uom', 'unit of measure'],
        sampleValue: 'PCS',
        description: 'Unit of measurement.',
        blankNote: 'Defaults to PCS.',
        colWidth: 12,
      },
      {
        key: 'hsnCode',
        label: 'HSN Code',
        required: false,
        dataType: 'string',
        aliases: ['hsn', 'hsn code', 'hsn/sac', 'sac'],
        sampleValue: '8504',
        description: '4, 6, or 8-digit HSN/SAC code.',
        blankNote: 'Optional for non-GST items.',
        colWidth: 14,
      },
      {
        key: 'gstRate',
        label: 'GST Rate',
        required: false,
        dataType: 'enum',
        enumValues: ['0', '3', '5', '12', '18', '28'],
        aliases: ['gst rate', 'tax %', 'gst %', 'tax rate', 'gst'],
        sampleValue: '18',
        description: 'GST percentage slab (0, 3, 5, 12, 18, 28).',
        blankNote: 'Defaults to 0.',
        colWidth: 14,
      },
      {
        key: 'purchasePrice',
        label: 'Purchase Price',
        required: false,
        dataType: 'number',
        aliases: ['purchase price', 'cost price', 'buy rate', 'landing cost'],
        sampleValue: '750',
        description: 'Standard purchase cost per unit (INR).',
        blankNote: 'Defaults to 0.',
        colWidth: 16,
      },
      {
        key: 'sellingPrice',
        label: 'Selling Price',
        required: true,
        dataType: 'number',
        aliases: ['selling price', 'sale price', 'rate', 'price', 'sp'],
        sampleValue: '1199',
        description: 'Retail selling price per unit (INR).',
        blankNote: 'Mandatory (>= 0).',
        colWidth: 16,
      },
      {
        key: 'mrp',
        label: 'MRP',
        required: false,
        dataType: 'number',
        aliases: ['mrp', 'max retail price'],
        sampleValue: '1499',
        description: 'Maximum Retail Price printed on pack.',
        blankNote: 'Defaults to Selling Price.',
        colWidth: 14,
      },
      {
        key: 'minStockLevel',
        label: 'Minimum Stock Level',
        required: false,
        dataType: 'number',
        aliases: ['min stock', 'minimum stock level', 'reorder level', 'alert qty'],
        sampleValue: '10',
        description: 'Low-stock warning threshold.',
        blankNote: 'Defaults to 5.',
        colWidth: 20,
      },
      {
        key: 'description',
        label: 'Description',
        required: false,
        dataType: 'string',
        aliases: ['description', 'details', 'specs'],
        sampleValue: 'Original 25W PD Super Fast Charger',
        description: 'Product specifications or notes.',
        blankNote: 'Optional.',
        colWidth: 28,
      },
      {
        key: 'status',
        label: 'Product Status',
        required: false,
        dataType: 'enum',
        enumValues: ['in_stock', 'low_stock', 'out_of_stock', 'inactive'],
        aliases: ['status', 'product status', 'active'],
        sampleValue: 'in_stock',
        description: 'Catalog status.',
        blankNote: 'Defaults to in_stock.',
        colWidth: 16,
      },
    ],
  },
  {
    id: 'opening_stock',
    name: 'Opening Stock',
    shortName: 'Opening Stock',
    templateFileName: 'VYAPARRISE_Opening_Stock_Template',
    description: 'Set branch-wise opening stock quantities, valuation rates, and stock as-on cut-off dates.',
    group: 'opening_balances',
    branchScoped: true,
    targetAppView: 'inventory',
    extraInstructions: [
      'Branch Code is strictly validated against your active company branches (e.g. KAN-001).',
      'Opening stock is posted ONLY into the mapped branch stock ledger and never merged across branches.',
      'Date format must be YYYY-MM-DD (e.g. 2026-04-01).',
      'If importing full historical purchase bills from before the cut-off date, ensure stock quantities are not double-counted.',
    ],
    fields: [
      {
        key: 'sku',
        label: 'Product SKU or Product ID',
        required: true,
        dataType: 'string',
        aliases: ['sku', 'product sku', 'product id', 'item code'],
        sampleValue: 'ELEC-CHG-25W',
        description: 'Matches existing Product SKU or ID.',
        blankNote: 'Mandatory.',
        colWidth: 24,
      },
      {
        key: 'productName',
        label: 'Product Name',
        required: true,
        dataType: 'string',
        aliases: ['product name', 'item name', 'item'],
        sampleValue: 'Samsung 25W USB-C Fast Charger',
        description: 'Product name for reference and verification.',
        blankNote: 'Mandatory.',
        colWidth: 30,
      },
      {
        key: 'branchCode',
        label: 'Branch Code',
        required: true,
        dataType: 'branch_code',
        aliases: ['branch code', 'branch', 'warehouse code', 'location code'],
        sampleValue: 'KAN-001',
        description: 'Exact Branch Code configured in Branch Management.',
        blankNote: 'Mandatory for branch-wise stock allocation.',
        colWidth: 16,
      },
      {
        key: 'openingQuantity',
        label: 'Opening Quantity',
        required: true,
        dataType: 'number',
        aliases: ['opening quantity', 'qty', 'quantity', 'stock', 'opening stock'],
        sampleValue: '45',
        description: 'Physical closing stock count as on cut-off date.',
        blankNote: 'Mandatory (>= 0).',
        colWidth: 18,
      },
      {
        key: 'unit',
        label: 'Unit',
        required: false,
        dataType: 'enum',
        enumValues: ['PCS', 'KG', 'GM', 'LTR', 'BOX', 'PKT', 'SET', 'MTR', 'BAG'],
        aliases: ['unit', 'uom'],
        sampleValue: 'PCS',
        description: 'Measurement unit.',
        blankNote: 'Defaults to product unit / PCS.',
        colWidth: 12,
      },
      {
        key: 'purchaseRate',
        label: 'Purchase Rate',
        required: false,
        dataType: 'number',
        aliases: ['purchase rate', 'cost rate', 'unit cost', 'rate'],
        sampleValue: '750',
        description: 'Per-unit stock valuation cost (INR).',
        blankNote: 'Defaults to product purchase price.',
        colWidth: 16,
      },
      {
        key: 'stockValue',
        label: 'Stock Value',
        required: false,
        dataType: 'number',
        aliases: ['stock value', 'total value', 'valuation', 'amount'],
        sampleValue: '33750',
        description: 'Total opening stock value (Qty × Purchase Rate).',
        blankNote: 'Auto-calculated if blank.',
        colWidth: 16,
      },
      {
        key: 'stockAsOnDate',
        label: 'Stock As On Date',
        required: true,
        dataType: 'date',
        aliases: ['stock as on date', 'as on date', 'date', 'cut off date'],
        sampleValue: '2026-04-01',
        description: 'Cut-off date in YYYY-MM-DD format.',
        blankNote: 'Mandatory (YYYY-MM-DD).',
        colWidth: 18,
      },
    ],
  },
  {
    id: 'sales_bills',
    name: 'Previous Sales Bills',
    shortName: 'Sales Bills',
    templateFileName: 'VYAPARRISE_Sales_Invoice_Import_Template',
    description: 'Import historical GST & Non-GST sales invoices with multi-item line grouping and original invoice numbers.',
    group: 'historical_bills',
    branchScoped: false,
    supportsGroupingByInvoice: true,
    targetAppView: 'invoices',
    extraInstructions: [
      'Multiple product rows with the SAME Invoice Number are automatically grouped into ONE invoice.',
      'Original Invoice Numbers and Invoice Dates are strictly preserved — never renumbered.',
      'Imported historical invoices are marked as Historical Imports and will NEVER trigger automatic WhatsApp/SMS messages.',
      'Ensure Taxable Amount + CGST + SGST + IGST reconciles with Invoice Total.',
    ],
    fields: [
      {
        key: 'invoiceNo',
        label: 'Invoice Number',
        required: true,
        dataType: 'string',
        aliases: ['invoice number', 'invoice no', 'bill no', 'voucher no', 'inv no'],
        sampleValue: 'INV-2025-0412',
        description: 'Original historical invoice number. Repeat for multi-item invoices.',
        blankNote: 'Mandatory.',
        colWidth: 18,
      },
      {
        key: 'invoiceDate',
        label: 'Invoice Date',
        required: true,
        dataType: 'date',
        aliases: ['invoice date', 'bill date', 'date', 'voucher date'],
        sampleValue: '2026-03-18',
        description: 'Original invoice date (YYYY-MM-DD).',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'customerName',
        label: 'Customer',
        required: true,
        dataType: 'string',
        aliases: ['customer', 'customer name', 'party name', 'buyer'],
        sampleValue: 'Sharma Traders',
        description: 'Customer or party name.',
        blankNote: 'Mandatory.',
        colWidth: 24,
      },
      {
        key: 'customerGstin',
        label: 'Customer GSTIN',
        required: false,
        dataType: 'gstin',
        aliases: ['customer gstin', 'gstin', 'gstin/uin', 'buyer gstin'],
        sampleValue: '09AABCS1429B1Z5',
        description: '15-char customer GSTIN.',
        blankNote: 'Leave blank for B2C bills.',
        colWidth: 20,
      },
      {
        key: 'customerAddress',
        label: 'Customer Address',
        required: false,
        dataType: 'string',
        aliases: ['customer address', 'address', 'billing address'],
        sampleValue: '42 Civil Lines, Kanpur',
        description: 'Customer billing address.',
        blankNote: 'Optional.',
        colWidth: 26,
      },
      {
        key: 'productSku',
        label: 'Product SKU',
        required: false,
        dataType: 'string',
        aliases: ['product sku', 'sku', 'item code'],
        sampleValue: 'ELEC-CHG-25W',
        description: 'Product SKU.',
        blankNote: 'Optional if Product Name is provided.',
        colWidth: 16,
      },
      {
        key: 'productName',
        label: 'Product Name',
        required: true,
        dataType: 'string',
        aliases: ['product name', 'item', 'item name', 'particulars'],
        sampleValue: 'Samsung 25W USB-C Fast Charger',
        description: 'Line item description.',
        blankNote: 'Mandatory.',
        colWidth: 26,
      },
      {
        key: 'hsn',
        label: 'HSN',
        required: false,
        dataType: 'string',
        aliases: ['hsn', 'hsn code', 'hsn/sac'],
        sampleValue: '8504',
        description: 'HSN/SAC code.',
        blankNote: 'Optional.',
        colWidth: 12,
      },
      {
        key: 'quantity',
        label: 'Quantity',
        required: true,
        dataType: 'number',
        aliases: ['quantity', 'qty', 'units'],
        sampleValue: '5',
        description: 'Billed quantity (> 0).',
        blankNote: 'Mandatory.',
        colWidth: 12,
      },
      {
        key: 'unit',
        label: 'Unit',
        required: false,
        dataType: 'string',
        aliases: ['unit', 'uom'],
        sampleValue: 'PCS',
        description: 'Unit of measurement.',
        blankNote: 'Defaults to PCS.',
        colWidth: 10,
      },
      {
        key: 'rate',
        label: 'Rate',
        required: true,
        dataType: 'number',
        aliases: ['rate', 'price', 'unit price', 'selling price'],
        sampleValue: '1000',
        description: 'Unit selling rate before tax.',
        blankNote: 'Mandatory.',
        colWidth: 14,
      },
      {
        key: 'discount',
        label: 'Discount',
        required: false,
        dataType: 'number',
        aliases: ['discount', 'disc', 'discount amount'],
        sampleValue: '0',
        description: 'Line discount amount in INR.',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'taxableAmount',
        label: 'Taxable Amount',
        required: false,
        dataType: 'number',
        aliases: ['taxable amount', 'taxable value', 'net amount'],
        sampleValue: '5000',
        description: '(Quantity × Rate) - Discount.',
        blankNote: 'Auto-computed if blank.',
        colWidth: 16,
      },
      {
        key: 'gstRate',
        label: 'GST Rate',
        required: false,
        dataType: 'enum',
        enumValues: ['0', '3', '5', '12', '18', '28'],
        aliases: ['gst rate', 'tax %', 'gst %', 'tax rate'],
        sampleValue: '18',
        description: 'Applicable GST slab %.',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'cgst',
        label: 'CGST',
        required: false,
        dataType: 'number',
        aliases: ['cgst', 'cgst amount'],
        sampleValue: '450',
        description: 'Central GST amount (intra-state).',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'sgst',
        label: 'SGST',
        required: false,
        dataType: 'number',
        aliases: ['sgst', 'sgst amount', 'utgst'],
        sampleValue: '450',
        description: 'State GST amount (intra-state).',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'igst',
        label: 'IGST',
        required: false,
        dataType: 'number',
        aliases: ['igst', 'igst amount'],
        sampleValue: '0',
        description: 'Integrated GST amount (inter-state).',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'invoiceTotal',
        label: 'Invoice Total',
        required: true,
        dataType: 'number',
        aliases: ['invoice total', 'grand total', 'bill total', 'total amount', 'total'],
        sampleValue: '5900',
        description: 'Final line/invoice total including GST.',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'amountPaid',
        label: 'Amount Paid',
        required: false,
        dataType: 'number',
        aliases: ['amount paid', 'received', 'paid amount', 'amount received'],
        sampleValue: '5900',
        description: 'Amount already received against this invoice.',
        blankNote: 'Defaults to 0.',
        colWidth: 15,
      },
      {
        key: 'paymentMode',
        label: 'Payment Mode',
        required: false,
        dataType: 'enum',
        enumValues: ['cash', 'upi', 'card', 'bank_transfer', 'credit'],
        aliases: ['payment mode', 'payment method', 'mode'],
        sampleValue: 'upi',
        description: 'Payment method used.',
        blankNote: 'Defaults to cash or credit.',
        colWidth: 15,
      },
      {
        key: 'paymentDate',
        label: 'Payment Date',
        required: false,
        dataType: 'date',
        aliases: ['payment date', 'paid date', 'receipt date'],
        sampleValue: '2026-03-18',
        description: 'Date payment was received (YYYY-MM-DD).',
        blankNote: 'Optional.',
        colWidth: 15,
      },
      {
        key: 'outstandingAmount',
        label: 'Outstanding Amount',
        required: false,
        dataType: 'number',
        aliases: ['outstanding amount', 'balance due', 'due amount', 'pending'],
        sampleValue: '0',
        description: 'Remaining unpaid balance.',
        blankNote: 'Auto-calculated as Invoice Total - Amount Paid.',
        colWidth: 18,
      },
      {
        key: 'invoiceStatus',
        label: 'Invoice Status',
        required: false,
        dataType: 'enum',
        enumValues: ['paid', 'partially_paid', 'pending', 'cancelled'],
        aliases: ['invoice status', 'payment status', 'status'],
        sampleValue: 'paid',
        description: 'Payment settlement status.',
        blankNote: 'Auto-derived from paid vs total.',
        colWidth: 16,
      },
      {
        key: 'dueDate',
        label: 'Due Date',
        required: false,
        dataType: 'date',
        aliases: ['due date', 'payment due date'],
        sampleValue: '2026-04-02',
        description: 'Payment due date (YYYY-MM-DD).',
        blankNote: 'Defaults to Invoice Date.',
        colWidth: 15,
      },
      {
        key: 'notes',
        label: 'Notes',
        required: false,
        dataType: 'string',
        aliases: ['notes', 'narration', 'remarks'],
        sampleValue: 'Historical FY 2025-26 bill',
        description: 'Optional narration or reference.',
        blankNote: 'Optional.',
        colWidth: 24,
      },
    ],
  },
  {
    id: 'purchase_bills',
    name: 'Previous Purchase Bills',
    shortName: 'Purchase Bills',
    templateFileName: 'VYAPARRISE_Purchase_Invoice_Import_Template',
    description: 'Import historical supplier purchase bills strictly assigned to the correct company branch.',
    group: 'historical_bills',
    branchScoped: true,
    supportsGroupingByInvoice: true,
    targetAppView: 'purchases',
    extraInstructions: [
      'Original Supplier Invoice Number and Purchase Date are strictly preserved.',
      'Branch Code is MANDATORY so every purchase bill and its stock ledger entries are posted to the exact branch.',
      'Multiple product rows sharing the same Purchase Reference / Supplier Invoice Number are grouped into one Purchase Bill.',
    ],
    fields: [
      {
        key: 'purchaseRef',
        label: 'Purchase Reference',
        required: true,
        dataType: 'string',
        aliases: ['purchase reference', 'purchase no', 'voucher no', 'po no'],
        sampleValue: 'PUR-2025-0198',
        description: 'Internal purchase bill reference number.',
        blankNote: 'Mandatory.',
        colWidth: 18,
      },
      {
        key: 'supplierInvoiceNo',
        label: 'Supplier Invoice Number',
        required: true,
        dataType: 'string',
        aliases: ['supplier invoice number', 'supplier invoice no', 'vendor bill no', 'bill no'],
        sampleValue: 'BWD/25-26/8821',
        description: 'Original tax invoice number issued by supplier.',
        blankNote: 'Mandatory.',
        colWidth: 22,
      },
      {
        key: 'purchaseDate',
        label: 'Purchase Date',
        required: true,
        dataType: 'date',
        aliases: ['purchase date', 'bill date', 'invoice date', 'date'],
        sampleValue: '2026-03-10',
        description: 'Original supplier invoice date (YYYY-MM-DD).',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'supplierName',
        label: 'Supplier Name',
        required: true,
        dataType: 'string',
        aliases: ['supplier name', 'vendor name', 'party name', 'supplier'],
        sampleValue: 'Bharat Wholesale Distributors',
        description: 'Supplier business name.',
        blankNote: 'Mandatory.',
        colWidth: 26,
      },
      {
        key: 'supplierGstin',
        label: 'Supplier GSTIN',
        required: false,
        dataType: 'gstin',
        aliases: ['supplier gstin', 'vendor gstin', 'gstin', 'gstin/uin'],
        sampleValue: '09AABCB2211K1Z8',
        description: '15-char supplier GSTIN.',
        blankNote: 'Leave blank if unregistered.',
        colWidth: 20,
      },
      {
        key: 'productSku',
        label: 'Product SKU',
        required: false,
        dataType: 'string',
        aliases: ['product sku', 'sku', 'item code'],
        sampleValue: 'ELEC-CHG-25W',
        description: 'Product SKU.',
        blankNote: 'Optional if Product Name is filled.',
        colWidth: 16,
      },
      {
        key: 'productName',
        label: 'Product Name',
        required: true,
        dataType: 'string',
        aliases: ['product name', 'item', 'item name'],
        sampleValue: 'Samsung 25W USB-C Fast Charger',
        description: 'Purchased product name.',
        blankNote: 'Mandatory.',
        colWidth: 26,
      },
      {
        key: 'hsn',
        label: 'HSN',
        required: false,
        dataType: 'string',
        aliases: ['hsn', 'hsn code'],
        sampleValue: '8504',
        description: 'HSN code.',
        blankNote: 'Optional.',
        colWidth: 12,
      },
      {
        key: 'quantity',
        label: 'Quantity',
        required: true,
        dataType: 'number',
        aliases: ['quantity', 'qty'],
        sampleValue: '20',
        description: 'Purchased quantity (> 0).',
        blankNote: 'Mandatory.',
        colWidth: 12,
      },
      {
        key: 'purchaseRate',
        label: 'Purchase Rate',
        required: true,
        dataType: 'number',
        aliases: ['purchase rate', 'rate', 'cost', 'unit price'],
        sampleValue: '750',
        description: 'Unit purchase rate before tax.',
        blankNote: 'Mandatory.',
        colWidth: 15,
      },
      {
        key: 'discount',
        label: 'Discount',
        required: false,
        dataType: 'number',
        aliases: ['discount', 'disc'],
        sampleValue: '0',
        description: 'Line discount in INR.',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'taxableAmount',
        label: 'Taxable Amount',
        required: false,
        dataType: 'number',
        aliases: ['taxable amount', 'taxable value'],
        sampleValue: '15000',
        description: '(Qty × Purchase Rate) - Discount.',
        blankNote: 'Auto-calculated if blank.',
        colWidth: 16,
      },
      {
        key: 'gstRate',
        label: 'GST Rate',
        required: false,
        dataType: 'enum',
        enumValues: ['0', '3', '5', '12', '18', '28'],
        aliases: ['gst rate', 'tax %', 'gst %'],
        sampleValue: '18',
        description: 'GST % slab.',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'cgst',
        label: 'CGST',
        required: false,
        dataType: 'number',
        aliases: ['cgst', 'cgst amount'],
        sampleValue: '1350',
        description: 'CGST amount.',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'sgst',
        label: 'SGST',
        required: false,
        dataType: 'number',
        aliases: ['sgst', 'sgst amount'],
        sampleValue: '1350',
        description: 'SGST amount.',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'igst',
        label: 'IGST',
        required: false,
        dataType: 'number',
        aliases: ['igst', 'igst amount'],
        sampleValue: '0',
        description: 'IGST amount.',
        blankNote: 'Defaults to 0.',
        colWidth: 12,
      },
      {
        key: 'invoiceTotal',
        label: 'Invoice Total',
        required: true,
        dataType: 'number',
        aliases: ['invoice total', 'grand total', 'bill total', 'total'],
        sampleValue: '17700',
        description: 'Final bill total including GST.',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'amountPaid',
        label: 'Amount Paid',
        required: false,
        dataType: 'number',
        aliases: ['amount paid', 'paid'],
        sampleValue: '10000',
        description: 'Amount already paid to supplier.',
        blankNote: 'Defaults to 0.',
        colWidth: 14,
      },
      {
        key: 'outstandingAmount',
        label: 'Outstanding Amount',
        required: false,
        dataType: 'number',
        aliases: ['outstanding amount', 'balance due', 'payable'],
        sampleValue: '7700',
        description: 'Remaining payable balance.',
        blankNote: 'Auto-calculated if blank.',
        colWidth: 18,
      },
      {
        key: 'paymentStatus',
        label: 'Payment Status',
        required: false,
        dataType: 'enum',
        enumValues: ['paid', 'partially_paid', 'pending'],
        aliases: ['payment status', 'status'],
        sampleValue: 'partially_paid',
        description: 'Settlement status.',
        blankNote: 'Auto-derived if blank.',
        colWidth: 16,
      },
      {
        key: 'dueDate',
        label: 'Due Date',
        required: false,
        dataType: 'date',
        aliases: ['due date'],
        sampleValue: '2026-04-09',
        description: 'Supplier payment due date (YYYY-MM-DD).',
        blankNote: 'Optional.',
        colWidth: 15,
      },
      {
        key: 'branchCode',
        label: 'Branch Code',
        required: true,
        dataType: 'branch_code',
        aliases: ['branch code', 'branch', 'warehouse'],
        sampleValue: 'KAN-001',
        description: 'Branch Code receiving this purchase bill & stock.',
        blankNote: 'Mandatory. Must match an existing Branch Code.',
        colWidth: 16,
      },
    ],
  },
  {
    id: 'opening_cash_bank',
    name: 'Opening Cash & Bank Balances',
    shortName: 'Cash & Bank',
    templateFileName: 'VYAPARRISE_Opening_Cash_Bank_Template',
    description: 'Import starting Cash-in-Hand and Bank Account balances with Debit/Credit nature as on cut-off date.',
    group: 'opening_balances',
    branchScoped: false,
    targetAppView: 'reports',
    extraInstructions: [
      'Specify Account Type as Cash, Bank, Overdraft, or UPI Wallet.',
      'Positive cash and bank balances normally have Debit nature; bank overdrafts have Credit nature.',
      'Balance As On Date must be in YYYY-MM-DD format.',
    ],
    fields: [
      {
        key: 'accountName',
        label: 'Account Name',
        required: true,
        dataType: 'string',
        aliases: ['account name', 'cash account', 'bank account', 'ledger name', 'name'],
        sampleValue: 'HDFC Current Account - Main',
        description: 'Name of the cash register or bank account.',
        blankNote: 'Mandatory.',
        colWidth: 28,
      },
      {
        key: 'accountType',
        label: 'Account Type',
        required: true,
        dataType: 'enum',
        enumValues: ['Cash', 'Bank', 'Overdraft', 'Wallet'],
        aliases: ['account type', 'type', 'category'],
        sampleValue: 'Bank',
        description: 'Account classification (Cash, Bank, Overdraft, Wallet).',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'openingBalance',
        label: 'Opening Balance',
        required: true,
        dataType: 'number',
        aliases: ['opening balance', 'balance', 'amount'],
        sampleValue: '245000',
        description: 'Closing balance as on cut-off date (INR).',
        blankNote: 'Mandatory (>= 0).',
        colWidth: 18,
      },
      {
        key: 'nature',
        label: 'Debit/Credit Nature',
        required: true,
        dataType: 'enum',
        enumValues: ['Debit', 'Credit'],
        aliases: ['debit/credit nature', 'nature', 'dr/cr', 'balance type'],
        sampleValue: 'Debit',
        description: 'Debit for assets (Cash/Bank), Credit for Overdraft.',
        blankNote: 'Mandatory.',
        colWidth: 20,
      },
      {
        key: 'asOnDate',
        label: 'Balance As On Date',
        required: true,
        dataType: 'date',
        aliases: ['balance as on date', 'as on date', 'date'],
        sampleValue: '2026-04-01',
        description: 'Cut-off date (YYYY-MM-DD).',
        blankNote: 'Mandatory.',
        colWidth: 18,
      },
      {
        key: 'notes',
        label: 'Notes',
        required: false,
        dataType: 'string',
        aliases: ['notes', 'remarks', 'account no'],
        sampleValue: 'A/C ending 8821 reconciled with bank statement',
        description: 'Bank statement or audit remarks.',
        blankNote: 'Optional.',
        colWidth: 32,
      },
    ],
  },
  {
    id: 'expenses',
    name: 'Previous Expenses',
    shortName: 'Expenses',
    templateFileName: 'VYAPARRISE_Expense_Import_Template',
    description: 'Import historical operating expenses (Rent, Electricity, Salary, Transport, Marketing) with GST details.',
    group: 'historical_bills',
    branchScoped: false,
    targetAppView: 'expenses',
    extraInstructions: [
      'Accepted Expense Categories: Rent, Electricity, Internet, Salary, Transport, Packaging, Marketing, Maintenance, Purchases, Other.',
      'Expense Date must be in YYYY-MM-DD format.',
    ],
    fields: [
      {
        key: 'expenseDate',
        label: 'Expense Date',
        required: true,
        dataType: 'date',
        aliases: ['expense date', 'date', 'voucher date'],
        sampleValue: '2026-03-05',
        description: 'Date expense was incurred (YYYY-MM-DD).',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'category',
        label: 'Expense Category',
        required: true,
        dataType: 'enum',
        enumValues: [
          'Rent',
          'Electricity',
          'Internet',
          'Salary',
          'Transport',
          'Packaging',
          'Marketing',
          'Maintenance',
          'Purchases',
          'Other',
        ],
        aliases: ['expense category', 'category', 'head', 'ledger'],
        sampleValue: 'Rent',
        description: 'Operating expense category.',
        blankNote: 'Mandatory.',
        colWidth: 18,
      },
      {
        key: 'description',
        label: 'Description',
        required: true,
        dataType: 'string',
        aliases: ['description', 'title', 'particulars', 'expense title'],
        sampleValue: 'Showroom Monthly Rent - March 2026',
        description: 'Short description of the expense.',
        blankNote: 'Mandatory.',
        colWidth: 32,
      },
      {
        key: 'amount',
        label: 'Amount',
        required: true,
        dataType: 'number',
        aliases: ['amount', 'total', 'expense amount'],
        sampleValue: '25000',
        description: 'Total expense amount in INR.',
        blankNote: 'Mandatory (> 0).',
        colWidth: 14,
      },
      {
        key: 'gstAmount',
        label: 'GST Amount',
        required: false,
        dataType: 'number',
        aliases: ['gst amount', 'gst', 'tax amount'],
        sampleValue: '0',
        description: 'GST component if input credit applies.',
        blankNote: 'Defaults to 0.',
        colWidth: 14,
      },
      {
        key: 'paymentMode',
        label: 'Payment Mode',
        required: false,
        dataType: 'enum',
        enumValues: ['cash', 'upi', 'card', 'bank_transfer', 'other'],
        aliases: ['payment mode', 'mode', 'payment method'],
        sampleValue: 'bank_transfer',
        description: 'How the expense was paid.',
        blankNote: 'Defaults to cash.',
        colWidth: 16,
      },
      {
        key: 'referenceNo',
        label: 'Reference Number',
        required: false,
        dataType: 'string',
        aliases: ['reference number', 'ref no', 'utr', 'voucher no'],
        sampleValue: 'NEFT2603059912',
        description: 'Bank UTR, cheque, or voucher number.',
        blankNote: 'Optional.',
        colWidth: 18,
      },
      {
        key: 'notes',
        label: 'Notes',
        required: false,
        dataType: 'string',
        aliases: ['notes', 'remarks'],
        sampleValue: 'Paid to landlord via NEFT',
        description: 'Additional remarks.',
        blankNote: 'Optional.',
        colWidth: 26,
      },
    ],
  },
  {
    id: 'customer_outstanding',
    name: 'Customer Outstanding',
    shortName: 'Cust. Outstanding',
    templateFileName: 'VYAPARRISE_Customer_Outstanding_Template',
    description: 'Import bill-wise or lump-sum opening customer receivables (Udhaar) without generating new sales invoices.',
    group: 'opening_balances',
    branchScoped: false,
    targetAppView: 'khata',
    extraInstructions: [
      'Customer Outstanding entries post to the Customer Opening Ledger (Khata) — they do NOT create new GST sales invoices.',
      'Do not import the same unpaid invoices here if you already imported them via Previous Sales Bills.',
    ],
    fields: [
      {
        key: 'customerName',
        label: 'Customer Name',
        required: true,
        dataType: 'string',
        aliases: ['customer name', 'party name', 'customer', 'name'],
        sampleValue: 'Sharma Traders',
        description: 'Name of customer owing balance.',
        blankNote: 'Mandatory.',
        colWidth: 26,
      },
      {
        key: 'invoiceRef',
        label: 'Invoice Reference',
        required: false,
        dataType: 'string',
        aliases: ['invoice reference', 'invoice no', 'bill no', 'ref no'],
        sampleValue: 'OLD-INV-2025-991',
        description: 'Reference of original unpaid invoice.',
        blankNote: 'Optional for lump-sum opening balance.',
        colWidth: 20,
      },
      {
        key: 'originalInvoiceDate',
        label: 'Original Invoice Date',
        required: false,
        dataType: 'date',
        aliases: ['original invoice date', 'invoice date', 'bill date'],
        sampleValue: '2026-02-20',
        description: 'Date of original invoice (YYYY-MM-DD).',
        blankNote: 'Optional.',
        colWidth: 20,
      },
      {
        key: 'dueDate',
        label: 'Due Date',
        required: false,
        dataType: 'date',
        aliases: ['due date'],
        sampleValue: '2026-03-22',
        description: 'Payment due date (YYYY-MM-DD).',
        blankNote: 'Optional.',
        colWidth: 16,
      },
      {
        key: 'totalAmount',
        label: 'Total Amount',
        required: true,
        dataType: 'number',
        aliases: ['total amount', 'bill amount', 'invoice amount'],
        sampleValue: '25000',
        description: 'Original billed amount (INR).',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'amountReceived',
        label: 'Amount Received',
        required: false,
        dataType: 'number',
        aliases: ['amount received', 'paid', 'received'],
        sampleValue: '10000',
        description: 'Partial amount already received before cut-off.',
        blankNote: 'Defaults to 0.',
        colWidth: 16,
      },
      {
        key: 'outstandingAmount',
        label: 'Outstanding Amount',
        required: true,
        dataType: 'number',
        aliases: ['outstanding amount', 'pending amount', 'balance due', 'receivable'],
        sampleValue: '15000',
        description: 'Net receivable balance as on cut-off date.',
        blankNote: 'Mandatory (> 0).',
        colWidth: 20,
      },
      {
        key: 'openingBalanceDate',
        label: 'Opening Balance Date',
        required: true,
        dataType: 'date',
        aliases: ['opening balance date', 'as on date', 'cut off date'],
        sampleValue: '2026-04-01',
        description: 'Cut-off date (YYYY-MM-DD).',
        blankNote: 'Mandatory.',
        colWidth: 20,
      },
    ],
  },
  {
    id: 'supplier_outstanding',
    name: 'Supplier Outstanding',
    shortName: 'Supp. Outstanding',
    templateFileName: 'VYAPARRISE_Supplier_Outstanding_Template',
    description: 'Import bill-wise or lump-sum opening supplier payables without creating duplicate purchase bills.',
    group: 'opening_balances',
    branchScoped: false,
    targetAppView: 'khata',
    extraInstructions: [
      'Supplier Outstanding entries post directly to the Supplier Opening Payable Ledger — they do NOT create new purchase bills or alter stock.',
      'Do not import the same unpaid supplier bills here if you already imported them via Previous Purchase Bills.',
    ],
    fields: [
      {
        key: 'supplierName',
        label: 'Supplier Name',
        required: true,
        dataType: 'string',
        aliases: ['supplier name', 'vendor name', 'party name', 'supplier'],
        sampleValue: 'Bharat Wholesale Distributors',
        description: 'Name of supplier to whom amount is payable.',
        blankNote: 'Mandatory.',
        colWidth: 28,
      },
      {
        key: 'supplierInvoiceNo',
        label: 'Supplier Invoice Number',
        required: false,
        dataType: 'string',
        aliases: ['supplier invoice number', 'invoice no', 'bill no', 'ref no'],
        sampleValue: 'BWD/25-26/7710',
        description: 'Original supplier invoice reference.',
        blankNote: 'Optional for lump-sum payable.',
        colWidth: 22,
      },
      {
        key: 'invoiceDate',
        label: 'Invoice Date',
        required: false,
        dataType: 'date',
        aliases: ['invoice date', 'bill date'],
        sampleValue: '2026-02-15',
        description: 'Original supplier bill date (YYYY-MM-DD).',
        blankNote: 'Optional.',
        colWidth: 16,
      },
      {
        key: 'dueDate',
        label: 'Due Date',
        required: false,
        dataType: 'date',
        aliases: ['due date'],
        sampleValue: '2026-03-17',
        description: 'Payment due date (YYYY-MM-DD).',
        blankNote: 'Optional.',
        colWidth: 16,
      },
      {
        key: 'totalAmount',
        label: 'Total Amount',
        required: true,
        dataType: 'number',
        aliases: ['total amount', 'bill amount', 'invoice amount'],
        sampleValue: '40000',
        description: 'Original supplier bill amount.',
        blankNote: 'Mandatory.',
        colWidth: 16,
      },
      {
        key: 'amountPaid',
        label: 'Amount Paid',
        required: false,
        dataType: 'number',
        aliases: ['amount paid', 'paid'],
        sampleValue: '15000',
        description: 'Partial payment already made.',
        blankNote: 'Defaults to 0.',
        colWidth: 15,
      },
      {
        key: 'outstandingAmount',
        label: 'Outstanding Amount',
        required: true,
        dataType: 'number',
        aliases: ['outstanding amount', 'payable', 'balance due', 'pending'],
        sampleValue: '25000',
        description: 'Net payable balance as on cut-off date.',
        blankNote: 'Mandatory (> 0).',
        colWidth: 20,
      },
      {
        key: 'openingBalanceDate',
        label: 'Opening Balance Date',
        required: true,
        dataType: 'date',
        aliases: ['opening balance date', 'as on date', 'cut off date'],
        sampleValue: '2026-04-01',
        description: 'Cut-off date (YYYY-MM-DD).',
        blankNote: 'Mandatory.',
        colWidth: 20,
      },
    ],
  },
];

export function getMigrationCategoryConfig(id: MigrationCategoryId): MigrationCategoryConfig {
  return MIGRATION_CATEGORIES.find((c) => c.id === id) || MIGRATION_CATEGORIES[0];
}

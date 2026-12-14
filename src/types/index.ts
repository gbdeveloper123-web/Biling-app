export type BusinessType = 'retailer' | 'restaurant' | 'wholesaler' | 'service' | 'distributor' | 'manufacturer';

export type BarcodeFormat = 'CODE128' | 'EAN13' | 'EAN8' | 'UPCA' | 'CODE39' | 'QR';

export type BarcodeActionType =
  | 'generated'
  | 'assigned'
  | 'regenerated'
  | 'deactivated'
  | 'printed'
  | 'scanned_new';

export interface BarcodeHistoryEntry {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  sku: string;
  barcodeValue: string;
  barcodeFormat: BarcodeFormat;
  action: BarcodeActionType;
  createdBy: string;
  createdAt: string;
  notes?: string;
}

export type ThemeMode = 'light' | 'dark' | 'auto';

export type SubscriptionTier = 'free' | 'starter' | 'basic' | 'business' | 'pro' | 'enterprise';

export interface BankDetails {
  bankName: string;
  accountNo: string;
  ifsc: string;
  branch: string;
  accountHolder?: string;
}

export type InvoiceTemplateId =
  | 'template_1' // Modern Business (Free)
  | 'template_2' // Elegant Corporate (Free)
  | 'template_3' // Premium Retail (Free)
  | 'template_4' // Signature Pro (₹8/mo)
  | 'template_5' // Executive Luxe (₹15/mo)
  | 'template_6' // Royal Signature (₹30/mo)
  | 'template_7' // Blue Horizon (₹8/mo)
  | 'template_8' // Emerald Edge (₹8/mo)
  | 'template_9' // Terra Modern (₹8/mo)
  | 'template_10' // Teal Matrix (₹8/mo)
  | 'template_11' // Slate Pro (₹8/mo)
  | 'template_12' // Burgundy Elite (₹15/mo)
  | 'template_13' // Copper Prestige (₹15/mo)
  | 'template_14' // Royal Blue (₹15/mo)
  | 'template_15' // Sage Signature (₹15/mo)
  | 'template_16' // Monochrome Luxe (₹15/mo)
  | 'template_17' // Imperial Emerald (₹30/mo)
  | 'template_18' // Platinum Signature (₹30/mo)
  | 'template_19' // Royal Heritage (₹30/mo)
  | 'template_20' // Obsidian Royale (₹30/mo)
  | 'template_21' // Sapphire Signature (₹30/mo)
  | 'standard'
  | 'modern'
  | 'minimal';

export type TemplateCollectionTier = 'free' | 'professional' | 'executive' | 'luxury';

export interface TemplatePricingConfig {
  id: InvoiceTemplateId;
  name: string;
  subtitle: string;
  isFree: boolean;
  monthlyPrice: number; // e.g. 0, 8, 15, 30
  collectionTier: TemplateCollectionTier;
  accentColor: string;
  secondaryColor?: string;
  description: string;
  features: string[];
  active: boolean;
  badge?: string;
}

export interface TemplateSubscriptionRecord {
  templateId: InvoiceTemplateId;
  templateName: string;
  active: boolean;
  startedAt: string;
  renewsAt: string;
  pricePaid: number;
  status: 'active' | 'expired' | 'grace_period';
}

export interface TemplatePaymentEntry {
  id: string;
  templateId: InvoiceTemplateId;
  templateName: string;
  amount: number;
  paymentDate: string;
  renewsAt: string;
  status: 'success' | 'failed';
  paymentMethod: string;
  transactionRef: string;
}

export interface InvoiceSettings {
  invoicePrefix: string;
  startingNumber: number;
  terms: string;
  footerNotes: string;
  showLogo: boolean;
  logoSize?: 'small' | 'medium' | 'large';
  logoPosition?: 'left' | 'center' | 'right';
  showWebsite?: boolean;
  showEmail?: boolean;
  showPhone?: boolean;
  showBankDetails: boolean;
  showUpiQr: boolean;
  showSignature?: boolean;
  signatureTitle?: string;
  signatureImage?: string;
  authorizedSignatoryName?: string;
  showTerms?: boolean;
  showPaymentStatus?: boolean;
  showFooterMessage?: boolean;
  pdfGenerationEnabled?: boolean; // When false, PDF generation is paused
  themeColor: string;
  template: InvoiceTemplateId;
  showPoweredBy?: boolean;
  showAmountInWords?: boolean;
  showHsn?: boolean;
  tagline?: string;
  taxMode?: 'exclusive' | 'inclusive'; // Tax-exclusive (default) or Tax-inclusive
  roundOffEnabled?: boolean;
  showDecimals?: boolean;
  printAfterSaving?: boolean;
  autoPrintOnSave?: boolean;
  showDeliveryThrough?: boolean; // Controls whether "Delivery Through" is shown on customer retail invoices/PDF/print without deleting record
}

export type DiscountMode = 'fixed' | 'percentage';

export interface TaxBreakdownItem {
  gstRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
}

export interface SmtpSettings {
  enabled: boolean;
  host: string;
  port: number;
  email: string;
  appPassword: string;
  senderName: string;
  secure: boolean;
}

export interface ActiveAddOnRecord {
  id: string;
  addonId:
    | 'additional_products_addon'
    | 'ai_assistant_addon'
    | 'additional_staff_addon'
    | 'whatsapp_messaging_addon'
    | string;
  addonType?:
    | 'products_addon'
    | 'ai_addon'
    | 'staff_addon'
    | 'whatsapp_addon'
    | 'invoice_template'
    | string;
  itemType?: string;
  name: string;
  category:
    | 'additional_products'
    | 'ai_assistant'
    | 'additional_staff'
    | 'whatsapp_messaging'
    | 'invoice_template';
  unitPrice: number; // ₹50 for products, ₹50 for AI, ₹79 for staff, ₹99 for WhatsApp
  quantity: number; // whole integer >= 1
  entitlementPerUnit: number; // 2000 for products, 200 for AI, 1 for staff, 300 for WhatsApp
  entitlementUnitLabel: string; // 'additional products' | 'additional requests' | 'additional staff' | 'automatic WhatsApp messages/month'
  totalEntitlement: number; // quantity * entitlementPerUnit
  usedEntitlement?: number; // messages/requests used in current billing cycle
  remainingEntitlement?: number; // remaining allowance
  basePlanDependent?: boolean; // true: requires active base subscription
  pausedDueToBasePlanExpiry?: boolean;
  totalPrice: number; // quantity * unitPrice
  totalMonthlyPrice: number; // quantity * unitPrice
  monthlyAmount?: number;
  billingPeriod: 'monthly' | 'yearly';
  paymentStatus: 'paid' | 'pending' | 'failed' | 'refunded';
  status: 'active' | 'pending' | 'expired' | 'cancelled';
  purchaseDate: string;
  startedAt: string; // activation date
  activationDate: string; // alias for startedAt
  activatedAt?: string;
  renewsAt: string; // next renewal date
  nextRenewalDate: string; // alias for renewsAt
  expiresAt?: string;
  allowanceGranted?: number; // alias for totalEntitlement
  transactionRef?: string;
}

export interface SubscriptionPaymentEntry {
  id: string;
  paymentId?: string;
  orderNumber?: string;
  invoiceNumber?: string;
  invoiceRef?: string;
  description: string;
  itemName?: string;
  type?: string;
  itemType:
    | 'subscription_plan'
    | 'products_addon'
    | 'ai_addon'
    | 'staff_addon'
    | 'whatsapp_addon'
    | 'invoice_template'
    | 'bundle'
    | 'plan'
    | 'addon';
  billingPeriod: 'monthly' | 'yearly' | 'one_time';
  quantity?: number;
  amount: number;
  taxAmount: number;
  totalAmount?: number;
  totalPaid?: number;
  status: 'successful' | 'success' | 'paid' | 'pending' | 'failed' | 'refunded' | 'cancelled' | 'expired';
  paymentMethod: string;
  transactionRef: string;
  transactionId?: string;
  paidAt?: string;
  date?: string;
  renewsAt?: string;
}

export interface Business {
  id: string;
  name: string;
  tagline: string;
  logo?: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  stateCode: string; // e.g. "27" for Maharashtra
  pinCode: string;
  gstin?: string;
  pan?: string;
  udyam?: string;
  website?: string;
  signatureImage?: string;
  authorizedSignatoryName?: string;
  businessType: BusinessType;
  bankDetails: BankDetails;
  upiId?: string;
  invoiceSettings: InvoiceSettings;
  smtpSettings?: SmtpSettings;
  plan: SubscriptionTier;
  billingCycle?: 'monthly' | 'yearly';
  subscriptionStatus?: 'active' | 'trial' | 'payment_pending' | 'failed' | 'expired' | 'cancelled' | 'renewal_due';
  subscriptionStartedAt?: string;
  subscriptionRenewsAt?: string;
  subscriptionExpiresAt?: string;
  isFreeTrial?: boolean;
  trialStatus?: 'active' | 'expired' | 'converted' | 'none';
  trialStartDate?: string;
  trialEndDate?: string;
  trialDaysRemaining?: number;
  subscriptionAmountPaid?: number;
  lastAmountPaid?: number;
  activeAddOns?: ActiveAddOnRecord[];
  subscriptionPaymentHistory?: SubscriptionPaymentEntry[];
  additionalProductUnits?: number; // purchased units (each unit = 2,000 products)
  additionalProductsAllowance?: number; // additionalProductUnits * 2000
  additionalProductsLimit?: number; // alias for additionalProductsAllowance
  aiAddonUnits?: number; // purchased units (each unit = 200 requests)
  additionalAiAddonUnits?: number; // alias for aiAddonUnits
  aiAddonRequestsAllowance?: number; // aiAddonUnits * 200
  additionalAiRequestsLimit?: number; // alias for aiAddonRequestsAllowance
  additionalStaffSeats?: number; // purchased units (each unit = 1 staff member)
  additionalPaidStaffCount?: number; // alias for additionalStaffSeats
  whatsappAddonUnits?: number; // purchased units (each unit = 300 messages/month)
  whatsappAddonMessagesAllowance?: number; // whatsappAddonUnits * 300
  whatsappMessagesSentToday?: number;
  whatsappMessagesSentThisMonth?: number;
  branchesCount?: number;
  aiRequestsUsedThisMonth?: number;
  aiUsageMonthKey?: string;
  templateSubscriptions?: Record<string, TemplateSubscriptionRecord>;
  templatePaymentHistory?: TemplatePaymentEntry[];
  createdAt: string;
  currency: string; // '₹'

  // GST Registration, Composition & Non-GST Compliance Profile
  gstRegistrationType?: 'regular' | 'composition' | 'unregistered';
  legalBusinessName?: string;
  tradeName?: string;
  businessState?: string;
  businessAddress?: string;
  principalPlaceOfBusiness?: string;
  registrationEffectiveDate?: string;
  registrationVerificationStatus?:
    | 'verified'
    | 'format_valid_pending_verification'
    | 'unregistered_declared'
    | 'pending_ca_review';
  gstCertificateUrl?: string;
  taxFilingFrequency?: 'monthly' | 'quarterly_qrmp' | 'cmp08_quarterly' | 'not_applicable';
  compositionStatus?: 'active' | 'not_applicable' | 'opted_out';
  compositionRate?: number; // e.g., 1%, 5%, 6%
  compositionDeclarationAccepted?: boolean;
  unregisteredDeclarationAccepted?: boolean;
  gstProfileUpdatedAt?: string;
  gstProfileUpdatedBy?: string;
  gstProfileHistory?: Array<{
    id: string;
    businessId: string;
    previousType: 'regular' | 'composition' | 'unregistered';
    newType: 'regular' | 'composition' | 'unregistered';
    previousGstin?: string;
    newGstin?: string;
    effectiveDate: string;
    reason: string;
    changedByStaffId: string;
    changedByName: string;
    changedByRole: string;
    timestamp: string;
    verificationStatus: string;
  }>;

  // Assisted New GST Registration Application (For Non-GST / Unregistered Businesses — ₹1,000 Fee)
  gstRegistrationApplication?: {
    applicationId: string;
    status: 'submitted' | 'under_ca_verification' | 'arn_generated' | 'approved';
    targetScheme: 'regular' | 'composition';
    registrationFee: number; // ₹1,000
    paymentStatus: 'paid' | 'in_cart' | 'pending';
    paymentMethod?: string;
    transactionRef?: string;
    applicantName: string;
    legalBusinessName: string;
    tradeName: string;
    pan: string;
    phone: string;
    email: string;
    stateCode: string;
    stateName: string;
    address: string;
    pinCode: string;
    constitutionOfBusiness: string;
    submittedAt: string;
  };

  // Account Deletion with 30-Day No-Login Grace Period (Permanent delete if no login within 30 days)
  accountDeletionState?: {
    status: 'active' | 'scheduled_for_deletion' | 'permanently_deleted';
    requestedAt: string;
    scheduledPermanentDeletionAt: string; // +30 days from requestedAt if no login occurs
    lastActivityAt: string;
    lastLoginAt?: string;
    reason: string;
    feedback?: string;
    requestedBy: string;
    cancelledAt?: string;
  };

  // Subscription Expiry 7-Day Read-Only Access Window
  subscriptionReadOnlyEndsAt?: string; // +7 days after subscriptionExpiresAt / subscriptionRenewsAt

  // Business Data Migration & Opening Balances Metadata
  migrationPreference?: 'import_data' | 'opening_balances' | 'start_fresh' | 'skipped';
  openingBalancesCutOffDate?: string;
}

export interface ProductVariant {
  id: string;
  name: string; // e.g. "Size: L, Color: Navy"
  sku: string;
  price: number;
  stock: number;
}

export type ProductStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'inactive';

export interface ProductSupplierHistory {
  supplierId: string;
  supplierName: string;
  supplierSku?: string;
  purchasePrice?: number;
  lastPurchaseDate?: string;
  isPrimary?: boolean;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  barcode: string;
  barcodeFormat?: BarcodeFormat;
  barcodeStatus?: 'active' | 'inactive';
  barcodeCreatedAt?: string;
  isInternalBarcode?: boolean;
  category: string;
  subcategory?: string;
  brand?: string;
  unit: string; // PCS, KG, BOX, MTR, LTR, PKT, SET
  purchasePrice: number;
  sellingPrice: number;
  mrp: number;
  stock: number;
  openingStock: number;
  minStockLevel: number;
  gstRate: number; // 0, 3, 5, 12, 18, 28
  hsnCode: string;
  supplyNature?: 'goods' | 'services';
  taxCategory?: 'taxable' | 'exempt' | 'nil_rated' | 'zero_rated' | 'non_gst';
  isHandicraft?: boolean;
  supplierId?: string;
  supplierName?: string;
  supplierSku?: string;
  lastPurchasePrice?: number;
  lastPurchaseDate?: string;
  supplierHistory?: ProductSupplierHistory[];
  description?: string;
  images: string[];
  batchNumber?: string;
  expiryDate?: string;
  variants?: ProductVariant[];
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  email?: string;
  gstin?: string;
  address?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  creditLimit: number;
  outstandingBalance: number; // Positive means customer owes business (Udhaar)
  totalPurchases: number;
  totalOrdersCount: number;
  lastPurchaseDate?: string;
  notes?: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  businessId: string;
  businessName: string;
  ownerName?: string;
  phone: string;
  email?: string;
  gstin?: string;
  address?: string;
  city?: string;
  state?: string;
  paymentTerms?: string; // e.g. "15 Days"
  outstandingBalance: number; // Positive means business owes supplier
  totalPurchases: number;
  createdAt: string;
}

export type InvoiceType =
  | 'tax_invoice'
  | 'bill_of_supply'
  | 'commercial_invoice'
  | 'quotation'
  | 'proforma'
  | 'estimate'
  | 'receipt';

export type PaymentStatus = 'paid' | 'partially_paid' | 'pending' | 'cancelled' | 'returned';

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'credit' | 'split';

export interface InvoiceItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  hsn: string;
  supplyNature?: 'goods' | 'services';
  taxCategory?: 'taxable' | 'exempt' | 'nil_rated' | 'zero_rated' | 'non_gst';
  quantity: number;
  unit: string;
  price: number; // Base unit selling price
  mrp: number;
  grossAmount?: number; // quantity * price
  discountMode?: DiscountMode; // 'fixed' | 'percentage'
  discountPercent: number; // Percentage value (for backwards compatibility)
  discountValue?: number; // Entered discount value (₹ or %)
  discountAmount: number; // Calculated rupee discount amount
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  total: number;
}

export interface Invoice {
  id: string;
  businessId: string;
  invoiceNo: string;
  invoiceType: InvoiceType;
  invoiceDate: string;
  dueDate: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  customerAddress?: string;
  shippingAddress?: string;
  customerStateCode?: string;
  branchId?: string;
  branchCode?: string;
  branchName?: string;
  placeOfSupplyStateCode?: string;
  placeOfSupplyStateName?: string;
  supplyType?: 'intra_state' | 'inter_state' | 'export' | 'sez';
  reverseChargeApplicable?: boolean;
  orderReference?: string;
  sellerGstProfileSnapshot?: {
    gstRegistrationType: 'regular' | 'composition' | 'unregistered';
    gstin?: string;
    legalBusinessName?: string;
    tradeName?: string;
    pan?: string;
    stateCode: string;
    stateName: string;
    compositionRate?: number;
    effectiveDate?: string;
    ruleEngineVersion?: string;
  };
  validationResult?: {
    allowed: boolean;
    ruleCode: string;
    ruleReference: string;
    taxTreatment: string;
    evaluatedAt: string;
  };
  items: InvoiceItem[];
  subtotal: number; // Gross item subtotal (sum of price * qty)
  itemDiscountTotal?: number; // Total of item-level discounts
  billDiscountMode?: DiscountMode; // 'fixed' | 'percentage'
  billDiscountValue?: number; // Entered bill-level discount rate or ₹
  billDiscountAmount?: number; // Calculated bill-level discount ₹
  couponCode?: string;
  couponDiscount?: number;
  otherCharges?: number; // Shipping, packaging, or delivery
  discount: number; // Combined total discount (items + bill + coupon)
  taxableAmount: number;
  isInterState: boolean;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  grandTotal: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  balanceDue: number;
  notes?: string;
  deliveryThrough?: string; // Saved delivery mode/transport/courier (display controlled by invoiceSettings.showDeliveryThrough)
  createdByStaffId?: string;
  createdByName?: string;
  createdAt: string;
  returnedAmount?: number;
  taxBreakdownByRate?: TaxBreakdownItem[];
  templateId?: InvoiceTemplateId;
  isHistoricalImport?: boolean;
  migrationJobId?: string;
  cloudSyncStatus?: 'local_only' | 'pending' | 'synced' | 'conflict';
  createdOffline?: boolean;
  deviceShortCode?: string;
  syncedAt?: string;
  version?: number;
}

export type QuotationStatus =
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'converted'
  | 'rejected'
  | 'expired';

export type QuotationDocumentType = 'quotation' | 'estimate' | 'proforma';

export interface Quotation {
  id: string;
  businessId: string;
  quotationNo: string;
  documentType: QuotationDocumentType;
  quotationDate: string;
  validUntil: string;
  validityDays: number;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerGstin?: string;
  customerAddress?: string;
  customerStateCode?: string;
  subject?: string;
  referenceNo?: string;
  items: InvoiceItem[];
  subtotal: number;
  itemDiscountTotal?: number;
  billDiscountMode?: DiscountMode;
  billDiscountValue?: number;
  billDiscountAmount?: number;
  otherCharges?: number;
  discount: number;
  taxableAmount: number;
  isInterState: boolean;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  grandTotal: number;
  status: QuotationStatus;
  notes?: string;
  terms?: string;
  convertedInvoiceId?: string;
  convertedInvoiceNo?: string;
  convertedAt?: string;
  createdByStaffId?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PurchaseItem {
  id: string;
  productId: string;
  productName: string;
  sku?: string;
  hsnCode?: string;
  quantity: number;
  unit: string;
  purchasePrice: number;
  grossAmount?: number;
  discountMode?: DiscountMode;
  discountValue?: number;
  discountAmount?: number;
  taxableAmount?: number;
  gstRate: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  taxAmount?: number;
  total: number;
}

export interface Purchase {
  id: string;
  businessId: string;
  companyId?: string;
  branchId?: string;
  branchNameSnapshot?: string;
  branchCodeSnapshot?: string;
  branchAddressSnapshot?: string;
  branchStateCode?: string;
  purchaseNo: string;
  supplierInvoiceNumber?: string;
  supplierId: string;
  supplierName: string;
  supplierGstin?: string;
  supplierStateCode?: string;
  isInterState?: boolean;
  date: string;
  purchaseDate?: string;
  items: PurchaseItem[];
  subtotal: number; // Gross items total
  itemDiscountTotal?: number;
  billDiscountMode?: DiscountMode;
  billDiscountValue?: number;
  billDiscountAmount?: number;
  discount?: number; // Combined discounts
  taxableAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  taxAmount: number;
  otherCharges?: number;
  roundOff?: number;
  grandTotal: number;
  paymentStatus: 'paid' | 'pending' | 'partially_paid';
  purchaseStatus?: 'received' | 'ordered' | 'cancelled' | 'completed';
  paymentMethod: PaymentMethod;
  amountPaid: number;
  balanceDue: number;
  notes?: string;
  createdBy?: string;
  createdByStaffId?: string;
  idempotencyKey?: string;
  isHistoricalImport?: boolean;
  migrationJobId?: string;
  createdAt: string;
  updatedAt?: string;
}

export type KhataType = 'credit' | 'debit' | 'payment_in' | 'payment_out';

export interface KhataEntry {
  id: string;
  businessId: string;
  partyType: 'customer' | 'supplier';
  partyId: string;
  partyName: string;
  partyPhone: string;
  date: string;
  type: KhataType;
  amount: number;
  balanceAfter: number;
  referenceType: 'invoice' | 'purchase' | 'manual_credit' | 'manual_payment' | 'return';
  referenceId?: string;
  notes?: string;
  isOpeningBalance?: boolean;
  migrationJobId?: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Internet'
  | 'Salary'
  | 'Transport'
  | 'Packaging'
  | 'Marketing'
  | 'Maintenance'
  | 'Purchases'
  | 'Other';

export interface Expense {
  id: string;
  businessId: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  paymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other';
  description?: string;
  receiptUrl?: string;
  referenceNo?: string;
  isHistoricalImport?: boolean;
  migrationJobId?: string;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  businessId: string;
  type: 'received' | 'paid';
  partyType: 'customer' | 'supplier' | 'other';
  partyId?: string;
  partyName: string;
  amount: number;
  paymentMethod: PaymentMethod;
  date: string;
  invoiceId?: string;
  purchaseId?: string;
  referenceNo?: string;
  notes?: string;
  createdAt: string;
}

export type SalesReturnReasonCode =
  | 'Customer Changed Mind'
  | 'Wrong Product Delivered'
  | 'Damaged Product'
  | 'Defective Product'
  | 'Incorrect Quantity'
  | 'Quality Issue'
  | 'Other';

export type ReturnedProductCondition =
  | 'unopened'
  | 'unused'
  | 'opened'
  | 'damaged'
  | 'defective';

export type ReturnStockDisposition =
  | 'restock_saleable'
  | 'damaged_non_saleable'
  | 'no_restock_audit_only';

export type SalesReturnSettlementMethod =
  | 'cash_refund'
  | 'upi_refund'
  | 'bank_refund'
  | 'credit_note'
  | 'refund_pending';

export type SalesReturnSettlementStatus =
  | 'completed'
  | 'pending'
  | 'credited'
  | 'adjusted_against_due';

export interface SalesReturnAuditEntry {
  action: string;
  actor: string;
  actorRole?: string;
  timestamp: string;
  details?: string;
}

export interface SalesReturnItem {
  originalInvoiceItemId?: string;
  productId: string;
  productName: string;
  sku?: string;
  hsn?: string;
  unit?: string;
  originalSoldQty?: number;
  previouslyReturnedQtySnapshot?: number;
  remainingQtyAfterReturn?: number;
  returnQty: number;
  unitPrice: number;
  originalDiscount?: number;
  proportionalBillDiscount?: number;
  taxableAmount?: number;
  taxRate: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  taxAmount?: number;
  total: number;
  returnReason?: SalesReturnReasonCode | string;
  returnReasonNote?: string;
  productCondition?: ReturnedProductCondition;
  stockDisposition?: ReturnStockDisposition;
}

export interface SalesReturn {
  id: string;
  returnNumber?: string;
  businessId: string;
  companyId?: string;
  branchId?: string;
  branchCode?: string;
  branchName?: string;
  invoiceId: string;
  invoiceNo: string;
  originalInvoiceDate?: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerGstin?: string;
  date: string;
  items: SalesReturnItem[];
  subtotalBeforeDiscount?: number;
  itemDiscountReversed?: number;
  billDiscountReversed?: number;
  totalTaxableAmount?: number;
  isInterState?: boolean;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  totalTaxAmount?: number;
  roundOff?: number;
  totalRefund: number;
  receivableAdjustmentAmount?: number;
  actualRefundAmount?: number;
  creditNoteAmount?: number;
  refundMethod: 'cash' | 'upi' | 'bank_transfer' | 'store_credit' | 'refund_pending' | 'original';
  settlementMethod?: SalesReturnSettlementMethod;
  settlementStatus?: SalesReturnSettlementStatus;
  settlementReferenceNo?: string;
  settlementDate?: string;
  authorizedBy?: string;
  stockDispositionSummary?: 'restocked' | 'damaged_only' | 'mixed' | 'audit_only';
  reason: string;
  notes?: string;
  idempotencyKey?: string;
  createdByStaffId?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt?: string;
  auditLog?: SalesReturnAuditEntry[];
}

export interface PurchaseReturnItem {
  productId: string;
  productName: string;
  returnQty: number;
  purchasePrice: number;
  total: number;
}

export interface PurchaseReturn {
  id: string;
  businessId: string;
  branchId?: string;
  branchCode?: string;
  branchName?: string;
  purchaseId: string;
  purchaseNo: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: PurchaseReturnItem[];
  totalRefund: number;
  reason: string;
  createdAt: string;
}

export type StockMovementType =
  | 'opening'
  | 'sold'
  | 'purchased'
  | 'returned_in'
  | 'returned_out'
  | 'damaged'
  | 'adjustment'
  | 'expired'
  | 'transfer_out'
  | 'transfer_in';

export interface StockMovement {
  id: string;
  businessId: string;
  companyId?: string;
  branchId?: string;
  branchCode?: string;
  branchName?: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityChange: number; // positive for addition, negative for reduction
  stockBefore: number;
  stockAfter: number;
  reason: string;
  referenceId?: string;
  idempotencyKey?: string;
  createdBy: string;
  createdAt: string;
}

export type StaffRole = 'owner' | 'manager' | 'cashier' | 'inventory_manager' | 'accountant';

export interface StaffPermissions {
  viewSales: boolean;
  createInvoice: boolean;
  editInvoice: boolean;
  cancelInvoice: boolean;
  viewProfit: boolean;
  viewGst: boolean;
  manageInventory: boolean;
  manageCustomers: boolean;
  manageSuppliers: boolean;
  manageExpenses: boolean;
  manageSettings: boolean;
  applyDiscount?: boolean;
  maxDiscountPercent?: number; // Maximum % discount this staff can give (e.g. 15%)
  maxDiscountFixed?: number; // Maximum ₹ fixed discount this staff can give (e.g. 500)
  requireDiscountApproval?: boolean;
}

export type GranularActionType =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'cancel'
  | 'refund'
  | 'export'
  | 'print'
  | 'manage';

export type GranularModuleId =
  | 'dashboard'
  | 'billing'
  | 'invoices'
  | 'purchases'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'khata'
  | 'expenses'
  | 'returns'
  | 'reports'
  | 'gst'
  | 'barcode_manager'
  | 'ai_assistant'
  | 'staff'
  | 'notifications'
  | 'settings'
  | 'subscription';

export type GranularOverrideEffect = 'allow' | 'deny' | 'inherit';

export type StaffPermissionOverrides = Partial<
  Record<GranularModuleId, Partial<Record<GranularActionType, GranularOverrideEffect>>>
>;

export interface Staff {
  id: string;
  businessId: string;
  companyId?: string;
  name: string;
  email: string;
  phone: string;
  countryCode?: string; // e.g. '+91'
  role: StaffRole; // Primary role (backward compatible)
  roles?: StaffRole[]; // Multiple assigned roles (e.g. ['cashier', 'inventory_manager'])
  isOwner?: boolean; // True for the verified business owner
  designation?: string;
  notes?: string;
  avatarUrl?: string;
  pin: string;
  permissions: StaffPermissions;
  permissionOverrides?: StaffPermissionOverrides;
  // Mandatory Branch Assignment Fields
  branchAssignmentMode?: 'single' | 'multiple' | 'all';
  primaryBranchId?: string;
  primaryBranchCode?: string;
  primaryBranchName?: string;
  assignedBranchIds?: string[];
  assignedBranchCodes?: string[];
  assignedBranchNames?: string[];
  active: boolean;
  status?: 'active' | 'inactive' | 'suspended' | 'removed' | string;
  mustChangePassword?: boolean;
  sessionVersion?: number;
  failedLoginAttempts?: number;
  lockedUntil?: string;
  lastLoginAt?: string;
  joinedAt?: string;
  createdByStaffId?: string;
  createdByName?: string;
  removedAt?: string;
  createdAt: string;
}

export type StaffAuditCategory =
  | 'staff_created'
  | 'staff_login'
  | 'staff_login_failed'
  | 'role_changed'
  | 'permission_changed'
  | 'password_reset'
  | 'status_changed'
  | 'session_revoked'
  | 'staff_removed'
  | 'ownership_transferred'
  | 'sensitive_operation';

export interface StaffAuditLogEntry {
  id: string;
  businessId: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  targetStaffId?: string;
  targetStaffName?: string;
  category: StaffAuditCategory;
  action: string;
  summary: string;
  timestamp: string;
  ipAddress?: string;
}

export type NotificationType =
  | 'low_stock'
  | 'payment_due'
  | 'invoice_created'
  | 'payment_received'
  | 'new_customer'
  | 'purchase_added'
  | 'return_created'
  | 'staff_activity'
  | 'support_ticket'
  | 'broadcast_alert'
  | 'system';

export interface NotificationPreferences {
  low_stock: boolean;
  payment_due: boolean;
  payment_received: boolean;
  invoice_created: boolean;
  new_customer: boolean;
  staff_activity: boolean;
  purchase_added: boolean;
  return_created: boolean;
  system: boolean;
  enableToastPopups: boolean;
}

export interface Notification {
  id: string;
  businessId: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  link?: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  businessId: string;
  staffName: string;
  role: string;
  action: string;
  details: string;
  timestamp: string;
  device: string;
}

export interface SubscriptionPlan {
  id: SubscriptionTier;
  name: string;
  pricePerMonth: number;
  description: string;
  features: string[];
  maxInvoicesPerMonth: number;
  hasAi: boolean;
  hasStaff: boolean;
  hasWhatsApp: boolean;
  hasAdvancedReports: boolean;
}

export interface IndianState {
  code: string;
  name: string;
}

// =========================================================================
// PREMIUM CART & SUBSCRIPTION PURCHASING TYPES
// =========================================================================

export type CartItemType =
  | 'subscription_plan'
  | 'invoice_template'
  | 'addon'
  | 'products_addon'
  | 'ai_addon'
  | 'staff_addon'
  | 'whatsapp_addon';

export interface CartItem {
  id: string; // unique item id in cart
  itemId: string; // e.g. 'starter', 'pro', 'business', 'additional_products_addon', 'ai_assistant_addon', 'additional_staff_addon', 'template_4'
  itemType: CartItemType;
  name: string;
  description: string;
  billingPeriod: 'monthly' | 'yearly' | 'one_time';
  quantity?: number; // whole number >= 1
  unitPrice?: number; // unit price per quantity (e.g. ₹50 or ₹79)
  entitlementPerUnit?: number; // e.g. 2000 products, 200 AI requests, 1 staff member
  entitlementUnitLabel?: string; // e.g. 'additional products', 'additional AI requests', 'additional staff'
  totalEntitlement?: number; // quantity * entitlementPerUnit
  originalPrice: number;
  discountAmount?: number;
  price: number; // final recurring subtotal = unitPrice * quantity - discountAmount
  savingsText?: string;
  renewalTerms?: string;
  nextRenewalDate?: string;
  metadata?: Record<string, any>;
  addedAt: string;
}

export interface CartCheckoutPayload {
  businessId: string;
  items: CartItem[];
  paymentMethod: 'upi' | 'card' | 'netbanking' | 'wallet';
  utrNumber?: string;
  gatewayTransactionId?: string;
}

export interface CartOrderReceipt {
  id: string;
  orderNumber: string;
  businessId: string;
  businessName: string;
  subtotal?: number;
  discountTotal?: number;
  totalAmount: number;
  taxAmount: number;
  items: CartItem[];
  paymentMethod: string;
  paymentStatus: 'success' | 'pending' | 'failed';
  transactionRef: string;
  activatedPlans: string[];
  activatedTemplates: string[];
  activatedAddons?: string[];
  renewalDate: string;
  createdAt: string;
}


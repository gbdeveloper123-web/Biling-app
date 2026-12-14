import { INDIAN_STATES } from '../utils/formatters';

export type GstRegistrationType = 'regular' | 'composition' | 'unregistered';

export type SupplyNature = 'goods' | 'services';

export type ProductTaxCategory =
  | 'taxable'
  | 'exempt'
  | 'nil_rated'
  | 'zero_rated'
  | 'non_gst';

export type GstVerificationStatus =
  | 'verified'
  | 'format_valid_pending_verification'
  | 'unregistered_declared'
  | 'pending_ca_review';

export type TaxFilingFrequency =
  | 'monthly'
  | 'quarterly_qrmp'
  | 'cmp08_quarterly'
  | 'not_applicable';

export interface GstProfileAuditEntry {
  id: string;
  businessId: string;
  previousType: GstRegistrationType;
  newType: GstRegistrationType;
  previousGstin?: string;
  newGstin?: string;
  effectiveDate: string;
  reason: string;
  changedByStaffId: string;
  changedByName: string;
  changedByRole: string;
  timestamp: string;
  verificationStatus: GstVerificationStatus;
}

export interface SellerGstProfileSnapshot {
  gstRegistrationType: GstRegistrationType;
  gstin?: string;
  legalBusinessName?: string;
  tradeName?: string;
  pan?: string;
  stateCode: string;
  stateName: string;
  compositionRate?: number;
  effectiveDate?: string;
  ruleEngineVersion: string;
}

export interface GstValidationLineItem {
  productId?: string;
  productName: string;
  hsn?: string;
  gstRate: number;
  supplyNature?: SupplyNature;
  taxCategory?: ProductTaxCategory;
  taxableValue?: number;
}

export interface GstTransactionEligibilityInput {
  transactionDirection: 'outward_sale' | 'inward_purchase';
  sellerRegistrationType: GstRegistrationType;
  sellerStateCode: string;
  sellerGstin?: string;
  buyerStateCode: string;
  buyerGstin?: string;
  isExportOrSez?: boolean;
  reverseChargeApplicable?: boolean;
  notifiedExceptionCode?:
    | 'none'
    | 'services_interstate_threshold_10_2017'
    | 'handicraft_exempt_03_2018'
    | 'job_work_notification';
  items: GstValidationLineItem[];
}

export interface GstTransactionValidationResult {
  allowed: boolean;
  requiresCaReview: boolean;
  status: 'allowed' | 'blocked' | 'ca_review_flagged';
  supplyType: 'intra_state' | 'inter_state' | 'export' | 'sez';
  recommendedInvoiceType: 'tax_invoice' | 'bill_of_supply' | 'commercial_invoice';
  invoiceTitle: string;
  invoiceSubtitle?: string;
  collectGstFromBuyer: boolean;
  taxTreatment: 'cgst_sgst' | 'igst' | 'zero_tax_commercial' | 'composition_bill_of_supply' | 'exempt_supply';
  sellerStateCode: string;
  sellerStateName: string;
  deliveryStateCode: string;
  deliveryStateName: string;
  primarySupplyNature: SupplyNature;
  primaryTaxCategory: ProductTaxCategory;
  ruleCode: string;
  ruleReference: string;
  restrictionTitle?: string;
  restrictionMessage?: string;
  statutoryExplanation: string;
  ruleEngineVersion: string;
  evaluatedAt: string;
}

export const GST_RULE_ENGINE_VERSION = '2026.1-CBIC-STATUTORY';

export const GST_STATUTORY_RULES_CONFIG = {
  version: GST_RULE_ENGINE_VERSION,
  effectiveFrom: '2017-07-01',
  lastUpdated: '2026-04-01',
  composition: {
    traderManufacturerRatePct: 1, // 0.5% CGST + 0.5% SGST
    restaurantServiceRatePct: 5, // 2.5% CGST + 2.5% SGST
    serviceProvider10_2ARatePct: 6, // 3% CGST + 3% SGST
    mandatoryInvoiceHeader:
      'Composition taxable person, not eligible to collect tax on supplies',
    billTitle: 'BILL OF SUPPLY',
  },
  unregistered: {
    mandatoryDeclaration:
      'I confirm that my business is currently not registered under GST and I will not issue GST Tax Invoices or collect GST as a registered supplier.',
    billTitle: 'COMMERCIAL INVOICE',
  },
  regular: {
    billTitle: 'TAX INVOICE',
    exemptBillTitle: 'BILL OF SUPPLY',
  },
};

export function getStateNameFromCode(code?: string): string {
  if (!code) return 'Maharashtra';
  const normalized = code.trim().padStart(2, '0');
  const found = INDIAN_STATES.find((s) => s.code === normalized);
  return found ? found.name : `State (${normalized})`;
}

export interface GstinValidationReport {
  isValidFormat: boolean;
  stateCode?: string;
  stateName?: string;
  embeddedPan?: string;
  entityTypeChar?: string;
  checksumChar?: string;
  matchesSelectedState: boolean;
  error?: string;
  verificationNotice: string;
}

/**
 * Validates Indian 15-character GSTIN format, state code, and embedded PAN structure.
 * Note: Format validation confirms structure & state code; active status requires portal verification.
 */
export function validateIndianGstin(
  rawGstin: string,
  expectedStateCode?: string
): GstinValidationReport {
  const gstin = (rawGstin || '').trim().toUpperCase();

  if (!gstin) {
    return {
      isValidFormat: false,
      matchesSelectedState: false,
      error: 'GSTIN is required for GST registered businesses.',
      verificationNotice: 'Enter a 15-character GSTIN.',
    };
  }

  if (gstin.length !== 15) {
    return {
      isValidFormat: false,
      matchesSelectedState: false,
      error: `GSTIN must be exactly 15 characters (currently ${gstin.length}).`,
      verificationNotice: 'Format: 2-digit State Code + 10-char PAN + Entity Code + Z + Checksum.',
    };
  }

  const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  if (!gstinRegex.test(gstin)) {
    return {
      isValidFormat: false,
      matchesSelectedState: false,
      error: 'Invalid GSTIN structure. Example valid format: 27AABCU9603R1ZM.',
      verificationNotice: 'Structure check failed against standard GSTN alphanumeric pattern.',
    };
  }

  const stateCode = gstin.slice(0, 2);
  const stateObj = INDIAN_STATES.find((s) => s.code === stateCode);
  if (!stateObj) {
    return {
      isValidFormat: false,
      stateCode,
      matchesSelectedState: false,
      error: `State code "${stateCode}" in GSTIN does not match any valid Indian State/UT code.`,
      verificationNotice: 'Invalid first 2 digits (State Code).',
    };
  }

  const embeddedPan = gstin.slice(2, 12);
  const entityTypeChar = gstin.slice(12, 13);
  const checksumChar = gstin.slice(14, 15);

  const matchesSelectedState =
    !expectedStateCode || expectedStateCode.padStart(2, '0') === stateCode;

  if (!matchesSelectedState) {
    const expectedStateName = getStateNameFromCode(expectedStateCode);
    return {
      isValidFormat: true,
      stateCode,
      stateName: stateObj.name,
      embeddedPan,
      entityTypeChar,
      checksumChar,
      matchesSelectedState: false,
      error: `GSTIN state code (${stateCode} - ${stateObj.name}) does not match selected Business State (${expectedStateCode} - ${expectedStateName}).`,
      verificationNotice:
        'Structure valid, but state code conflicts with selected Principal Place of Business.',
    };
  }

  return {
    isValidFormat: true,
    stateCode,
    stateName: stateObj.name,
    embeddedPan,
    entityTypeChar,
    checksumChar,
    matchesSelectedState: true,
    verificationNotice:
      'GSTIN format, embedded PAN & state code verified. Note: Structural format validation alone is not proof of an active GSTN portal registration.',
  };
}

/**
 * Infers a product's tax category and supply nature from product fields.
 */
export function resolveItemTaxClassification(item: {
  gstRate?: number;
  supplyNature?: SupplyNature;
  taxCategory?: ProductTaxCategory;
  hsn?: string;
}): { supplyNature: SupplyNature; taxCategory: ProductTaxCategory; effectiveGstRate: number } {
  const hsnStr = (item.hsn || '').trim();
  // SAC codes for services in India start with '99'
  const inferredNature: SupplyNature =
    item.supplyNature || (hsnStr.startsWith('99') ? 'services' : 'goods');

  const rawRate = Number(item.gstRate ?? 0);
  let inferredCategory: ProductTaxCategory = item.taxCategory || 'taxable';

  if (!item.taxCategory) {
    if (rawRate === 0) {
      inferredCategory = 'exempt';
    } else {
      inferredCategory = 'taxable';
    }
  }

  const effectiveGstRate =
    inferredCategory === 'exempt' ||
    inferredCategory === 'nil_rated' ||
    inferredCategory === 'non_gst'
      ? 0
      : rawRate;

  return {
    supplyNature: inferredNature,
    taxCategory: inferredCategory,
    effectiveGstRate,
  };
}

/**
 * Rule-based GST Transaction & Interstate Supply Eligibility Engine.
 * Evaluates seller registration type, seller state, buyer/delivery state,
 * supply nature (goods vs services), product tax category (taxable vs exempt/nil-rated),
 * and transaction direction (outward sale vs inward purchase).
 */
export function evaluateGstTransactionEligibility(
  input: GstTransactionEligibilityInput
): GstTransactionValidationResult {
  const sellerStateCode = (input.sellerStateCode || '27').trim().padStart(2, '0');
  const deliveryStateCode = (input.buyerStateCode || sellerStateCode).trim().padStart(2, '0');
  const sellerStateName = getStateNameFromCode(sellerStateCode);
  const deliveryStateName = getStateNameFromCode(deliveryStateCode);

  const isInterState = sellerStateCode !== deliveryStateCode;
  const supplyType: 'intra_state' | 'inter_state' | 'export' | 'sez' = input.isExportOrSez
    ? 'export'
    : isInterState
    ? 'inter_state'
    : 'intra_state';

  const classifiedItems = (input.items || []).map((it) => ({
    ...it,
    ...resolveItemTaxClassification(it),
  }));

  const hasTaxableGoods = classifiedItems.some(
    (i) =>
      i.supplyNature === 'goods' &&
      i.taxCategory === 'taxable' &&
      (i.gstRate > 0 || i.taxCategory === 'taxable')
  );
  const hasTaxableServices = classifiedItems.some(
    (i) => i.supplyNature === 'services' && i.taxCategory === 'taxable'
  );
  const allExemptOrNilRated =
    classifiedItems.length > 0 &&
    classifiedItems.every(
      (i) =>
        i.taxCategory === 'exempt' ||
        i.taxCategory === 'nil_rated' ||
        i.taxCategory === 'non_gst' ||
        (i.gstRate === 0 && i.taxCategory !== 'zero_rated')
    );

  const primarySupplyNature: SupplyNature =
    classifiedItems.some((i) => i.supplyNature === 'goods')
      ? 'goods'
      : classifiedItems.some((i) => i.supplyNature === 'services')
      ? 'services'
      : 'goods';

  const primaryTaxCategory: ProductTaxCategory = allExemptOrNilRated
    ? 'exempt'
    : hasTaxableGoods || hasTaxableServices
    ? 'taxable'
    : 'taxable';

  const nowIso = new Date().toISOString();

  // =========================================================================
  // 1. INWARD PURCHASES (All Business Registration Types)
  // =========================================================================
  if (input.transactionDirection === 'inward_purchase') {
    const canClaimItc = input.sellerRegistrationType === 'regular';
    return {
      allowed: true,
      requiresCaReview: false,
      status: 'allowed',
      supplyType,
      recommendedInvoiceType:
        input.sellerRegistrationType === 'regular'
          ? 'tax_invoice'
          : input.sellerRegistrationType === 'composition'
          ? 'bill_of_supply'
          : 'commercial_invoice',
      invoiceTitle: 'PURCHASE ENTRY',
      collectGstFromBuyer: false,
      taxTreatment:
        input.sellerRegistrationType === 'regular'
          ? isInterState
            ? 'igst'
            : 'cgst_sgst'
          : 'zero_tax_commercial',
      sellerStateCode,
      sellerStateName,
      deliveryStateCode,
      deliveryStateName,
      primarySupplyNature,
      primaryTaxCategory,
      ruleCode: 'PURCHASE_INWARD_PERMITTED',
      ruleReference: 'CGST Act – Inward Supply Rules',
      statutoryExplanation: canClaimItc
        ? 'Interstate and intrastate inward purchases are permitted. Eligible supplier GST can be tracked in ITC Register.'
        : 'Inward purchases from intrastate and interstate suppliers are permitted. Supplier GST paid is treated as part of purchase cost (ITC not claimable under Non-GST / Composition profile).',
      ruleEngineVersion: GST_RULE_ENGINE_VERSION,
      evaluatedAt: nowIso,
    };
  }

  // =========================================================================
  // 2. OUTWARD SUPPLIES: UNREGISTERED / NON-GST BUSINESS
  // =========================================================================
  if (input.sellerRegistrationType === 'unregistered') {
    // 2A. Intra-state supply by Unregistered Business -> ALLOWED (Commercial Invoice, 0 GST)
    if (!isInterState && !input.isExportOrSez) {
      return {
        allowed: true,
        requiresCaReview: false,
        status: 'allowed',
        supplyType: 'intra_state',
        recommendedInvoiceType: 'commercial_invoice',
        invoiceTitle: 'COMMERCIAL INVOICE',
        invoiceSubtitle: 'Non-GST Commercial Supply',
        collectGstFromBuyer: false,
        taxTreatment: 'zero_tax_commercial',
        sellerStateCode,
        sellerStateName,
        deliveryStateCode,
        deliveryStateName,
        primarySupplyNature,
        primaryTaxCategory,
        ruleCode: 'UNREG_INTRA_STATE_ALLOWED',
        ruleReference: 'Section 22, CGST Act 2017 (Intra-State Threshold Exemption)',
        statutoryExplanation:
          'Intra-state commercial supply is permitted for unregistered businesses within applicable aggregate turnover limits. GST must not be charged or collected.',
        ruleEngineVersion: GST_RULE_ENGINE_VERSION,
        evaluatedAt: nowIso,
      };
    }

    // 2B. Interstate supply of exclusively Exempt / Nil-rated Goods or Services -> ALLOWED under Sec 23(1)(a)
    if (isInterState && allExemptOrNilRated) {
      return {
        allowed: true,
        requiresCaReview: false,
        status: 'allowed',
        supplyType: 'inter_state',
        recommendedInvoiceType: 'commercial_invoice',
        invoiceTitle: 'COMMERCIAL INVOICE',
        invoiceSubtitle: 'Exempt / Nil-Rated Supply (Sec 23(1)(a) CGST Act)',
        collectGstFromBuyer: false,
        taxTreatment: 'exempt_supply',
        sellerStateCode,
        sellerStateName,
        deliveryStateCode,
        deliveryStateName,
        primarySupplyNature,
        primaryTaxCategory: 'exempt',
        ruleCode: 'UNREG_INTER_STATE_EXEMPT_ALLOWED',
        ruleReference: 'Section 23(1)(a), CGST Act 2017',
        statutoryExplanation:
          'Persons engaged exclusively in the business of supplying goods or services that are not liable to tax or wholly exempt from tax under CGST/IGST Act are exempt from compulsory registration even for interstate supplies.',
        ruleEngineVersion: GST_RULE_ENGINE_VERSION,
        evaluatedAt: nowIso,
      };
    }

    // 2C. Interstate supply of Services (without taxable goods) -> Permitted up to threshold under Notification 10/2017-IT
    if (isInterState && !hasTaxableGoods && hasTaxableServices) {
      return {
        allowed: true,
        requiresCaReview: true,
        status: 'ca_review_flagged',
        supplyType: 'inter_state',
        recommendedInvoiceType: 'commercial_invoice',
        invoiceTitle: 'COMMERCIAL INVOICE',
        invoiceSubtitle: 'Interstate Service Supply (Notification No. 10/2017-Integrated Tax)',
        collectGstFromBuyer: false,
        taxTreatment: 'zero_tax_commercial',
        sellerStateCode,
        sellerStateName,
        deliveryStateCode,
        deliveryStateName,
        primarySupplyNature: 'services',
        primaryTaxCategory: 'taxable',
        ruleCode: 'UNREG_INTER_STATE_SERVICES_EXEMPT_THRESHOLD',
        ruleReference: 'Notification No. 10/2017 – Integrated Tax (Dated 13.10.2017)',
        statutoryExplanation:
          'Interstate supply of services (without taxable goods) is permitted without GST registration if aggregate turnover does not exceed ₹20 Lakhs (₹10 Lakhs in special category states). Flagged for periodic CA turnover verification.',
        ruleEngineVersion: GST_RULE_ENGINE_VERSION,
        evaluatedAt: nowIso,
      };
    }

    // 2D. Notified Handicraft / Artisan Interstate Exception (Notification No. 03/2018-IT)
    if (
      isInterState &&
      input.notifiedExceptionCode === 'handicraft_exempt_03_2018'
    ) {
      return {
        allowed: true,
        requiresCaReview: true,
        status: 'ca_review_flagged',
        supplyType: 'inter_state',
        recommendedInvoiceType: 'commercial_invoice',
        invoiceTitle: 'COMMERCIAL INVOICE',
        invoiceSubtitle: 'Notified Handicraft Exemption (Notification No. 03/2018-IT)',
        collectGstFromBuyer: false,
        taxTreatment: 'zero_tax_commercial',
        sellerStateCode,
        sellerStateName,
        deliveryStateCode,
        deliveryStateName,
        primarySupplyNature: 'goods',
        primaryTaxCategory: 'taxable',
        ruleCode: 'UNREG_INTER_STATE_HANDICRAFT_EXCEPTION',
        ruleReference: 'Notification No. 03/2018 – Integrated Tax',
        statutoryExplanation:
          'Permitted under notified handicraft goods exemption subject to PAN, e-Way Bill (where applicable) and aggregate turnover threshold compliance. Flagged for CA verification.',
        ruleEngineVersion: GST_RULE_ENGINE_VERSION,
        evaluatedAt: nowIso,
      };
    }

    // 2E. Interstate Outward Supply of Taxable Goods by Unregistered Business -> BLOCKED under Section 24(i)
    return {
      allowed: false,
      requiresCaReview: false,
      status: 'blocked',
      supplyType: 'inter_state',
      recommendedInvoiceType: 'commercial_invoice',
      invoiceTitle: 'COMMERCIAL INVOICE',
      collectGstFromBuyer: false,
      taxTreatment: 'zero_tax_commercial',
      sellerStateCode,
      sellerStateName,
      deliveryStateCode,
      deliveryStateName,
      primarySupplyNature: 'goods',
      primaryTaxCategory: 'taxable',
      ruleCode: 'UNREG_INTER_STATE_TAXABLE_GOODS_BLOCKED',
      ruleReference: 'Section 24(i), CGST Act 2017',
      restrictionTitle: 'Interstate Supply Restricted',
      restrictionMessage:
        'Your business is currently using an Unregistered GST profile. This transaction appears to be an interstate taxable goods supply for which GST registration may be required.\n\nPlease verify your GST registration eligibility before continuing.',
      statutoryExplanation:
        'Under Section 24(i) of the CGST Act, 2017, persons making any inter-state taxable supply of goods are required to obtain GST registration regardless of turnover (unless covered by a specific statutory exemption such as Exempt Goods u/s 23 or Notified Handicrafts).',
      ruleEngineVersion: GST_RULE_ENGINE_VERSION,
      evaluatedAt: nowIso,
    };
  }

  // =========================================================================
  // 3. OUTWARD SUPPLIES: COMPOSITION SCHEME BUSINESS
  // =========================================================================
  if (input.sellerRegistrationType === 'composition') {
    // 3A. Interstate outward supply by Composition Dealer -> BLOCKED under Section 10(2)(c)
    if (isInterState || input.isExportOrSez) {
      return {
        allowed: false,
        requiresCaReview: false,
        status: 'blocked',
        supplyType: isInterState ? 'inter_state' : 'export',
        recommendedInvoiceType: 'bill_of_supply',
        invoiceTitle: 'BILL OF SUPPLY',
        invoiceSubtitle: GST_STATUTORY_RULES_CONFIG.composition.mandatoryInvoiceHeader,
        collectGstFromBuyer: false,
        taxTreatment: 'composition_bill_of_supply',
        sellerStateCode,
        sellerStateName,
        deliveryStateCode,
        deliveryStateName,
        primarySupplyNature,
        primaryTaxCategory,
        ruleCode: 'COMPOSITION_INTER_STATE_OUTWARD_BLOCKED',
        ruleReference: 'Section 10(2)(c), CGST Act 2017',
        restrictionTitle: 'Interstate Supply Restricted (Composition Scheme)',
        restrictionMessage:
          'Your business is registered under the GST Composition Scheme. Under Section 10(2)(c) of the CGST Act, composition taxable persons are restricted from making inter-state outward supplies of goods.\n\nTo make interstate outward taxable supplies, please review or upgrade your GST profile to Regular GST.',
        statutoryExplanation:
          'Section 10(2)(c) of the CGST Act prohibits a Composition Scheme dealer from making any inter-state outward supply of goods or services. Note: Interstate inward purchases remain allowed.',
        ruleEngineVersion: GST_RULE_ENGINE_VERSION,
        evaluatedAt: nowIso,
      };
    }

    // 3B. Intra-state outward supply by Composition Dealer -> ALLOWED (Bill of Supply, 0 tax collected from customer)
    return {
      allowed: true,
      requiresCaReview: false,
      status: 'allowed',
      supplyType: 'intra_state',
      recommendedInvoiceType: 'bill_of_supply',
      invoiceTitle: 'BILL OF SUPPLY',
      invoiceSubtitle: GST_STATUTORY_RULES_CONFIG.composition.mandatoryInvoiceHeader,
      collectGstFromBuyer: false,
      taxTreatment: 'composition_bill_of_supply',
      sellerStateCode,
      sellerStateName,
      deliveryStateCode,
      deliveryStateName,
      primarySupplyNature,
      primaryTaxCategory,
      ruleCode: 'COMPOSITION_INTRA_STATE_BILL_OF_SUPPLY',
      ruleReference: 'Section 10 & Section 31(3)(c), CGST Act 2017',
      statutoryExplanation:
        'Composition Scheme businesses must issue a Bill of Supply and cannot charge or collect CGST/SGST separately from customers.',
      ruleEngineVersion: GST_RULE_ENGINE_VERSION,
      evaluatedAt: nowIso,
    };
  }

  // =========================================================================
  // 4. OUTWARD SUPPLIES: REGULAR GST REGISTERED BUSINESS
  // =========================================================================
  if (allExemptOrNilRated && !input.isExportOrSez) {
    return {
      allowed: true,
      requiresCaReview: false,
      status: 'allowed',
      supplyType,
      recommendedInvoiceType: 'bill_of_supply',
      invoiceTitle: 'BILL OF SUPPLY',
      invoiceSubtitle: 'Invoice for Exempt / Nil-Rated Goods or Services (Sec 31(3)(c))',
      collectGstFromBuyer: false,
      taxTreatment: 'exempt_supply',
      sellerStateCode,
      sellerStateName,
      deliveryStateCode,
      deliveryStateName,
      primarySupplyNature,
      primaryTaxCategory: 'exempt',
      ruleCode: 'REGULAR_EXEMPT_BILL_OF_SUPPLY',
      ruleReference: 'Section 31(3)(c), CGST Act 2017',
      statutoryExplanation:
        'Registered person supplying exclusively exempted goods or services issues a Bill of Supply with 0% GST.',
      ruleEngineVersion: GST_RULE_ENGINE_VERSION,
      evaluatedAt: nowIso,
    };
  }

  return {
    allowed: true,
    requiresCaReview: false,
    status: 'allowed',
    supplyType,
    recommendedInvoiceType: 'tax_invoice',
    invoiceTitle: 'TAX INVOICE',
    invoiceSubtitle: isInterState
      ? 'Inter-State Taxable Supply (IGST Applicable)'
      : 'Intra-State Taxable Supply (CGST + SGST Applicable)',
    collectGstFromBuyer: true,
    taxTreatment: isInterState ? 'igst' : 'cgst_sgst',
    sellerStateCode,
    sellerStateName,
    deliveryStateCode,
    deliveryStateName,
    primarySupplyNature,
    primaryTaxCategory,
    ruleCode: isInterState ? 'REGULAR_INTER_STATE_IGST' : 'REGULAR_INTRA_STATE_CGST_SGST',
    ruleReference: isInterState
      ? 'Section 5(1), IGST Act 2017 & Section 31, CGST Act 2017'
      : 'Section 9(1) & Section 31, CGST Act 2017',
    statutoryExplanation: isInterState
      ? 'Inter-state supply by a Regular GST registered business attracts Integrated GST (IGST).'
      : 'Intra-state supply by a Regular GST registered business attracts Central GST (CGST) + State GST (SGST).',
    ruleEngineVersion: GST_RULE_ENGINE_VERSION,
    evaluatedAt: nowIso,
  };
}

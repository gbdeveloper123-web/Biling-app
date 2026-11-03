import { Invoice, InvoiceTemplateId, TemplatePricingConfig, TemplateSubscriptionRecord, Business } from '../types';

export const DEFAULT_INVOICE_TEMPLATES: TemplatePricingConfig[] = [
  // =========================================================================
  // 1. FREE COLLECTION (Templates 1, 2, 3) - 100% Free for all merchants
  // =========================================================================
  {
    id: 'template_1',
    name: 'Modern Business',
    subtitle: 'Electric Blue Precision',
    isFree: true,
    monthlyPrice: 0,
    collectionTier: 'free',
    accentColor: '#0984E3',
    secondaryColor: '#00CEC9',
    description: 'Crisp white canvas with electric blue accents, professional business header, clean product table, discount/GST summary, and modern payment card.',
    features: [
      'Electric blue branding accents',
      'High-contrast item grid with HSN codes',
      'Dual-column Billed By & Shipped To layout',
      'Prominent grand total card',
      'Integrated dynamic UPI QR & bank details',
      'Professional footer with return terms',
    ],
    active: true,
    badge: 'Popular Free',
  },
  {
    id: 'template_2',
    name: 'Elegant Corporate',
    subtitle: 'Teal & Swiss Typography',
    isFree: true,
    monthlyPrice: 0,
    collectionTier: 'free',
    accentColor: '#0D9488',
    secondaryColor: '#14B8A6',
    description: 'Balanced modern corporate typography with stylish teal accents, refined hairlines, comprehensive GST schedule, and elegant footer.',
    features: [
      'Refined teal & slate corporate colorway',
      'Balanced Swiss typography & hairlines',
      'Statutory GST breakdown schedule table',
      'Dedicated company profile & tax details',
      'Structured payment & settlement card',
      'Clean print layout optimized for A4 paper',
    ],
    active: true,
    badge: 'Corporate Standard',
  },
  {
    id: 'template_3',
    name: 'Premium Retail',
    subtitle: 'High-Impact Orange & Charcoal',
    isFree: true,
    monthlyPrice: 0,
    collectionTier: 'free',
    accentColor: '#EA580C',
    secondaryColor: '#1E272E',
    description: 'Vibrant retail-focused layout with orange badges, prominent invoice number, MRP vs selling price discount highlights, and instant POS payment status.',
    features: [
      'High-impact orange badges & charcoal headers',
      'Prominent invoice number & instant status stamp',
      'MRP vs Selling Price comparison with savings tag',
      'Retail customer loyalty & savings summary',
      'Compact POS layout saving paper on thermal/A4',
      'Quick scan UPI QR code banner',
    ],
    active: true,
    badge: 'Retail Favorite',
  },

  // =========================================================================
  // 2. COLLECTION A — PROFESSIONAL COLLECTION (₹8/month each)
  // Templates 4, 7, 8, 9, 10, 11
  // =========================================================================
  {
    id: 'template_4',
    name: 'Signature Pro',
    subtitle: 'Royal Blue & Metallic Silver',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#1D4ED8',
    secondaryColor: '#64748B',
    description: 'Executive blue and brushed silver visual theme, sophisticated typography, refined alternating table rows, and polished branding presentation.',
    features: [
      'Deep royal blue (#1D4ED8) & metallic silver palette',
      'Dual-tone header with luxury metallic finish',
      'Alternating shaded item rows for effortless reading',
      'Refined multi-tier discount & charges breakdown',
      'Prominent company logo badge with aspect protection',
      'Includes priority PDF thermal & laser print profiles',
    ],
    active: true,
    badge: 'Pro Tier (₹8/mo)',
  },
  {
    id: 'template_7',
    name: 'Blue Horizon',
    subtitle: 'Cobalt Blue & Architectural Cleanliness',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#1E40AF',
    secondaryColor: '#3B82F6',
    description: 'Deep cobalt blue horizontal accent banner, clean geometric invoice badge, high-clarity item grid with clear GST summary, and crisp modern typography.',
    features: [
      'Cobalt blue horizontal banner header',
      'Geometric invoice metadata badge',
      'Clean borderless product table with subtle gridlines',
      'Clearly highlighted taxable amount & GST schedule',
      'Professional two-column payment and settlement card',
      'Spacious footer with legal jurisdiction note',
    ],
    active: true,
    badge: 'Professional (₹8/mo)',
  },
  {
    id: 'template_8',
    name: 'Emerald Edge',
    subtitle: 'Emerald Green & Framed Precision',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#059669',
    secondaryColor: '#10B981',
    description: 'Vivid emerald green accents with an elegant perimeter frame, structured product details, prominent highlighted grand total, and modern payment section.',
    features: [
      'Emerald framed card styling with rounded borders',
      'Prominent business branding header with state badge',
      'Itemized table with unit and discount pill tags',
      'Vivid emerald grand total highlight card',
      'Dual payment info box with dynamic UPI QR support',
      'Clean print layout with high paper contrast',
    ],
    active: true,
    badge: 'Professional (₹8/mo)',
  },
  {
    id: 'template_9',
    name: 'Terra Modern',
    subtitle: 'Terracotta & Warm Cream Aesthetic',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#C2410C',
    secondaryColor: '#D97706',
    description: 'Warm terracotta and cream tones creating an approachable yet refined commercial invoice. Beautiful typography and stylish invoice footer.',
    features: [
      'Terracotta warm visual accents and cream cards',
      'Refined sans typography with warm contrast',
      'Warm-toned Billed By & Shipped To client cards',
      'Clear GST tax breakup with HSN code highlights',
      'Compact UPI payment card with terracotta borders',
      'Warm greeting footer note for customer relationship building',
    ],
    active: true,
    badge: 'Professional (₹8/mo)',
  },
  {
    id: 'template_10',
    name: 'Teal Matrix',
    subtitle: 'Teal & Charcoal Multi-Column Grid',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#0F766E',
    secondaryColor: '#1F2937',
    description: 'Multi-column corporate header with teal accents, deep charcoal typography, clearly separated tax summary matrix, and structured payment box.',
    features: [
      'Multi-column header dividing Store, Client, and Invoice info',
      'Strong visual hierarchy with teal column headers',
      'Comprehensive tax schedule with separate CGST/SGST/IGST columns',
      'Payment method and settlement reference card',
      'Full statutory GST Rule 46 compliance',
      'Compact design that fits extensive item lists on one page',
    ],
    active: true,
    badge: 'Professional (₹8/mo)',
  },
  {
    id: 'template_11',
    name: 'Slate Pro',
    subtitle: 'Slate Grey & Sky Blue Engineering',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#334155',
    secondaryColor: '#0284C7',
    description: 'Engineered for corporate and industrial suppliers. Slate grey visual identity, sky blue status indicators, compact readable GST breakup, and clean lines.',
    features: [
      'Slate grey (#334155) industrial corporate styling',
      'Sky blue status and invoice number badges',
      'Alternating slate row styling for lengthy parts/SKU lists',
      'Compact statutory GST breakup schedule',
      'Structured wire transfer mandate card',
      'Engineered for both laser A4 and thermal printing',
    ],
    active: true,
    badge: 'Professional (₹8/mo)',
  },

  // =========================================================================
  // 3. COLLECTION B — EXECUTIVE COLLECTION (₹15/month each)
  // Templates 5, 12, 13, 14, 15, 16
  // =========================================================================
  {
    id: 'template_5',
    name: 'Executive Luxe',
    subtitle: 'Charcoal, White & Champagne Gold',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#111827',
    secondaryColor: '#D97706',
    description: 'Editorial serif typography, charcoal headers, warm champagne-gold accents, refined tax summary, and dedicated authorized signatory stamp area.',
    features: [
      'Editorial serif headings with charcoal & champagne gold',
      'Luxury minimalist frame with micro-beveled borders',
      'Comprehensive tax schedule with separate CGST/SGST/IGST columns',
      'Official authorized signatory signature stamp block',
      'Bank wire transfer card with IFSC & branch prominence',
      'Custom invoice header subtitle and brand tagline',
    ],
    active: true,
    badge: 'Executive (₹15/mo)',
  },
  {
    id: 'template_12',
    name: 'Burgundy Elite',
    subtitle: 'Royal Burgundy & Ivory Editorial',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#831843',
    secondaryColor: '#BE185D',
    description: 'Deep burgundy and warm ivory editorial typography. Premium business logo placement, refined invoice details, and a distinctive total amount panel.',
    features: [
      'Deep burgundy header bar with ivory background card',
      'Refined editorial serif headings with boutique elegance',
      'Dedicated logo showcase with burgundy framing',
      'Distinctive solid burgundy grand total amount panel',
      'Comprehensive bank settlement mandate section',
      'Authorized signatory seal with date and designation',
    ],
    active: true,
    badge: 'Executive (₹15/mo)',
  },
  {
    id: 'template_13',
    name: 'Copper Prestige',
    subtitle: 'Charcoal, Crisp White & Copper Accents',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#B45309',
    secondaryColor: '#18181B',
    description: 'Modern luxury presentation with copper edge lines and deep charcoal body. Beautifully aligned product table and sophisticated payment summary.',
    features: [
      'Polished copper (#B45309) accent lines & charcoal framing',
      'High-contrast luxury presentation with clean grid layout',
      'Beautifully aligned product table with copper column headers',
      'Sophisticated payment status and settlement summary',
      'High-resolution logo container preserving exact proportions',
      'Elegant footer with copper hairline separator',
    ],
    active: true,
    badge: 'Executive (₹15/mo)',
  },
  {
    id: 'template_14',
    name: 'Royal Blue',
    subtitle: 'Royal Blue, White & Metallic Silver',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#1D4ED8',
    secondaryColor: '#94A3B8',
    description: 'Bold professional invoice heading with metallic silver bevel styling, advanced brand presentation, refined tax summary, and premium payment details.',
    features: [
      'Bold royal blue header with metallic silver border bevels',
      'High-contrast Billed To recipient card with GSTIN prominence',
      'Detailed item schedule with HSN, unit, discount, and taxable rate',
      'Full statutory GST Tax Breakdown Schedule table',
      'Dynamic UPI QR code with GPay/PhonePe scan badge',
      'Official authorized signatory signature area',
    ],
    active: true,
    badge: 'Executive (₹15/mo)',
  },
  {
    id: 'template_15',
    name: 'Sage Signature',
    subtitle: 'Earthy Sage Green & Ivory Minimalist',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#4D7C0F',
    secondaryColor: '#365314',
    description: 'Organic earthy luxury design with sage green accents and ivory canvas. Minimal editorial design, refined typography, and official verification stamp block.',
    features: [
      'Organic sage green (#4D7C0F) accents and ivory background',
      'Minimal editorial typography with wide tracking',
      'Refined product table with soft, non-intrusive dividing rules',
      'Discreet yet compliant statutory GST tax schedule',
      'Official verification stamp block and signature area',
      'Designed for lifestyle, boutique, organic, and design brands',
    ],
    active: true,
    badge: 'Executive (₹15/mo)',
  },
  {
    id: 'template_16',
    name: 'Monochrome Luxe',
    subtitle: 'High-Contrast Swiss Black & White',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#000000',
    secondaryColor: '#52525B',
    description: 'Bold black and white editorial layout inspired by Swiss typographic design. Heavy grotesque headlines, monospace figures, and solid black total panel.',
    features: [
      'Bold monochrome black & white aesthetic with zero fluff',
      'Solid black headline block with crisp white typography',
      'Clean hairline item grid with high-legibility monospace figures',
      'Distinctive solid black grand total panel with white text',
      'Wire settlement mandate with bold account numbers',
      'Ultra high-contrast printing looking razor-sharp on any printer',
    ],
    active: true,
    badge: 'Executive (₹15/mo)',
  },

  // =========================================================================
  // 4. COLLECTION C — LUXURY COLLECTION (₹30/month each)
  // Templates 6, 17, 18, 19, 20, 21
  // =========================================================================
  {
    id: 'template_6',
    name: 'Royal Signature',
    subtitle: 'Emerald Green & Royal Champagne',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#059669',
    secondaryColor: '#D97706',
    description: 'Luxury business presentation with rich emerald green, restrained champagne gold accents, large logo showcase, premium GST table, and executive authorized seal.',
    features: [
      'Regal emerald green (#059669) & champagne gold accents',
      'High-resolution large business logo showcase header',
      'Royal crest border ornamentation for luxury brands',
      'Institutional GST tax schedule compliant with Rule 46 CGST Rules',
      'Dual signature block (Prepared by & Authorized Signatory)',
      'Branded gold-tier footer and certificate of authenticity note',
    ],
    active: true,
    badge: 'Royal Flagship (₹30/mo)',
  },
  {
    id: 'template_17',
    name: 'Imperial Emerald',
    subtitle: 'Deep Emerald, Ivory & Champagne Accents',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#064E3B',
    secondaryColor: '#D97706',
    description: 'Imperial deep emerald palette with subtle champagne accents, luxury crest header, large business logo showcase, and comprehensive GST breakdown schedule.',
    features: [
      'Imperial deep emerald (#064E3B) and champagne gold styling',
      'Large high-res business logo showcase container',
      'Luxury-inspired product table with champagne dividing lines',
      'Comprehensive statutory tax schedule (Rule 46 CGST Act)',
      'Bank mandate card with prominent wire details and UPI QR',
      'Dual signature blocks with official authorized seal imprint',
    ],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
  },
  {
    id: 'template_18',
    name: 'Platinum Signature',
    subtitle: 'Black, Platinum & Brushed Silver',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#0A0A0A',
    secondaryColor: '#94A3B8',
    description: 'High-end corporate appearance with platinum badge and crest. Distinctive invoice info layout, sophisticated totals panel, and premium branded footer.',
    features: [
      'Black (#0A0A0A) & platinum silver (#94A3B8) luxury palette',
      'Platinum metallic crest and corner ornamentation',
      'Distinctive horizontal metadata bar with high-precision dates',
      'Sophisticated totals section with platinum metallic borders',
      'High-resolution logo framing with customizable alignment',
      'Corporate seal and authorized signature verification box',
    ],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
  },
  {
    id: 'template_19',
    name: 'Royal Heritage',
    subtitle: 'Ivory, Burgundy & Classic Serif Luxury',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#701A75',
    secondaryColor: '#9D174D',
    description: 'Ivory canvas with deep burgundy and classic luxury-inspired serif typography. Elegant business details, ornate dividers, refined tax schedule, and dual signature blocks.',
    features: [
      'Classic heritage burgundy (#701A75) and warm ivory canvas',
      'Traditional luxury serif typography with elegant hierarchy',
      'Ornate filigree dividers and royal crest framing',
      'Statutory GST breakdown schedule with individual tax columns',
      'Dual authorization blocks (Audited By & Authorized Signatory)',
      'Certificate of authentic sale and warranty guarantee note',
    ],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
  },
  {
    id: 'template_20',
    name: 'Obsidian Royale',
    subtitle: 'Forest Green, Antique Bronze & White',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#14532D',
    secondaryColor: '#92400E',
    description: 'Dark forest green and antique bronze palette with white canvas. Distinctive header, elegant product table, bronze-bordered payment section, and sophisticated total.',
    features: [
      'Dark forest green (#14532D) and antique bronze (#92400E) palette',
      'Distinctive executive header with antique bronze corner tags',
      'Structured product information with clear unit and rate breakdown',
      'High-quality payment section with bronze-bordered QR code',
      'Sophisticated grand total box with dual-tone contrast',
      'Official signatory line with designation and contact particulars',
    ],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
  },
  {
    id: 'template_21',
    name: 'Sapphire Signature',
    subtitle: 'Deep Sapphire Blue & Polished Silver',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#1E3A8A',
    secondaryColor: '#60A5FA',
    description: 'Deep sapphire blue and polished silver with architectural precision. High-end modern corporate design, premium logo placement, and elegant GST & payment sections.',
    features: [
      'Deep sapphire blue (#1E3A8A) with polished silver accents',
      'Architectural precision grid layout with crisp typography',
      'Premium logo showcase with sapphire shadow framing',
      'Beautifully structured product table with sapphire headers',
      'Statutory Rule 46 tax schedule with full compliance details',
      'Dual signature section with corporate seal block and QR payment',
    ],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
  },
];

// In-memory cache of server-verified unlocked template IDs per business
let serverEntitlementCache: { businessId: string; unlockedIds: Set<string>; timestamp: number } | null = null;

export async function fetchServerTemplateEntitlements(businessId: string): Promise<string[]> {
  try {
    const token = localStorage.getItem('vyaprix_sa_token') || sessionStorage.getItem('vyaprix_sa_token') || localStorage.getItem('vyaprix_auth_token');
    const res = await fetch(`/api/templates/entitlements?businessId=${encodeURIComponent(businessId)}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.unlockedTemplateIds)) {
        serverEntitlementCache = {
          businessId,
          unlockedIds: new Set(data.unlockedTemplateIds),
          timestamp: Date.now(),
        };
        return data.unlockedTemplateIds;
      }
    }
  } catch (err) {
    console.warn('Unable to query server template entitlements:', err);
  }

  // Fallback defaults to free templates
  return ['template_1', 'template_2', 'template_3'];
}

export async function reportTamperAttempt(businessId: string, templateId: string, reason: string): Promise<void> {
  try {
    await fetch('/api/templates/log-suspicious-attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId,
        templateId,
        attemptedAction: 'CLIENT_PAYWALL_TAMPER_DETECTED',
        reason,
      }),
    });
  } catch {
    // silently fail reporting
  }
}

// Helper to check if a template is unlocked for a business
// Free templates (Templates 1, 2, 3) are 100% unlocked and watermark-free.
// Paid templates are unlocked and watermark-free once payment is verified.
export function isTemplateUnlocked(
  templateId: InvoiceTemplateId,
  business: Business,
  liveServerUnlockedIds?: string[]
): boolean {
  // Normalize alias
  const id = (templateId === 'standard' ? 'template_1' : templateId === 'minimal' ? 'template_2' : templateId === 'modern' ? 'template_3' : templateId) as InvoiceTemplateId;
  
  // Templates 1, 2, 3 (and any template marked isFree) are free and unlocked without watermark
  const templateConfig = DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === id);
  if (id === 'template_1' || id === 'template_2' || id === 'template_3' || templateConfig?.isFree) {
    return true;
  }

  // 1. Check live passed server unlocked list
  if (liveServerUnlockedIds && Array.isArray(liveServerUnlockedIds)) {
    if (liveServerUnlockedIds.includes(id)) {
      return true;
    }
  }

  // 2. Check cached server entitlements
  if (serverEntitlementCache && serverEntitlementCache.businessId === business.id) {
    // Cache valid for 5 minutes
    if (Date.now() - serverEntitlementCache.timestamp < 300000) {
      if (serverEntitlementCache.unlockedIds.has(id)) {
        return true;
      }
    }
  }

  // 3. Fallback check on business.templateSubscriptions (verified active & non-expired)
  const sub = business.templateSubscriptions?.[id];
  if (sub && sub.status === 'active') {
    const renewDate = new Date(sub.renewsAt).getTime();
    if (Date.now() <= renewDate) {
      return true;
    }
  }

  // 4. Tier rank inheritance check from business.templateSubscriptions
  if (!templateConfig) return false;

  const tierRank: Record<string, number> = {
    free: 0,
    professional: 1, // ₹8/mo
    executive: 2,    // ₹15/mo
    luxury: 3,       // ₹30/mo
  };

  const requiredRank = tierRank[templateConfig.collectionTier] || 1;

  if (business.templateSubscriptions) {
    for (const [subId, subData] of Object.entries(business.templateSubscriptions)) {
      if (subData.active && subData.status === 'active') {
        const renewDate = new Date(subData.renewsAt).getTime();
        if (Date.now() <= renewDate) {
          const subTemplateConfig = DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === subId);
          if (subTemplateConfig) {
            const subRank = tierRank[subTemplateConfig.collectionTier] || 1;
            if (subRank >= requiredRank) {
              return true;
            }
          }
        }
      }
    }
  }

  return false;
}

/**
 * Determines whether the watermark overlay should be displayed for a given template.
 * - Free templates (Templates 1, 2, 3 or isFree === true): NO watermark (false)
 * - Unlocked paid templates (payment completed): NO watermark (false)
 * - Locked paid templates (unpaid): SHOW watermark (true)
 */
export function shouldShowTemplateWatermark(
  templateId: InvoiceTemplateId,
  business: Business,
  liveServerUnlockedIds?: string[]
): boolean {
  const id = (
    templateId === 'standard'
      ? 'template_1'
      : templateId === 'minimal'
      ? 'template_2'
      : templateId === 'modern'
      ? 'template_3'
      : templateId
  ) as InvoiceTemplateId;

  const templateConfig = DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === id);
  if (!templateConfig || templateConfig.isFree || id === 'template_1' || id === 'template_2' || id === 'template_3') {
    return false;
  }

  const unlocked = isTemplateUnlocked(id, business, liveServerUnlockedIds);
  if (unlocked) {
    return false;
  }

  return true;
}

// Generate realistic sample invoice for live preview in Settings
export function generateSampleInvoice(business: Business): Invoice {
  return {
    id: 'sample_preview_inv',
    businessId: business.id || 'b_demo',
    invoiceNo: `${business.invoiceSettings.invoicePrefix || 'VY-2026-'}000842`,
    invoiceType: 'tax_invoice',
    invoiceDate: new Date().toISOString(),
    dueDate: new Date(Date.now() + 15 * 86400000).toISOString(),
    customerId: 'cust_sample',
    customerName: 'Aarav Sharma & Enterprises',
    customerPhone: '+91 98201 54321',
    customerGstin: '27AAECR2938K1Z5',
    customerAddress: 'Shop #14, Royal Commercial Complex, MG Road',
    customerStateCode: business.stateCode || '27',
    items: [
      {
        id: 'item_1',
        productId: 'p_1',
        productName: 'Premium Wireless Optical Barcode Scanner (Bluetooth + 2.4G)',
        sku: 'BCS-204-W',
        hsn: '8471',
        quantity: 2,
        unit: 'PCS',
        price: 2450,
        mrp: 2999,
        grossAmount: 4900,
        discountPercent: 5,
        discountAmount: 245,
        taxableAmount: 4655,
        gstRate: 18,
        cgstAmount: 418.95,
        sgstAmount: 418.95,
        igstAmount: 0,
        total: 5492.90,
      },
      {
        id: 'item_2',
        productId: 'p_2',
        productName: 'Thermal POS Receipt Rolls (80mm x 50m, Pack of 10)',
        sku: 'THM-80-50',
        hsn: '4811',
        quantity: 5,
        unit: 'PKT',
        price: 480,
        mrp: 650,
        grossAmount: 2400,
        discountPercent: 10,
        discountAmount: 240,
        taxableAmount: 2160,
        gstRate: 12,
        cgstAmount: 129.60,
        sgstAmount: 129.60,
        igstAmount: 0,
        total: 2419.20,
      },
      {
        id: 'item_3',
        productId: 'p_3',
        productName: 'Commercial Cash Drawer - Heavy Duty 5-Bill Slot Steel Lockable',
        sku: 'CD-5B-HD',
        hsn: '8303',
        quantity: 1,
        unit: 'PCS',
        price: 3800,
        mrp: 4500,
        grossAmount: 3800,
        discountPercent: 0,
        discountAmount: 0,
        taxableAmount: 3800,
        gstRate: 18,
        cgstAmount: 342,
        sgstAmount: 342,
        igstAmount: 0,
        total: 4484.00,
      },
    ],
    subtotal: 11100,
    itemDiscountTotal: 485,
    billDiscountMode: 'percentage',
    billDiscountValue: 2,
    billDiscountAmount: 212.30,
    couponCode: 'WELCOMEGST',
    couponDiscount: 100,
    discount: 797.30,
    taxableAmount: 10302.70,
    isInterState: false,
    cgstAmount: 890.55,
    sgstAmount: 890.55,
    igstAmount: 0,
    otherCharges: 150,
    roundOff: -0.80,
    grandTotal: 12233.00,
    paymentStatus: 'paid',
    paymentMethod: 'upi',
    amountPaid: 12233.00,
    balanceDue: 0,
    notes: 'Payment received successfully via UPI. Goods inspected and dispatched with warranty certificate.',
    createdAt: new Date().toISOString(),
    taxBreakdownByRate: [
      {
        gstRate: 12,
        taxableAmount: 2160,
        cgstAmount: 129.60,
        sgstAmount: 129.60,
        igstAmount: 0,
        totalTax: 259.20,
      },
      {
        gstRate: 18,
        taxableAmount: 8142.70,
        cgstAmount: 760.95,
        sgstAmount: 760.95,
        igstAmount: 0,
        totalTax: 1521.90,
      },
    ],
    templateId: business.invoiceSettings.template || 'template_1',
  };
}

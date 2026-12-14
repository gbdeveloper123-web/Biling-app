import React, { useState, useMemo } from 'react';
import {
  Settings,
  Building,
  CreditCard,
  FileText,
  Save,
  Database,
  Upload,
  Download,
  CheckCircle,
  QrCode,
  Sun,
  Moon,
  Monitor,
  Palette,
  Sparkles,
  Globe,
  ScanLine,
  Check,
  Shield,
  GitBranch,
  Lock,
  CheckCircle2,
  RefreshCw,
  LogOut,
  Eye,
  Image as ImageIcon,
  AlertCircle,
  Crown,
  LayoutTemplate,
  X,
  Search,
  ShoppingCart,
  MessageSquare,
  MapPin,
  Scale,
  PenTool,
  Plus,
  Edit3,
  ArrowRightLeft,
  Trash2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { INDIAN_STATES, formatCurrency } from '../utils/formatters';
import {
  BusinessType,
  InvoiceTemplateId,
  SubscriptionTier,
  TemplatePricingConfig,
} from '../types';
import { SUPPORTED_LANGUAGES } from '../utils/translations';
import { EntitlementGuard } from '../components/EntitlementGuard';
import { FEATURE_METADATA, SubscriptionPlanId, UserCustomClaims } from '../types/entitlement';
import { getStoredCustomClaims, syncUserCustomClaims } from '../services/entitlementClient';
import {
  DEFAULT_INVOICE_TEMPLATES,
  isTemplateUnlocked,
  generateSampleInvoice,
} from '../services/invoiceTemplateService';
import { InvoicePrintModal } from '../components/InvoicePrintModal';
import { SubscriptionPlansSection } from '../components/SubscriptionPlansSection';
import { WhatsAppConnectPanel } from '../components/WhatsAppConnectPanel';
import { FirebaseIntegrationPanel } from '../components/FirebaseIntegrationPanel';
import { GstProfileManagementPanel } from '../components/GstProfileManagementPanel';
import { FileUploadDropzone } from '../components/FileUploadDropzone';

type SettingsSectionId =
  | 'profile'
  | 'tax_legal'
  | 'contact_address'
  | 'logo_signature'
  | 'invoice_templates'
  | 'invoice_customizer'
  | 'bank'
  | 'pos'
  | 'display'
  | 'language'
  | 'whatsapp_connect'
  | 'firebase_integration'
  | 'subscription'
  | 'account_security';

const SETTINGS_NAV_SECTIONS: {
  id: SettingsSectionId;
  num: string;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'profile',
    num: '01',
    label: 'Business Profile',
    subtitle: 'Store name, owner, type & logo',
    icon: Building,
  },
  {
    id: 'tax_legal',
    num: '02',
    label: 'GST & Tax Registration',
    subtitle: 'Regular GST, Composition & Non-GST profile',
    icon: Scale,
  },
  {
    id: 'contact_address',
    num: '03',
    label: 'Contact & Address',
    subtitle: 'Phone, email, city, PIN & website',
    icon: MapPin,
  },
  {
    id: 'logo_signature',
    num: '04',
    label: 'Logo & Digital Signature',
    subtitle: 'Drag & drop logo, signature & alignment',
    icon: PenTool,
  },
  {
    id: 'invoice_templates',
    num: '05',
    label: 'Invoice Templates',
    subtitle: 'Free, Professional, Executive & Luxury',
    icon: LayoutTemplate,
  },
  {
    id: 'invoice_customizer',
    num: '06',
    label: 'Invoice Customizer',
    subtitle: '11 live toggles + Delivery Through',
    icon: FileText,
  },
  {
    id: 'bank',
    num: '07',
    label: 'Bank & UPI QR Settings',
    subtitle: 'Bank account, IFSC & dynamic UPI QR',
    icon: CreditCard,
  },
  {
    id: 'pos',
    num: '08',
    label: 'POS & Billing Preferences',
    subtitle: 'Scanner, paper size, tax & auto-print',
    icon: ScanLine,
  },
  {
    id: 'display',
    num: '09',
    label: 'Display & Theme',
    subtitle: 'Light, Dark & System appearance',
    icon: Palette,
  },
  {
    id: 'language',
    num: '10',
    label: 'Language (भाषा)',
    subtitle: 'English, Hindi, Hinglish, Marathi, Gujarati',
    icon: Globe,
  },
  {
    id: 'whatsapp_connect',
    num: '11',
    label: 'WhatsApp Connect',
    subtitle: 'Direct Click-to-Chat & Cloud API',
    icon: MessageSquare,
  },
  {
    id: 'firebase_integration',
    num: '12',
    label: 'Firebase & Cloud Integration',
    subtitle: 'Cloud SDK, Realtime DB & modules sync',
    icon: Database,
  },
  {
    id: 'subscription',
    num: '13',
    label: 'Subscription & Claims',
    subtitle: 'Active plan, quotas & entitlements',
    icon: Shield,
  },
  {
    id: 'account_security',
    num: '14',
    label: 'Account & Security',
    subtitle: 'Session security, 30-day rule & Delete Account',
    icon: Lock,
  },
];

export const SettingsView: React.FC = () => {
  const {
    business,
    updateBusiness,
    exportDataJson,
    themeMode,
    setThemeMode,
    darkMode,
    language,
    setLanguage,
    barcodeScannerEnabled,
    setBarcodeScannerEnabled,
    logoutUser,
    addToCart,
    isInCart,
    setActiveView,
    subscriptionLifecycle,
    openAdditionalWork,
    authUser,
    currentStaff,
  } = useShop();

  const [activeTab, setActiveTab] = useState<SettingsSectionId>(() => {
    const requested = localStorage.getItem('vyaparise_open_settings_tab');
    if (requested) {
      localStorage.removeItem('vyaparise_open_settings_tab');
      if (requested === 'delete_account') return 'account_security';
      if (SETTINGS_NAV_SECTIONS.some((s) => s.id === requested)) {
        return requested as SettingsSectionId;
      }
    }
    return 'profile';
  });

  // Safely redirect any legacy deep links for moved sections into Additional Work
  React.useEffect(() => {
    const legacyTarget = localStorage.getItem('vyaparise_open_settings_tab');
    if (!legacyTarget) return;
    if (legacyTarget === 'data_migration') {
      localStorage.removeItem('vyaparise_open_settings_tab');
      openAdditionalWork('data_migration');
    } else if (legacyTarget === 'branches') {
      localStorage.removeItem('vyaparise_open_settings_tab');
      openAdditionalWork('branches');
    } else if (legacyTarget === 'backup') {
      localStorage.removeItem('vyaparise_open_settings_tab');
      openAdditionalWork('backup');
    } else if (legacyTarget === 'legal_privacy') {
      localStorage.removeItem('vyaparise_open_settings_tab');
      openAdditionalWork('legal');
    }
  }, [openAdditionalWork]);

  // Custom Claims & Subscription Entitlements
  const [claims, setClaims] = useState<UserCustomClaims | null>(() => getStoredCustomClaims());
  const [syncingClaims, setSyncingClaims] = useState(false);

  // Account Deletion (30-Day Grace Period & Inactivity Rule) State
  const [deleteReason, setDeleteReason] = useState<string>('Temporarily closing shop / business');
  const [deleteFeedback, setDeleteFeedback] = useState<string>('');
  const [deleteConfirmText, setDeleteConfirmText] = useState<string>('');
  const [deleteBannerMsg, setDeleteBannerMsg] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Auto-sync claims on mount
  React.useEffect(() => {
    syncUserCustomClaims().then((c) => {
      if (c) setClaims(c);
    });
  }, [business.plan]);

  const handleRefreshClaims = async () => {
    setSyncingClaims(true);
    const updated = await syncUserCustomClaims();
    if (updated) setClaims(updated);
    setSyncingClaims(false);
  };

  // Business Profile Form
  const [name, setName] = useState(business.name);
  const [tagline, setTagline] = useState(business.tagline);
  const [ownerName, setOwnerName] = useState(business.ownerName);
  const [phone, setPhone] = useState(business.phone);
  const [email, setEmail] = useState(business.email);
  const [address, setAddress] = useState(business.address);
  const [city, setCity] = useState(business.city);
  const [stateCode, setStateCode] = useState(business.stateCode);
  const [pinCode, setPinCode] = useState(business.pinCode);
  const [gstRegistrationStatus, setGstRegistrationStatus] = useState<
    'regular' | 'composition' | 'unregistered'
  >(business.gstin ? 'regular' : 'unregistered');
  const [gstin, setGstin] = useState(business.gstin || '');
  const [pan, setPan] = useState(business.pan || '');
  const [udyam, setUdyam] = useState(business.udyam || '');
  const [businessType, setBusinessType] = useState<BusinessType>(business.businessType);
  const [logo, setLogo] = useState(business.logo || '');
  const [logoSize, setLogoSize] = useState<'small' | 'medium' | 'large'>(
    business.invoiceSettings.logoSize || 'medium'
  );
  const [logoPosition, setLogoPosition] = useState<'left' | 'center' | 'right'>(
    business.invoiceSettings.logoPosition || 'left'
  );
  const [website, setWebsite] = useState(business.website || '');

  // POS Preferences State
  const [defaultPrintFormat, setDefaultPrintFormat] = useState<'a4' | 'thermal_80' | 'thermal_58'>(
    'a4'
  );
  const [defaultTaxMode, setDefaultTaxMode] = useState<'exclusive' | 'inclusive'>('exclusive');
  const [defaultPaymentMode, setDefaultPaymentMode] = useState<'cash' | 'upi' | 'card' | 'credit'>(
    'upi'
  );
  const [autoPrintInvoice, setAutoPrintInvoice] = useState(false);

  // Bank & UPI
  const [bankName, setBankName] = useState(business.bankDetails.bankName);
  const [accountNo, setAccountNo] = useState(business.bankDetails.accountNo);
  const [ifsc, setIfsc] = useState(business.bankDetails.ifsc);
  const [branch, setBranch] = useState(business.bankDetails.branch);
  const [accountHolder, setAccountHolder] = useState(
    business.bankDetails.accountHolder || business.ownerName || ''
  );
  const [upiId, setUpiId] = useState(business.upiId || '');
  const [sampleQrAmount, setSampleQrAmount] = useState(1250);

  // Invoice Customization
  const [invoicePrefix, setInvoicePrefix] = useState(
    business.invoiceSettings.invoicePrefix || 'VY-2026-'
  );
  const [terms, setTerms] = useState(business.invoiceSettings.terms);
  const [footerNotes, setFooterNotes] = useState(business.invoiceSettings.footerNotes);
  const [showLogo, setShowLogo] = useState(business.invoiceSettings.showLogo !== false);
  const [showWebsite, setShowWebsite] = useState(business.invoiceSettings.showWebsite !== false);
  const [showEmail, setShowEmail] = useState(business.invoiceSettings.showEmail !== false);
  const [showPhone, setShowPhone] = useState(business.invoiceSettings.showPhone !== false);
  const [showBankDetails, setShowBankDetails] = useState(business.invoiceSettings.showBankDetails);
  const [showUpiQr, setShowUpiQr] = useState(business.invoiceSettings.showUpiQr);
  const [showSignature, setShowSignature] = useState(
    business.invoiceSettings.showSignature !== false
  );
  const [showTerms, setShowTerms] = useState(business.invoiceSettings.showTerms !== false);
  const [showPaymentStatus, setShowPaymentStatus] = useState(
    business.invoiceSettings.showPaymentStatus !== false
  );
  const [showFooterMessage, setShowFooterMessage] = useState(
    business.invoiceSettings.showFooterMessage !== false
  );
  const [pdfGenerationEnabled, setPdfGenerationEnabled] = useState(
    business.invoiceSettings.pdfGenerationEnabled !== false
  );
  const [invoiceTemplate, setInvoiceTemplate] = useState<InvoiceTemplateId>(
    business.invoiceSettings.template || 'template_1'
  );
  const [themeColor, setThemeColor] = useState(
    business.invoiceSettings.themeColor || '#0984E3'
  );
  const [showPoweredBy, setShowPoweredBy] = useState(
    business.invoiceSettings.showPoweredBy !== false
  );
  const [showAmountInWords, setShowAmountInWords] = useState(
    business.invoiceSettings.showAmountInWords !== false
  );
  const [showHsn, setShowHsn] = useState(business.invoiceSettings.showHsn !== false);
  const [showDeliveryThrough, setShowDeliveryThrough] = useState(
    business.invoiceSettings.showDeliveryThrough !== false
  );
  const [signatureTitle, setSignatureTitle] = useState(
    business.invoiceSettings.signatureTitle || 'Authorized Signatory'
  );
  const [signatureImage, setSignatureImage] = useState(
    business.signatureImage || business.invoiceSettings.signatureImage || ''
  );
  const [authorizedSignatoryName, setAuthorizedSignatoryName] = useState(
    business.authorizedSignatoryName ||
      business.invoiceSettings.authorizedSignatoryName ||
      business.ownerName ||
      ''
  );

  // Template Filtering & Search
  const [templateTierFilter, setTemplateTierFilter] = useState<
    'all' | 'free' | 'professional' | 'executive' | 'luxury'
  >('all');
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');

  // Preview & Subscription Modals
  const [previewModalTemplate, setPreviewModalTemplate] = useState<InvoiceTemplateId | null>(null);
  const [subscribingTemplate, setSubscribingTemplate] = useState<TemplatePricingConfig | null>(
    null
  );
  const [subscribingLoading, setSubscribingLoading] = useState(false);
  const [subscribingPaymentMethod, setSubscribingPaymentMethod] = useState<
    'upi' | 'card' | 'net_banking'
  >('upi');
  const [subscribingUtr, setSubscribingUtr] = useState('');
  const [subscriptionSuccessMessage, setSubscriptionSuccessMessage] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // GSTIN Validation & Automatic State Code Detection
  const gstinValidation = useMemo(() => {
    if (!gstin.trim()) return { valid: true, message: 'Optional for unregistered stores' };
    const clean = gstin.trim().toUpperCase();
    const regex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    const prefixCode = clean.slice(0, 2);
    const matchedState = INDIAN_STATES.find((s) => s.code === prefixCode);
    if (regex.test(clean)) {
      return {
        valid: true,
        message: `Valid 15-Digit GSTIN • Detected State: ${matchedState ? `${matchedState.name} (${prefixCode})` : prefixCode}`,
      };
    }
    return {
      valid: false,
      message: 'Format: 2-digit State Code + 10-char PAN + Entity + Z + Checksum (e.g. 09MSHPK3722J1Z9)',
    };
  }, [gstin]);

  // UPI ID Validation
  const upiValidation = useMemo(() => {
    if (!upiId.trim()) return { valid: true, message: 'Enter a valid VPA (e.g. store@okaxis)' };
    const ok = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(upiId.trim());
    return {
      valid: ok,
      message: ok ? 'Verified UPI VPA format ready for dynamic QR generation' : 'UPI ID must include @handle (e.g. merchant@upi)',
    };
  }, [upiId]);

  // Instant Template Selection Handler
  const handleSelectTemplate = (tmplId: InvoiceTemplateId) => {
    setInvoiceTemplate(tmplId);
    updateBusiness({
      invoiceSettings: {
        ...business.invoiceSettings,
        template: tmplId,
      },
    });
    const found = DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === tmplId);
    setSubscriptionSuccessMessage(
      `Template changed to "${found?.name || tmplId}". This design is now active for all new bills.`
    );
    setTimeout(() => setSubscriptionSuccessMessage(null), 3500);
  };

  // Handle Subscribing to a Template via backend verification
  const handleExecuteSubscription = async () => {
    if (!subscribingTemplate) return;
    setSubscribingLoading(true);

    try {
      const token =
        localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch('/api/templates/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          businessId: business.id,
          templateId: subscribingTemplate.id,
          paymentMethod: subscribingPaymentMethod,
          utrNumber: subscribingUtr || `UTR-${Date.now().toString().slice(-8)}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to process subscription');
      }

      const existingSubs = business.templateSubscriptions || {};
      const updatedSubs = {
        ...existingSubs,
        [subscribingTemplate.id]: data.subscription,
      };

      const existingHistory = business.templatePaymentHistory || [];
      const updatedHistory = [data.paymentEntry, ...existingHistory];

      updateBusiness({
        templateSubscriptions: updatedSubs,
        templatePaymentHistory: updatedHistory,
        invoiceSettings: {
          ...business.invoiceSettings,
          template: subscribingTemplate.id,
        },
      });

      setInvoiceTemplate(subscribingTemplate.id);
      setSubscriptionSuccessMessage(
        `Subscribed to ${subscribingTemplate.name}! Monthly price: ₹${subscribingTemplate.monthlyPrice}. Set as your active invoice design.`
      );
      setSubscribingTemplate(null);
      setTimeout(() => setSubscriptionSuccessMessage(null), 6000);
    } catch (err: any) {
      setSubscriptionSuccessMessage(`Subscription Notice: ${err.message}`);
    } finally {
      setSubscribingLoading(false);
    }
  };

  const handleSaveProfile = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const stObj = INDIAN_STATES.find((s) => s.code === stateCode);

    updateBusiness({
      name,
      tagline,
      ownerName,
      phone,
      email,
      address,
      city,
      state: stObj?.name || 'Maharashtra',
      stateCode,
      pinCode,
      gstin: gstRegistrationStatus === 'unregistered' ? undefined : gstin || undefined,
      pan: pan || undefined,
      udyam: udyam || undefined,
      businessType,
      logo: logo || undefined,
      website: website || undefined,
      signatureImage: signatureImage || undefined,
      authorizedSignatoryName: authorizedSignatoryName || undefined,
      upiId: upiId || undefined,
      bankDetails: {
        bankName,
        accountNo,
        ifsc,
        branch,
        accountHolder,
      },
      invoiceSettings: {
        ...business.invoiceSettings,
        invoicePrefix,
        terms,
        footerNotes,
        showLogo,
        logoSize,
        logoPosition,
        showWebsite,
        showEmail,
        showPhone,
        showBankDetails,
        showUpiQr,
        showSignature,
        signatureTitle,
        signatureImage: signatureImage || undefined,
        authorizedSignatoryName: authorizedSignatoryName || undefined,
        showTerms,
        showPaymentStatus,
        showFooterMessage,
        pdfGenerationEnabled,
        template: invoiceTemplate,
        themeColor,
        showPoweredBy,
        showAmountInWords,
        showHsn,
        showDeliveryThrough,
      },
    });

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleExportBackup = () => {
    const jsonStr = exportDataJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `VYAPARRISE_Backup_${business.name.replace(/\s+/g, '_')}_${
      new Date().toISOString().split('T')[0]
    }.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const activeNavMeta =
    SETTINGS_NAV_SECTIONS.find((s) => s.id === activeTab) || SETTINGS_NAV_SECTIONS[0];

  const deletionState = business.accountDeletionState;
  const isScheduledForDeletion = deletionState?.status === 'scheduled_for_deletion';

  const deletionCountdown = useMemo(() => {
    if (!isScheduledForDeletion || !deletionState?.scheduledPermanentDeletionAt) {
      return null;
    }
    const nowMs = Date.now();
    const targetMs = new Date(deletionState.scheduledPermanentDeletionAt).getTime();
    const diffMs = Math.max(0, targetMs - nowMs);
    const daysRemaining = Math.ceil(diffMs / 86400000);
    const hoursRemaining = Math.ceil((diffMs % 86400000) / 3600000);
    return {
      daysRemaining,
      hoursRemaining,
      isExpired: diffMs <= 0,
      requestedDateFormatted: new Date(deletionState.requestedAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      permanentDeleteDateFormatted: new Date(
        deletionState.scheduledPermanentDeletionAt
      ).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      lastActivityFormatted: deletionState.lastLoginAt
        ? new Date(deletionState.lastLoginAt).toLocaleString('en-IN')
        : deletionState.lastActivityAt
        ? new Date(deletionState.lastActivityAt).toLocaleString('en-IN')
        : 'No login since deletion request',
    };
  }, [isScheduledForDeletion, deletionState]);

  const handleScheduleAccountDeletion = (logoutImmediately = false) => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteBannerMsg({
        type: 'error',
        text: 'Please type DELETE in capital letters to confirm scheduling your account for deletion.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const thirtyDaysLaterIso = new Date(Date.now() + 30 * 86400000).toISOString();

    updateBusiness({
      accountDeletionState: {
        status: 'scheduled_for_deletion',
        requestedAt: nowIso,
        scheduledPermanentDeletionAt: thirtyDaysLaterIso,
        lastActivityAt: nowIso,
        lastLoginAt: nowIso,
        reason: deleteReason,
        feedback: deleteFeedback.trim() || undefined,
        requestedBy: business.ownerName || 'Business Owner',
      },
    });

    setDeleteConfirmText('');
    setDeleteBannerMsg({
      type: 'warning',
      text: 'Your account has been scheduled for deletion. It will remain retained for 30 days — if you do not log in within 30 days, your account and all associated data will be permanently deleted.',
    });

    if (logoutImmediately) {
      setTimeout(() => {
        logoutUser();
      }, 400);
    }
  };

  const handleCancelAccountDeletion = () => {
    const nowIso = new Date().toISOString();
    updateBusiness({
      accountDeletionState: {
        status: 'active',
        requestedAt: deletionState?.requestedAt || nowIso,
        scheduledPermanentDeletionAt: deletionState?.scheduledPermanentDeletionAt || nowIso,
        lastActivityAt: nowIso,
        lastLoginAt: nowIso,
        cancelledAt: nowIso,
        reason: deletionState?.reason || 'Restored by business owner',
        requestedBy: deletionState?.requestedBy || business.ownerName || 'Business Owner',
      },
    });
    setDeleteBannerMsg({
      type: 'success',
      text: 'Account deletion request has been cancelled — your business account is active and restored.',
    });
  };

  return (
    <div className="vy-view-container space-y-4 sm:space-y-5 pb-12">
      {/* Top 30-Day No-Login Scheduled Deletion Alert Banner */}
      {isScheduledForDeletion && deletionCountdown && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider">
                  Account Scheduled for Deletion • {deletionCountdown.daysRemaining} Days Left
                </span>
                <span className="text-[11px] font-bold text-rose-800 dark:text-rose-200">
                  Permanent Deletion Date (If No Login): {deletionCountdown.permanentDeleteDateFormatted}
                </span>
              </div>
              <p className="text-xs font-black text-rose-950 dark:text-rose-100">
                30-Day Grace Period Active — Permanent Deletion If You Do Not Log In Within 30 Days
              </p>
              <p className="text-[11px] text-rose-700 dark:text-rose-300">
                Requested on {deletionCountdown.requestedDateFormatted}. If you do not log in within 30 days (before{' '}
                <strong>{deletionCountdown.permanentDeleteDateFormatted}</strong>), your account will be permanently deleted. Logging in within 30 days automatically restores your account.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCancelAccountDeletion}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition cursor-pointer shadow-xs"
            >
              Restore Account
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('account_security')}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-bold transition cursor-pointer"
            >
              Details
            </button>
          </div>
        </div>
      )}
      {/* Top Header Bar */}
      <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] text-[10px] font-black uppercase tracking-wider">
              <Settings className="w-3.5 h-3.5" />
              Business &amp; Software Configuration (14 Sections)
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
              Plan: {business.plan}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1">
            Settings, Business Profile &amp; Live Invoice Customizer
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage business identity, GST registration, logo &amp; signature, invoice templates, UPI QR, POS, WhatsApp, Firebase, subscription, and account security.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {savedSuccess && (
            <span className="flex items-center gap-1.5 px-3 py-2 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 rounded-xl text-xs font-bold">
              <CheckCircle className="w-4 h-4" /> Changes Saved!
            </span>
          )}

          <button
            type="button"
            onClick={() => handleSaveProfile()}
            className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save All Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              window.history.pushState({}, '', '/legal/terms-and-conditions');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#0984E3] text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <span>Terms &amp; Conditions</span>
          </button>

          <button
            type="button"
            onClick={logoutUser}
            className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* MOBILE DROPDOWN SECTION SELECTOR */}
      <div className="lg:hidden bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-3.5 shadow-2xs">
        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
          Select Settings Section ({activeNavMeta.num} — {activeNavMeta.label})
        </label>
        <select
          value={activeTab}
          onChange={(e) => setActiveTab(e.target.value as SettingsSectionId)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#202B33] text-xs font-black text-slate-900 dark:text-white"
        >
          {SETTINGS_NAV_SECTIONS.map((sec) => (
            <option key={sec.id} value={sec.id}>
              {sec.num}. {sec.label} — {sec.subtitle}
            </option>
          ))}
        </select>
      </div>

      {/* MAIN WORKSPACE: LEFT SIDEBAR NAVIGATION (DESKTOP) + RIGHT ACTIVE PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar Navigation (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3 bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] p-2.5 shadow-2xs space-y-1 sticky top-4">
          <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Settings Directory
            </span>
          </div>
          {SETTINGS_NAV_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isSelected = activeTab === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveTab(sec.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition flex items-start gap-2.5 cursor-pointer ${
                  isSelected
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#202B33]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isSelected ? 'text-white' : 'text-[#0984E3] dark:text-[#00CEC9]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black truncate">{sec.label}</span>
                    <span
                      className={`text-[9px] font-mono font-bold ${
                        isSelected ? 'text-white/80' : 'text-slate-400'
                      }`}
                    >
                      {sec.num}
                    </span>
                  </div>
                  <p
                    className={`text-[10px] truncate ${
                      isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {sec.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Active Section Content */}
        <div className="lg:col-span-9 bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs p-4 sm:p-6">
          <form onSubmit={handleSaveProfile} className="space-y-6">
            {/* =============================================================== */}
            {/* SECTION 1: BUSINESS PROFILE                                     */}
            {/* =============================================================== */}
            {activeTab === 'profile' && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                      Section 01 • Core Identity
                    </span>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Business Profile &amp; Store Identity
                    </h3>
                    <p className="text-xs text-slate-500">
                      Configure your store name, tagline, owner name, business category, and brand logo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('tax_legal')}
                    className="px-3.5 py-2 rounded-xl bg-[#0984E3]/10 hover:bg-[#0984E3]/20 text-[#0984E3] dark:text-[#00CEC9] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>GST &amp; Tax Registration</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Business / Store Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Tagline / Store Subtitle
                    </label>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="e.g. Wholesale & Retail GST Superstore"
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Owner / Proprietor Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Business Category / Type
                    </label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="Kirana / Grocery">Kirana / Grocery Store</option>
                      <option value="Supermarket / Mart">Supermarket / Retail Mart</option>
                      <option value="Electronics & Mobile">Electronics &amp; Mobile</option>
                      <option value="Medical / Pharmacy">Medical / Pharmacy</option>
                      <option value="Garments & Apparel">Garments &amp; Apparel</option>
                      <option value="Hardware & Electricals">Hardware &amp; Electricals</option>
                      <option value="Wholesale Distributor">Wholesale Distributor</option>
                      <option value="General Retail">General Retail</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Website / Online Store URL
                    </label>
                    <input
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://yourstore.in"
                      className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <FileUploadDropzone
                  label="Business / Shop Logo (Drag & Drop or Choose File)"
                  helperText="Supports PNG, JPG, JPEG, WEBP up to 2MB — automatically appears on GST Invoices"
                  value={logo}
                  onChange={(dataUrl) => setLogo(dataUrl)}
                  maxSizeMb={2}
                  aspectRatioHint="Square / Horizontal Logo"
                />
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 2: GST & TAX REGISTRATION                               */}
            {/* =============================================================== */}
            {activeTab === 'tax_legal' && (
              <div className="space-y-6">
                <GstProfileManagementPanel />
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 3: CONTACT & ADDRESS                                    */}
            {/* =============================================================== */}
            {activeTab === 'contact_address' && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                    Section 03 • Store Location &amp; Contact
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Contact Details &amp; Billing Address
                  </h3>
                  <p className="text-xs text-slate-500">
                    Printed on customer tax invoices, delivery challans, and WhatsApp share links.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Business Phone / WhatsApp Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Business Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Street Address / Building / Market *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      City / District *
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      State
                    </label>
                    <select
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      {INDIAN_STATES.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      PIN Code *
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 4: LOGO & DIGITAL SIGNATURE                             */}
            {/* =============================================================== */}
            {activeTab === 'logo_signature' && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                    Section 04 • Brand Assets &amp; Signatory
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Business Logo &amp; Digital Signature Studio
                  </h3>
                  <p className="text-xs text-slate-500">
                    Drag and drop your store logo and authorized signatory stamp, configure size &amp; alignment, and preview live placement.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-3">
                    <FileUploadDropzone
                      label="Business Logo (PNG, JPG, WEBP — Max 2MB)"
                      helperText="Displayed in the header of A4 and Thermal GST invoices"
                      value={logo}
                      onChange={(dataUrl) => setLogo(dataUrl)}
                      maxSizeMb={2}
                      aspectRatioHint="Header Logo"
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Logo Size
                        </label>
                        <select
                          value={logoSize}
                          onChange={(e) => setLogoSize(e.target.value as any)}
                          className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="small">Small</option>
                          <option value="medium">Medium</option>
                          <option value="large">Large</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Logo Position
                        </label>
                        <select
                          value={logoPosition}
                          onChange={(e) => setLogoPosition(e.target.value as any)}
                          className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <FileUploadDropzone
                      label="Authorized Signatory Signature / Stamp (Max 2MB)"
                      helperText="PNG with transparent background recommended for clean invoice footer"
                      value={signatureImage}
                      onChange={(dataUrl) => setSignatureImage(dataUrl)}
                      maxSizeMb={2}
                      aspectRatioHint="Footer Signature"
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Signatory Name
                        </label>
                        <input
                          type="text"
                          value={authorizedSignatoryName}
                          onChange={(e) => setAuthorizedSignatoryName(e.target.value)}
                          placeholder="e.g. Gaurav Bhardwaj"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Signatory Title
                        </label>
                        <input
                          type="text"
                          value={signatureTitle}
                          onChange={(e) => setSignatureTitle(e.target.value)}
                          placeholder="Authorized Signatory"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Placement Preview */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                      Live Invoice Header &amp; Footer Placement Preview
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Size: <strong className="uppercase">{logoSize}</strong> • Position:{' '}
                      <strong className="uppercase">{logoPosition}</strong>
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                    {/* Simulated Header */}
                    <div
                      className={`flex flex-col gap-2 pb-3 border-b border-slate-200 dark:border-slate-800 ${
                        logoPosition === 'center'
                          ? 'items-center text-center'
                          : logoPosition === 'right'
                          ? 'items-end text-right'
                          : 'items-start text-left'
                      }`}
                    >
                      {logo ? (
                        <img
                          src={logo}
                          alt="Header Logo Preview"
                          className={`object-contain rounded border border-slate-200 p-1 bg-white ${
                            logoSize === 'small'
                              ? 'h-10'
                              : logoSize === 'large'
                              ? 'h-20'
                              : 'h-14'
                          }`}
                        />
                      ) : (
                        <div className="px-3 py-1.5 rounded bg-blue-50 text-[#0984E3] text-[11px] font-black">
                          {name || 'YOUR BUSINESS LOGO'}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-black text-slate-900 dark:text-white">{name}</p>
                        <p className="text-[11px] text-slate-500">
                          {address}, {city} • GSTIN: {gstin || 'Unregistered'}
                        </p>
                      </div>
                    </div>

                    {/* Simulated Footer Signatory */}
                    <div className="flex items-center justify-between pt-2 text-xs">
                      <div className="text-[11px] text-slate-500">
                        <p className="font-bold text-slate-700 dark:text-slate-300">
                          Customer Acknowledgement
                        </p>
                        <p>{footerNotes || 'Thank you for your business!'}</p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="text-[10px] font-bold text-slate-500">For {name}</p>
                        {signatureImage ? (
                          <img
                            src={signatureImage}
                            alt="Signatory Preview"
                            className="h-10 object-contain ml-auto bg-white rounded px-2 border border-slate-200"
                          />
                        ) : (
                          <div className="h-8 w-28 ml-auto border-b border-dashed border-slate-400" />
                        )}
                        <p className="text-[11px] font-black text-slate-900 dark:text-white">
                          {authorizedSignatoryName || ownerName}
                        </p>
                        <p className="text-[10px] text-slate-500">{signatureTitle}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 5: INVOICE TEMPLATES (21 DESIGNS)                       */}
            {/* =============================================================== */}
            {activeTab === 'invoice_templates' && (
              <div className="space-y-6">
                {subscriptionSuccessMessage && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-bold">{subscriptionSuccessMessage}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubscriptionSuccessMessage(null)}
                      className="text-emerald-700 font-bold text-xs cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                      Section 05 • A4 GST &amp; Thermal Receipt Designs
                    </span>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Invoice Design Templates (Free, Professional, Executive &amp; Luxury)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Select, preview, and set your default template for A4 GST Invoices and Thermal 58mm / 80mm Receipts.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">Active Default:</span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950 text-[#0984E3] border border-blue-200 dark:border-blue-800">
                      {DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === invoiceTemplate)?.name ||
                        invoiceTemplate}
                    </span>
                  </div>
                </div>

                {/* Tier Filter Tabs & Search */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    {[
                      { id: 'all', label: 'All (21)' },
                      { id: 'free', label: 'Free (3)' },
                      { id: 'professional', label: 'Professional ₹8 (6)' },
                      { id: 'executive', label: 'Executive ₹15 (6)' },
                      { id: 'luxury', label: 'Luxury ₹30 (6)' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTemplateTierFilter(tab.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                          templateTierFilter === tab.id
                            ? 'bg-[#0984E3] text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search template name..."
                      value={templateSearchQuery}
                      onChange={(e) => setTemplateSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>

                {/* Template Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {DEFAULT_INVOICE_TEMPLATES.filter((tmpl) => {
                    if (
                      templateTierFilter !== 'all' &&
                      tmpl.collectionTier !== templateTierFilter
                    ) {
                      return false;
                    }
                    if (templateSearchQuery.trim()) {
                      const q = templateSearchQuery.toLowerCase();
                      return (
                        tmpl.name.toLowerCase().includes(q) ||
                        tmpl.subtitle.toLowerCase().includes(q) ||
                        tmpl.description.toLowerCase().includes(q)
                      );
                    }
                    return true;
                  }).map((tmpl) => {
                    const isSelected = invoiceTemplate === tmpl.id;
                    const unlocked = isTemplateUnlocked(tmpl.id, business);

                    return (
                      <div
                        key={tmpl.id}
                        className={`rounded-2xl border-2 transition p-4 flex flex-col justify-between bg-white dark:bg-slate-900 ${
                          isSelected
                            ? 'border-[#0984E3] shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div className="h-24 rounded-xl border border-slate-200 bg-slate-50 p-2.5 mb-3 flex flex-col justify-between relative overflow-hidden">
                            <div
                              className="h-4 rounded px-2 flex items-center justify-between text-[8px] font-bold text-white uppercase"
                              style={{ backgroundColor: tmpl.accentColor }}
                            >
                              <span>{tmpl.name}</span>
                              <span>A4 / THERMAL</span>
                            </div>
                            <div className="space-y-1 my-auto">
                              <div className="h-1.5 w-full bg-slate-200 rounded" />
                              <div className="h-1.5 w-2/3 bg-slate-200 rounded" />
                            </div>
                            <div className="flex justify-between items-center pt-1 border-t border-slate-200 text-[8px] font-bold">
                              <span className="text-slate-600">Grand Total</span>
                              <span style={{ color: tmpl.accentColor }}>₹12,233.00</span>
                            </div>
                          </div>

                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div>
                              <h4 className="font-black text-xs text-slate-900 dark:text-white">
                                {tmpl.name}
                              </h4>
                              <p className="text-[10.5px] text-slate-500">{tmpl.subtitle}</p>
                            </div>
                            <span
                              className={`text-[9.5px] font-black px-2 py-0.5 rounded-full uppercase ${
                                tmpl.isFree
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : unlocked
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {tmpl.isFree ? 'FREE' : unlocked ? 'UNLOCKED' : `₹${tmpl.monthlyPrice}/mo`}
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-500 line-clamp-2 mb-3">
                            {tmpl.description}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewModalTemplate(tmpl.id)}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>

                          {isSelected ? (
                            <button
                              type="button"
                              disabled
                              className="flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black bg-blue-50 text-[#0984E3] border border-blue-200 flex items-center justify-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Default Active
                            </button>
                          ) : tmpl.isFree || unlocked ? (
                            <button
                              type="button"
                              onClick={() => handleSelectTemplate(tmpl.id)}
                              className="flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black bg-[#0984E3] hover:bg-[#0770C2] text-white cursor-pointer"
                            >
                              Set Default
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSubscribingTemplate(tmpl)}
                              className="flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black bg-amber-500 hover:bg-amber-600 text-slate-950 flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Lock className="w-3 h-3" /> Unlock ₹{tmpl.monthlyPrice}/mo
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 6: INVOICE CUSTOMIZER (11 SWITCHES + LIVE PREVIEW)      */}
            {/* =============================================================== */}
            {activeTab === 'invoice_customizer' && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                      Section 06 • Real-Time Invoice Display Controls
                    </span>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Invoice Customizer &amp; Live Real-Time Preview
                    </h3>
                    <p className="text-xs text-slate-500">
                      Toggle any of the 11 independent invoice switches below (including Show Delivery Through) and watch the live invoice preview update immediately.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewModalTemplate(invoiceTemplate)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span>Open Full-Screen A4 / Thermal Preview</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Left 6 Cols: 11 Independent Switches + Prefix/Terms */}
                  <div className="xl:col-span-6 space-y-4">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                        11 Independent Invoice Display Switches
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          {
                            label: '1. Show Business Logo',
                            checked: showLogo,
                            onChange: setShowLogo,
                          },
                          {
                            label: '2. Show Website',
                            checked: showWebsite,
                            onChange: setShowWebsite,
                          },
                          {
                            label: '3. Show Email',
                            checked: showEmail,
                            onChange: setShowEmail,
                          },
                          {
                            label: '4. Show Phone Number',
                            checked: showPhone,
                            onChange: setShowPhone,
                          },
                          {
                            label: '5. Show Bank Details',
                            checked: showBankDetails,
                            onChange: setShowBankDetails,
                          },
                          {
                            label: '6. Show Dynamic UPI QR',
                            checked: showUpiQr,
                            onChange: setShowUpiQr,
                          },
                          {
                            label: '7. Show Authorized Signature',
                            checked: showSignature,
                            onChange: setShowSignature,
                          },
                          {
                            label: '8. Show Payment Status Stamp',
                            checked: showPaymentStatus,
                            onChange: setShowPaymentStatus,
                          },
                          {
                            label: '9. Show Terms & Conditions',
                            checked: showTerms,
                            onChange: setShowTerms,
                          },
                          {
                            label: '10. Show Footer Greeting',
                            checked: showFooterMessage,
                            onChange: setShowFooterMessage,
                          },
                        ].map((sw) => (
                          <label
                            key={sw.label}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#182026] border border-slate-200/80 dark:border-slate-800 cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200"
                          >
                            <span className="truncate">{sw.label}</span>
                            <input
                              type="checkbox"
                              checked={sw.checked}
                              onChange={(e) => sw.onChange(e.target.checked)}
                              className="w-4 h-4 rounded text-[#0984E3] focus:ring-[#0984E3]"
                            />
                          </label>
                        ))}

                        {/* 11. Show Delivery Through Highlighted Switch */}
                        <label className="sm:col-span-2 flex items-center justify-between gap-3 p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70 cursor-pointer">
                          <div>
                            <span className="text-xs font-black text-[#0984E3] dark:text-[#00CEC9] block">
                              11. Show &ldquo;Delivery Through&rdquo; Field (ON / OFF)
                            </span>
                            <span className="text-[10.5px] text-slate-600 dark:text-slate-400 block">
                              Controls whether &ldquo;Delivery Through&rdquo; is printed on customer invoices/PDFs. Turning OFF never deletes your saved delivery record.
                            </span>
                          </div>
                          <input
                            type="checkbox"
                            checked={showDeliveryThrough}
                            onChange={(e) => {
                              const nextVal = e.target.checked;
                              setShowDeliveryThrough(nextVal);
                              updateBusiness({
                                invoiceSettings: {
                                  ...business.invoiceSettings,
                                  showDeliveryThrough: nextVal,
                                },
                              });
                            }}
                            className="w-4 h-4 rounded text-[#0984E3] shrink-0"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Invoice Prefix, Theme Color, Terms & Footer */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Invoice Number Prefix
                        </label>
                        <input
                          type="text"
                          value={invoicePrefix}
                          onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                          className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Footer Greeting Message
                        </label>
                        <input
                          type="text"
                          value={footerNotes}
                          onChange={(e) => setFooterNotes(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Custom Terms &amp; Conditions
                        </label>
                        <textarea
                          rows={2}
                          value={terms}
                          onChange={(e) => setTerms(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right 6 Cols: Interactive Live Invoice Preview Sheet */}
                  <div className="xl:col-span-6 p-4 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                        Live Interactive GST Invoice Preview
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {invoicePrefix}00142
                      </span>
                    </div>

                    <div className="rounded-xl bg-white text-slate-900 p-4 shadow-sm border border-slate-200 space-y-3 text-[11px]">
                      {/* Header */}
                      <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-slate-200">
                        <div className="flex items-start gap-2.5">
                          {showLogo &&
                            (logo ? (
                              <img
                                src={logo}
                                alt="Logo"
                                className="w-11 h-11 object-contain rounded border border-slate-200 p-0.5"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-[#0984E3] text-white font-black flex items-center justify-center text-xs">
                                {(name || 'V').charAt(0)}
                              </div>
                            ))}
                          <div>
                            <p className="font-black text-xs text-slate-900">{name}</p>
                            <p className="text-[10px] text-slate-500">
                              {address}, {city} ({stateCode})
                            </p>
                            <div className="flex flex-wrap gap-x-2 text-[9.5px] text-slate-600 mt-0.5">
                              {showPhone && <span>Tel: {phone}</span>}
                              {showEmail && email && <span>• {email}</span>}
                              {showWebsite && website && <span>• {website}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded bg-[#0984E3] text-white font-black text-[9px] uppercase">
                            TAX INVOICE
                          </span>
                          <p className="font-mono font-bold text-[10px] mt-1">
                            #{invoicePrefix}00142
                          </p>
                          {showPaymentStatus && (
                            <span className="inline-block mt-1 px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-black text-[8.5px] uppercase">
                              PAID • VERIFIED
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Customer & Delivery Through Row */}
                      <div className="grid grid-cols-2 gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200 text-[10px]">
                        <div>
                          <span className="text-slate-400 font-bold uppercase block text-[8.5px]">
                            Billed To Customer
                          </span>
                          <p className="font-bold text-slate-800">Shree Ganesh Traders</p>
                          <p className="text-slate-500">GSTIN: 27AAECS1209B1Z5</p>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400 font-bold uppercase block text-[8.5px]">
                            Place of Supply &amp; Dispatch
                          </span>
                          <p className="font-bold text-slate-800">State Code: {stateCode}</p>
                          {showDeliveryThrough ? (
                            <p className="font-bold text-[#0984E3]">
                              Delivery Through: DTDC Express (#AWB-9941)
                            </p>
                          ) : (
                            <p className="text-slate-400 italic">
                              (Delivery Through hidden on print)
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Sample Item Table */}
                      <table className="w-full text-left border-collapse text-[10px]">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500 uppercase text-[9px]">
                            <th className="py-1">Item</th>
                            {showHsn && <th className="py-1">HSN</th>}
                            <th className="py-1 text-right">Qty</th>
                            <th className="py-1 text-right">Taxable</th>
                            <th className="py-1 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          <tr>
                            <td className="py-1.5 font-semibold">Premium Retail Pack 1kg</td>
                            {showHsn && <td className="py-1.5 font-mono">1905</td>}
                            <td className="py-1.5 text-right">2</td>
                            <td className="py-1.5 text-right font-mono">₹1,000.00</td>
                            <td className="py-1.5 text-right font-mono font-bold">₹1,180.00</td>
                          </tr>
                        </tbody>
                      </table>

                      {/* Bank, UPI QR & Signatory Footer */}
                      <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-200 text-[9.5px]">
                        <div className="col-span-7 space-y-1">
                          {showBankDetails && (
                            <div className="p-1.5 rounded bg-slate-50 border border-slate-200">
                              <span className="font-bold text-slate-700 block">
                                Bank: {bankName || 'HDFC Bank'}
                              </span>
                              <span className="font-mono text-slate-600">
                                A/C: {accountNo || '50200012345678'} • IFSC: {ifsc || 'HDFC0000123'}
                              </span>
                            </div>
                          )}
                          {showTerms && (
                            <p className="text-slate-500 line-clamp-2">
                              <strong>Terms:</strong> {terms}
                            </p>
                          )}
                          {showFooterMessage && (
                            <p className="font-bold text-slate-700">{footerNotes}</p>
                          )}
                        </div>

                        <div className="col-span-5 flex flex-col items-end justify-between text-right">
                          {showUpiQr && (
                            <div className="flex items-center gap-1.5 p-1 rounded border border-slate-200 bg-slate-50">
                              <QrCode className="w-7 h-7 text-[#0984E3]" />
                              <div className="text-left text-[8.5px]">
                                <span className="font-black block text-slate-800">Scan to Pay</span>
                                <span className="font-mono text-slate-500">
                                  {upiId || 'merchant@upi'}
                                </span>
                              </div>
                            </div>
                          )}

                          {showSignature && (
                            <div className="mt-2">
                              {signatureImage ? (
                                <img
                                  src={signatureImage}
                                  alt="Sign"
                                  className="h-7 object-contain ml-auto"
                                />
                              ) : (
                                <div className="w-20 border-b border-slate-400 ml-auto mb-0.5" />
                              )}
                              <span className="font-bold text-slate-800 block">
                                {signatureTitle}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 7: BANK & UPI QR SETTINGS                               */}
            {/* =============================================================== */}
            {activeTab === 'bank' && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                    Section 07 • Settlements &amp; Dynamic UPI QR
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Bank Account &amp; Dynamic UPI QR Settings
                  </h3>
                  <p className="text-xs text-slate-500">
                    Configure your settlement bank account and UPI VPA so every invoice prints a dynamic payable-amount QR code.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        UPI ID (VPA) for Dynamic Invoice QR *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. yourshop@okaxis or 9876543210@paytm"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <p
                        className={`text-[10.5px] mt-1 font-semibold ${
                          upiValidation.valid ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      >
                        {upiValidation.message}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Account Holder Name
                        </label>
                        <input
                          type="text"
                          value={accountHolder}
                          onChange={(e) => setAccountHolder(e.target.value)}
                          className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Bank Name
                        </label>
                        <input
                          type="text"
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Bank Account Number
                        </label>
                        <input
                          type="text"
                          value={accountNo}
                          onChange={(e) => setAccountNo(e.target.value)}
                          className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          IFSC Code
                        </label>
                        <input
                          type="text"
                          value={ifsc}
                          onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                          className="w-full px-3.5 py-2 text-xs font-mono uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Bank Branch Name
                        </label>
                        <input
                          type="text"
                          value={branch}
                          onChange={(e) => setBranch(e.target.value)}
                          className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Dynamic UPI QR Live Preview Card */}
                  <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3 text-center">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3] block">
                      Dynamic Payable Amount QR Preview
                    </span>
                    <div className="mx-auto w-36 h-36 rounded-2xl bg-white border border-slate-200 p-2 flex items-center justify-center shadow-2xs">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                          `upi://pay?pa=${upiId || 'goldenbazaar@upi'}&pn=${
                            name || 'VYAPARRISE'
                          }&am=${sampleQrAmount}&cu=INR`
                        )}`}
                        alt="Dynamic UPI QR"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="text-xs font-black text-slate-900 dark:text-white">
                      Pay {formatCurrency(sampleQrAmount)} to {name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      VPA: {upiId || 'goldenbazaar@upi'}
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <span className="text-[10px] font-bold text-slate-500">Test Amount:</span>
                      {[500, 1250, 4990].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setSampleQrAmount(amt)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                            sampleQrAmount === amt
                              ? 'bg-[#0984E3] text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 8: POS & BILLING PREFERENCES                            */}
            {/* =============================================================== */}
            {activeTab === 'pos' && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                    Section 08 • Counter Checkout &amp; Hardware
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    POS Counter &amp; Billing Preferences
                  </h3>
                  <p className="text-xs text-slate-500">
                    Configure barcode scanner visibility, default paper size, tax calculation mode, and default payment method.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <ScanLine className="w-4 h-4 text-[#0984E3]" />
                      Show Barcode Scanner in POS Billing Screen (ON / OFF)
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed max-w-xl">
                      Enable camera and USB/Bluetooth hardware barcode scanning directly inside the POS billing counter.
                    </p>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={barcodeScannerEnabled}
                      onChange={(e) => setBarcodeScannerEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0984E3]" />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Default Invoice Print Format
                    </label>
                    <select
                      value={defaultPrintFormat}
                      onChange={(e) => setDefaultPrintFormat(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="a4">A4 Corporate GST Invoice</option>
                      <option value="thermal_80">Thermal POS Roll (80mm / 3-inch)</option>
                      <option value="thermal_58">Thermal POS Roll (58mm / 2-inch)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Default GST Tax Calculation Mode
                    </label>
                    <select
                      value={defaultTaxMode}
                      onChange={(e) => setDefaultTaxMode(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="exclusive">GST Exclusive (Tax added on selling price)</option>
                      <option value="inclusive">GST Inclusive (MRP includes GST)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Default Counter Payment Mode
                    </label>
                    <select
                      value={defaultPaymentMode}
                      onChange={(e) => setDefaultPaymentMode(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="upi">UPI / Dynamic QR</option>
                      <option value="cash">Cash Counter</option>
                      <option value="card">Card / POS Machine</option>
                      <option value="credit">Customer Khata (Udhaar)</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">
                        Auto-Open Print Dialog After Checkout
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        Immediately trigger receipt print when bill is saved
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoPrintInvoice}
                      onChange={(e) => setAutoPrintInvoice(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 9: DISPLAY & THEME                                      */}
            {/* =============================================================== */}
            {activeTab === 'display' && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                    Section 09 • Visual Theme
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Display &amp; Appearance (Light, Dark &amp; System Mode)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select your preferred workspace theme across desktop and mobile devices.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    {
                      id: 'light' as const,
                      title: 'Light Mode',
                      subtitle: 'Crisp Cloud White (#F5F6FA) & Pure White cards',
                      icon: Sun,
                    },
                    {
                      id: 'dark' as const,
                      title: 'Dark Mode',
                      subtitle: 'Night Black (#1E272E) with Electric Blue & Cyan',
                      icon: Moon,
                    },
                    {
                      id: 'auto' as const,
                      title: 'System Mode',
                      subtitle: `Syncs automatically with OS (${darkMode ? 'Dark' : 'Light'})`,
                      icon: Monitor,
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = themeMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setThemeMode(opt.id)}
                        className={`p-4 rounded-2xl border-2 text-left transition flex flex-col justify-between gap-3 cursor-pointer ${
                          active
                            ? 'border-[#0984E3] bg-[#0984E3]/5 dark:bg-[#0984E3]/15'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="w-9 h-9 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center">
                            <Icon className="w-4.5 h-4.5" />
                          </div>
                          {active && <CheckCircle className="w-5 h-5 text-[#0984E3]" />}
                        </div>
                        <div>
                          <p className="text-sm font-black text-slate-900 dark:text-white">
                            {opt.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{opt.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 10: LANGUAGE                                            */}
            {/* =============================================================== */}
            {activeTab === 'language' && (
              <div className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                    Section 10 • Regional Localization
                  </span>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Language Preferences (English, Hindi, Hinglish, Marathi, Gujarati)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Switch your interface language immediately across navigation, POS, and reports.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const isSelected = language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => setLanguage(lang.code)}
                        className={`p-4 rounded-2xl border text-left cursor-pointer transition flex items-center justify-between ${
                          isSelected
                            ? 'border-[#0984E3] bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {lang.nativeName}
                          </p>
                          <p className="text-xs text-slate-500 font-medium">
                            {lang.name} ({lang.region})
                          </p>
                        </div>
                        {isSelected ? (
                          <div className="w-6 h-6 rounded-full bg-[#0984E3] text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-700" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 11: WHATSAPP CONNECT                                    */}
            {/* =============================================================== */}
            {activeTab === 'whatsapp_connect' && <WhatsAppConnectPanel />}

            {/* =============================================================== */}
            {/* SECTION 12: FIREBASE & CLOUD INTEGRATION                        */}
            {/* =============================================================== */}
            {activeTab === 'firebase_integration' && (
              <FirebaseIntegrationPanel />
            )}

            {/* =============================================================== */}
            {/* SECTION 13: SUBSCRIPTION & CLAIMS                               */}
            {/* =============================================================== */}
            {activeTab === 'subscription' && (
              <div className="space-y-6">
                <SubscriptionPlansSection />

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white">
                      Active Entitlement Token ({claims?.planName || business.plan.toUpperCase()})
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Account: {claims?.email || business.email} • Status: {claims?.subscriptionStatus || 'Active'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefreshClaims}
                    disabled={syncingClaims}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingClaims ? 'animate-spin' : ''}`} />
                    <span>Verify Claims</span>
                  </button>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* SECTION 14: ACCOUNT & SECURITY (INCLUDES DELETE ACCOUNT FLOW)   */}
            {/* =============================================================== */}
            {activeTab === 'account_security' && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                      Section 14 • Account &amp; Security
                    </span>
                    <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
                      <Lock className="w-4 h-4 text-[#0984E3]" />
                      <span>Account &amp; Security</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Manage active account session, role permissions, data safety shortcuts, and the 30-day no-login Delete Account policy.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openAdditionalWork('backup')}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Database className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>Open Backup &amp; Recovery</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download JSON Backup</span>
                    </button>
                  </div>
                </div>

                {/* Account Identity & Session Security Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Authenticated Account
                    </span>
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {authUser?.name || business.ownerName || 'Business Owner'}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {authUser?.email || business.email || business.phone}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Active Session Role
                    </span>
                    <p className="text-sm font-black text-[#0984E3] uppercase">
                      {currentStaff?.role || authUser?.role || 'Owner'}
                    </p>
                    <p className="text-xs text-slate-500">
                      Business ID: <span className="font-mono">{business.id}</span>
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] flex flex-col justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Session Actions
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        End your active session securely on this browser.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={logoutUser}
                      className="self-start px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-rose-400 text-rose-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out Securely</span>
                    </button>
                  </div>
                </div>

                {/* Delete Account Subsection Header */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-rose-600" />
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      Delete Account &amp; 30-Day No-Login Retention Policy
                    </h4>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    30-Day No-Login Permanent Deletion &amp; 1-Week (7-Day) Subscription Expiry Read-Only Grace Period Rules.
                  </p>
                </div>

                {/* Clear Side-by-Side Comparison: Subscription Expiry (1-Week / 7-Day Read-Only) vs Account Delete (30-Day No-Login Delete) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border-2 border-blue-200 dark:border-blue-800/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#0984E3] text-white text-[10px] font-black uppercase tracking-wider">
                        Policy 1 • Subscription Expiry Rule
                      </span>
                      <span className="text-xs font-black text-[#0984E3]">1 Week (7 Days) Grace</span>
                    </div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                      1 Week (7 Days) Read-Only Grace Period After Plan Expiry
                    </h4>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      When your subscription plan expires, your account is <strong>not deleted</strong>. You receive <strong>1 Week (7 Days) of Read-Only Grace Access</strong> (Until{' '}
                      <strong className="font-mono">
                        {new Date(subscriptionLifecycle.readOnlyEndsAtIso).toLocaleDateString('en-IN')}
                      </strong>
                      ) with a live <strong>Days Left</strong> countdown to view and download all existing invoices, party ledgers, and GST reports. Paid active plans never display expiry warnings.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border-2 border-rose-300 dark:border-rose-800/70 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider">
                        Policy 2 • Delete Account Rule
                      </span>
                      <span className="text-xs font-black text-rose-600">30 Days No-Login Delete</span>
                    </div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                      Permanent Deletion If No Login Within 30 Days
                    </h4>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      When you request <strong>Delete Account</strong>, your account remains safely retained for <strong>30 days</strong>. If you <strong>do not log in within 30 days</strong>, your account and all store records are <strong>permanently deleted</strong> after the 30th day.
                    </p>
                  </div>
                </div>

                {/* Mandatory 30-Day No-Login Permanent Deletion Timeline */}
                <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/70 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-black uppercase tracking-wider">
                        How 30-Day No-Login Account Deletion Works
                      </span>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                        Retained for 30 Days — Permanently Deleted If You Do Not Log In Within 30 Days
                      </h4>
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        Your account is retained for 30 days after requesting deletion. Logging back in within 30 days automatically cancels deletion and restores your account.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                    <div className="p-3 rounded-xl bg-white dark:bg-[#1E272E] border border-amber-200 dark:border-amber-800/50">
                      <p className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-300">
                        Step 1 • Day 0 (Delete Account)
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                        30-Day Grace Period Starts
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        After requesting deletion, your account enters a 30-day retention grace period.
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-white dark:bg-[#1E272E] border border-emerald-200 dark:border-emerald-800/50">
                      <p className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">
                        Step 2 • Login Within 30 Days
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                        Account Automatically Restored
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        If you log in at any time within 30 days, your scheduled deletion is cancelled and your account is restored.
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-white dark:bg-[#1E272E] border border-rose-200 dark:border-rose-800/50">
                      <p className="text-[10px] font-black uppercase text-rose-700 dark:text-rose-300">
                        Step 3 • No Login for 30 Days
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                        Permanent Account Deletion
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        If no login occurs within 30 days, your account and all data are permanently deleted.
                      </p>
                    </div>
                  </div>
                </div>

                {deleteBannerMsg && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
                      deleteBannerMsg.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                        : deleteBannerMsg.type === 'warning'
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
                    }`}
                  >
                    <span>{deleteBannerMsg.text}</span>
                    <button
                      type="button"
                      onClick={() => setDeleteBannerMsg(null)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Active Scheduled Deletion Status Card OR Schedule Deletion Form */}
                {isScheduledForDeletion && deletionCountdown ? (
                  <div className="p-5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border-2 border-rose-300 dark:border-rose-800 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rose-200 dark:border-rose-800/60 pb-3">
                      <div>
                        <span className="px-2.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black uppercase">
                          Scheduled for Permanent Deletion (30-Day No-Login Window)
                        </span>
                        <h4 className="text-base font-black text-slate-900 dark:text-white mt-1">
                          {deletionCountdown.daysRemaining} Days Remaining — Log In Within 30 Days to Restore
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Your account was scheduled for deletion on {deletionCountdown.requestedDateFormatted}. If you do not log in before {deletionCountdown.permanentDeleteDateFormatted}, it will be permanently deleted.
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 block">
                          30-Day No-Login Countdown
                        </span>
                        <span className="text-2xl font-black text-rose-600 dark:text-rose-400">
                          {deletionCountdown.daysRemaining} Days
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-white dark:bg-[#1E272E] border border-rose-200 dark:border-rose-800/50">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Deletion Requested On
                        </span>
                        <span className="font-black text-slate-900 dark:text-white">
                          {deletionCountdown.requestedDateFormatted}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-white dark:bg-[#1E272E] border border-rose-200 dark:border-rose-800/50">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Permanent Delete Date (If No Login)
                        </span>
                        <span className="font-black text-rose-600 dark:text-rose-400">
                          {deletionCountdown.permanentDeleteDateFormatted}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-white dark:bg-[#1E272E] border border-rose-200 dark:border-rose-800/50">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Last Login / Activity
                        </span>
                        <span className="font-black text-slate-900 dark:text-white">
                          {deletionCountdown.lastActivityFormatted}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={handleCancelAccountDeletion}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Cancel Deletion &amp; Keep Account Active</span>
                      </button>

                      <button
                        type="button"
                        onClick={logoutUser}
                        className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Log Out Now (Start 30-Day No-Login Countdown)</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] space-y-4">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      Request Account Deletion
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          Reason for Deleting Account
                        </label>
                        <select
                          value={deleteReason}
                          onChange={(e) => setDeleteReason(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182026] text-xs font-bold text-slate-900 dark:text-white"
                        >
                          <option value="Temporarily closing shop / business">
                            Temporarily closing shop / business
                          </option>
                          <option value="Switching to another business account">
                            Switching to another business account
                          </option>
                          <option value="Created duplicate account by mistake">
                            Created duplicate account by mistake
                          </option>
                          <option value="Business permanently closed">
                            Business permanently closed
                          </option>
                          <option value="Other reason">Other reason</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          Type <span className="text-rose-600 font-black">DELETE</span> to Confirm
                        </label>
                        <input
                          type="text"
                          value={deleteConfirmText}
                          onChange={(e) => setDeleteConfirmText(e.target.value)}
                          placeholder="Type DELETE in capital letters"
                          className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182026] text-xs font-mono font-bold text-slate-900 dark:text-white uppercase"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          Additional Notes / Feedback (Optional)
                        </label>
                        <textarea
                          rows={2}
                          value={deleteFeedback}
                          onChange={(e) => setDeleteFeedback(e.target.value)}
                          placeholder="Share any feedback or notes before scheduling account deletion..."
                          className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182026] text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500">
                        Note: After requesting deletion, if you <strong>do not log in within 30 days</strong>, your account will be permanently deleted.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleScheduleAccountDeletion(false)}
                          className="px-4 py-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 hover:bg-rose-200 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Account (30-Day Grace)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScheduleAccountDeletion(true)}
                          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Delete Account &amp; Log Out (30-Day No-Login Timer)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Moved sections (Data Migration, Branches & Transfers, Backup & Data Management, Legal & Document Centre) now live in the dedicated Additional Work workspace */}

            {/* Save Button Footer for Form Sections */}
            {['profile', 'tax_legal', 'contact_address', 'logo_signature', 'invoice_customizer', 'bank', 'pos'].includes(
              activeTab
            ) && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-500">
                  Changes apply immediately across POS Billing, GST Invoices, and PDF Printouts.
                </span>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Full Invoice Print / Preview Modal */}
      {previewModalTemplate && (
        <InvoicePrintModal
          invoice={{
            ...generateSampleInvoice(business),
            deliveryThrough: 'DTDC Express Courier (AWB #992104)',
            templateId: previewModalTemplate,
          }}
          onClose={() => setPreviewModalTemplate(null)}
          onOpenSubscribe={(tmplId) => {
            setPreviewModalTemplate(null);
            const found = DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === tmplId);
            if (found) setSubscribingTemplate(found);
          }}
        />
      )}

      {/* Template Subscription Unlock Modal */}
      {subscribingTemplate && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-amber-600 text-xs font-black uppercase flex items-center gap-1">
                  <Crown className="w-4 h-4" /> Unlock Template Tier
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                  {subscribingTemplate.name} (₹{subscribingTemplate.monthlyPrice}/mo)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSubscribingTemplate(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSubscribingPaymentMethod('upi')}
                className={`p-2.5 rounded-xl border font-bold cursor-pointer ${
                  subscribingPaymentMethod === 'upi'
                    ? 'border-[#0984E3] bg-blue-50 text-[#0984E3]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Instant UPI / QR
              </button>
              <button
                type="button"
                onClick={() => setSubscribingPaymentMethod('card')}
                className={`p-2.5 rounded-xl border font-bold cursor-pointer ${
                  subscribingPaymentMethod === 'card'
                    ? 'border-[#0984E3] bg-blue-50 text-[#0984E3]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Card / NetBanking
              </button>
            </div>

            <input
              type="text"
              placeholder="Optional UTR / Reference Number"
              value={subscribingUtr}
              onChange={(e) => setSubscribingUtr(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubscribingTemplate(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteSubscription}
                disabled={subscribingLoading}
                className="px-5 py-2 text-xs font-black rounded-xl bg-[#0984E3] text-white cursor-pointer"
              >
                {subscribingLoading
                  ? 'Verifying...'
                  : `Confirm & Unlock ₹${subscribingTemplate.monthlyPrice}/mo`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

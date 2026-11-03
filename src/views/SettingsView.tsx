import React, { useState } from 'react';
import {
  Settings,
  Building,
  CreditCard,
  FileText,
  Save,
  Database,
  Upload,
  Download,
  ShieldAlert,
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
  ArrowRight,
  Lock,
  CheckCircle2,
  RefreshCw,
  Layers,
  LogOut,
  Eye,
  Trash2,
  Image as ImageIcon,
  AlertCircle,
  Award,
  Crown,
  FileCheck,
  LayoutTemplate,
  X,
  Search,
  Filter,
  ShoppingCart,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { INDIAN_STATES } from '../utils/formatters';
import { BusinessType, InvoiceTemplateId, SubscriptionTier, TemplatePricingConfig, TemplateSubscriptionRecord, TemplatePaymentEntry } from '../types';
import { SUPPORTED_LANGUAGES, SupportedLanguage } from '../utils/translations';
import { EntitlementGuard, EntitlementBanner } from '../components/EntitlementGuard';
import { FEATURE_METADATA, SubscriptionPlanId, UserCustomClaims } from '../types/entitlement';
import { getStoredCustomClaims, syncUserCustomClaims } from '../services/entitlementClient';
import { DEFAULT_INVOICE_TEMPLATES, isTemplateUnlocked, generateSampleInvoice } from '../services/invoiceTemplateService';
import { InvoicePrintModal } from '../components/InvoicePrintModal';
import { SubscriptionPlansSection } from '../components/SubscriptionPlansSection';

export const SettingsView: React.FC = () => {
  const {
    business,
    updateBusiness,
    exportDataJson,
    importDataJson,
    resetToDemoData,
    themeMode,
    setThemeMode,
    darkMode,
    language,
    setLanguage,
    barcodeScannerEnabled,
    setBarcodeScannerEnabled,
    logoutUser,
    t,
    addToCart,
    isInCart,
    setActiveView,
  } = useShop();

  const [activeTab, setActiveTab] = useState<
    'profile' | 'language' | 'pos' | 'display' | 'invoice' | 'bank' | 'backup' | 'subscription' | 'branches'
  >('profile');

  // Custom Claims & Subscription Entitlements
  const [claims, setClaims] = useState<UserCustomClaims | null>(() => getStoredCustomClaims());
  const [syncingClaims, setSyncingClaims] = useState(false);
  const [branchLocations, setBranchLocations] = useState<any[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [transferStatus, setTransferStatus] = useState<string | null>(null);

  // Auto-sync claims on mount
  React.useEffect(() => {
    syncUserCustomClaims().then((c) => {
      if (c) setClaims(c);
    });
  }, [business.plan]);

  // Load branches when branches tab is activated
  React.useEffect(() => {
    if (activeTab === 'branches') {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      setLoadingBranches(true);
      fetch('/api/branch/locations', {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.branches) setBranchLocations(data.branches);
        })
        .catch((err) => console.warn('Branch fetch failed', err))
        .finally(() => setLoadingBranches(false));
    }
  }, [activeTab]);

  const handleRefreshClaims = async () => {
    setSyncingClaims(true);
    const updated = await syncUserCustomClaims();
    if (updated) setClaims(updated);
    setSyncingClaims(false);
  };

  const handlePlanSwitch = async (newPlan: SubscriptionPlanId) => {
    updateBusiness({ plan: newPlan as SubscriptionTier });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
    // Refresh claims
    setTimeout(() => {
      handleRefreshClaims();
    }, 200);
  };

  const handleSimulateTransfer = async () => {
    const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
    try {
      const res = await fetch('/api/branch/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          sourceBranchId: 'br_main',
          targetBranchId: 'br_east',
          items: [{ sku: 'PROD_01', quantity: 25 }],
          transferMemo: 'Stock replenishment for weekend sale',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTransferStatus(`✅ Transfer ${data.transfer.id} dispatched!`);
      } else {
        setTransferStatus(`❌ Transfer blocked: ${data.message || data.error}`);
      }
    } catch (e: any) {
      setTransferStatus(`Error: ${e.message}`);
    }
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
  const [gstin, setGstin] = useState(business.gstin || '');
  const [pan, setPan] = useState(business.pan || '');
  const [udyam, setUdyam] = useState(business.udyam || '');
  const [businessType, setBusinessType] = useState<BusinessType>(business.businessType);
  const [logo, setLogo] = useState(business.logo || '');
  const [logoSize, setLogoSize] = useState<'small' | 'medium' | 'large'>(business.invoiceSettings.logoSize || 'medium');
  const [logoPosition, setLogoPosition] = useState<'left' | 'center' | 'right'>(business.invoiceSettings.logoPosition || 'left');
  const [website, setWebsite] = useState(business.website || '');
  const [logoError, setLogoError] = useState<string | null>(null);
  const [signatureError, setSignatureError] = useState<string | null>(null);

  // Bank & UPI
  const [bankName, setBankName] = useState(business.bankDetails.bankName);
  const [accountNo, setAccountNo] = useState(business.bankDetails.accountNo);
  const [ifsc, setIfsc] = useState(business.bankDetails.ifsc);
  const [branch, setBranch] = useState(business.bankDetails.branch);
  const [accountHolder, setAccountHolder] = useState(business.bankDetails.accountHolder || '');
  const [upiId, setUpiId] = useState(business.upiId || '');

  // Invoice Customization
  const [invoicePrefix, setInvoicePrefix] = useState(business.invoiceSettings.invoicePrefix || 'VY-2026-');
  const [terms, setTerms] = useState(business.invoiceSettings.terms);
  const [footerNotes, setFooterNotes] = useState(business.invoiceSettings.footerNotes);
  const [showLogo, setShowLogo] = useState(business.invoiceSettings.showLogo !== false);
  const [showWebsite, setShowWebsite] = useState(business.invoiceSettings.showWebsite !== false);
  const [showEmail, setShowEmail] = useState(business.invoiceSettings.showEmail !== false);
  const [showPhone, setShowPhone] = useState(business.invoiceSettings.showPhone !== false);
  const [showBankDetails, setShowBankDetails] = useState(business.invoiceSettings.showBankDetails);
  const [showUpiQr, setShowUpiQr] = useState(business.invoiceSettings.showUpiQr);
  const [showSignature, setShowSignature] = useState(business.invoiceSettings.showSignature !== false);
  const [showTerms, setShowTerms] = useState(business.invoiceSettings.showTerms !== false);
  const [showPaymentStatus, setShowPaymentStatus] = useState(business.invoiceSettings.showPaymentStatus !== false);
  const [showFooterMessage, setShowFooterMessage] = useState(business.invoiceSettings.showFooterMessage !== false);
  const [pdfGenerationEnabled, setPdfGenerationEnabled] = useState(business.invoiceSettings.pdfGenerationEnabled !== false);
  const [invoiceTemplate, setInvoiceTemplate] = useState<InvoiceTemplateId>(business.invoiceSettings.template || 'template_1');
  const [themeColor, setThemeColor] = useState(business.invoiceSettings.themeColor || '#0984E3');
  const [showPoweredBy, setShowPoweredBy] = useState(business.invoiceSettings.showPoweredBy !== false);
  const [showAmountInWords, setShowAmountInWords] = useState(business.invoiceSettings.showAmountInWords !== false);
  const [showHsn, setShowHsn] = useState(business.invoiceSettings.showHsn !== false);
  const [signatureTitle, setSignatureTitle] = useState(business.invoiceSettings.signatureTitle || 'Authorized Signatory');
  const [signatureImage, setSignatureImage] = useState(business.signatureImage || business.invoiceSettings.signatureImage || '');
  const [authorizedSignatoryName, setAuthorizedSignatoryName] = useState(business.authorizedSignatoryName || business.invoiceSettings.authorizedSignatoryName || business.ownerName || '');

  // Template Filtering & Search
  const [templateTierFilter, setTemplateTierFilter] = useState<'all' | 'free' | 'professional' | 'executive' | 'luxury'>('all');
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');

  // Preview & Subscription Modals
  const [previewModalTemplate, setPreviewModalTemplate] = useState<InvoiceTemplateId | null>(null);
  const [subscribingTemplate, setSubscribingTemplate] = useState<TemplatePricingConfig | null>(null);
  const [subscribingLoading, setSubscribingLoading] = useState(false);
  const [subscribingPaymentMethod, setSubscribingPaymentMethod] = useState<'upi' | 'card' | 'net_banking'>('upi');
  const [subscribingUtr, setSubscribingUtr] = useState('');
  const [subscriptionSuccessMessage, setSubscriptionSuccessMessage] = useState<string | null>(null);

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
    setSubscriptionSuccessMessage(`Template changed to "${found?.name || tmplId}". This design is now active for all new bills.`);
    setTimeout(() => setSubscriptionSuccessMessage(null), 3500);
  };

  // Status
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Handle Logo Upload with file validation (< 2MB, formats: png, jpg, jpeg, webp)
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setLogoError('Invalid format. Please upload PNG, JPG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError('File is too large. Maximum size is 2MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setLogo(result);
    };
    reader.readAsDataURL(file);
  };

  // Handle Signature Upload with validation (< 1MB)
  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSignatureError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setSignatureError('Invalid format. Please upload PNG, JPG, or WebP.');
      return;
    }
    if (file.size > 1 * 1024 * 1024) {
      setSignatureError('Signature file is too large. Maximum size is 1MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setSignatureImage(result);
    };
    reader.readAsDataURL(file);
  };

  // Handle Subscribing to a Template via backend verification
  const handleExecuteSubscription = async () => {
    if (!subscribingTemplate) return;
    setSubscribingLoading(true);

    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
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

      // Update business local state with active subscription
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
        `🎉 Successfully subscribed to ${subscribingTemplate.name}! Monthly price: ₹${subscribingTemplate.monthlyPrice}. Set as your active invoice design.`
      );
      setSubscribingTemplate(null);
      setTimeout(() => setSubscriptionSuccessMessage(null), 6000);
    } catch (err: any) {
      alert(`Subscription Error: ${err.message}`);
    } finally {
      setSubscribingLoading(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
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
      gstin: gstin || undefined,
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
    link.download = `ShopMate_Backup_${business.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const success = importDataJson(content);
        if (success) alert('Backup restored successfully!');
        else alert('Failed to restore backup. Invalid JSON format.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="vy-view-container space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Settings className="w-5 sm:w-6 h-5 sm:h-6 text-[#0984E3]" />
            Business Profile & Store Settings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure your GST registration, bank account, print invoice layout, and data backup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {savedSuccess && (
            <span className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 rounded-xl text-xs font-bold animate-in fade-in">
              <CheckCircle className="w-4 h-4" /> Changes Saved!
            </span>
          )}

          <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200">
            {business.name} • Plan:{' '}
            <span className="text-[#0984E3] dark:text-[#00CEC9] uppercase">{business.plan}</span>
          </div>

          <button
            type="button"
            onClick={logoutUser}
            className="px-3.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-2">
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          Business Profile
        </button>
        <button
          onClick={() => setActiveTab('language')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'language'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          Language (भाषा)
        </button>
        <button
          onClick={() => setActiveTab('pos')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'pos'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          <ScanLine className="w-3.5 h-3.5" />
          POS & Scanner Settings
        </button>
        <button
          onClick={() => setActiveTab('display')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'display'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          Display & Theme
        </button>
        <button
          onClick={() => setActiveTab('invoice')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'invoice'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          Invoice Customizer
        </button>
        <button
          onClick={() => setActiveTab('bank')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'bank'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          Bank & UPI Details
        </button>
        <button
          onClick={() => setActiveTab('backup')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'backup'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          Backup & Security
        </button>
        <button
          onClick={() => setActiveTab('subscription')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'subscription'
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
              : 'text-blue-600 dark:text-cyan-400 bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/50'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          Subscription & Claims
          <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-white/20 font-black uppercase">
            {business.plan}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('branches')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === 'branches'
              ? 'bg-[#0984E3] text-white shadow-xs'
              : 'text-[#636E72] dark:text-[#B2BEC3] hover:bg-[#F5F6FA] dark:hover:bg-[#202B33]'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5" />
          Multi-Branch & Warehouses
        </button>
      </div>

      {/* Content Form */}
      <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xs p-6">
        <form onSubmit={handleSaveProfile} className="space-y-5">
          {/* Language Tab Panel */}
          {activeTab === 'language' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#0984E3] dark:text-[#00CEC9]" />
                  Language & Regional Settings (भाषा और क्षेत्रीय भाषा विकल्प)
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#B2BEC3] mt-1">
                  Choose your preferred language. VYAPARRISE supports English, Hindi, Hinglish, Urdu, and major Indian languages.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const isSelected = language === lang.code;
                  return (
                    <div
                      key={lang.code}
                      onClick={() => setLanguage(lang.code)}
                      className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between ${
                        isSelected
                          ? 'border-[#0984E3] bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] shadow-xs'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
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
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* POS & Scanner Tab Panel */}
          {activeTab === 'pos' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ScanLine className="w-4 h-4 text-[#0984E3] dark:text-[#00CEC9]" />
                  POS Counter & Barcode Scanner Settings
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#B2BEC3] mt-1">
                  Configure checkout options and toggle hardware scanner displays.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ScanLine className="w-4 h-4 text-[#0984E3]" />
                    Show Barcode Scanner in Billing Screen (बिलिंग में बारकोड स्कैनर दिखाएं)
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed max-w-xl">
                    By default, the barcode scanner is hidden from the main billing screen for a clean, distraction-free shop counter. Turn this ON only if you actively use camera or barcode hardware scanning.
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={barcodeScannerEnabled}
                    onChange={(e) => setBarcodeScannerEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0984E3]"></div>
                </label>
              </div>
            </div>
          )}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Store / Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Business Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Business Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* GSTIN, PAN, Udyam */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GSTIN Number
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    PAN Number
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    MSME / Udyam Number
                  </label>
                  <input
                    type="text"
                    value={udyam}
                    onChange={(e) => setUdyam(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Address & State */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Registered Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    State (GST State Code)
                  </label>
                  <select
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'display' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-[#1E272E] dark:text-white uppercase tracking-wider mb-1 flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[#0984E3]" />
                  Display & Appearance (डिस्प्ले और थीम)
                </h3>
                <p className="text-xs text-[#636E72] dark:text-[#B2BEC3]">
                  Choose your interface theme. When Dark mode is enabled, the background canvas turns into rich midnight dark (#12181F), and foreground cards feature high-contrast surfaces (#1E272E) with Electric Blue and Cyan accents.
                </p>
              </div>

              {/* 3 Theme Options */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 1. Light Mode */}
                <div
                  onClick={() => setThemeMode('light')}
                  className={`cursor-pointer rounded-2xl border-2 p-5 transition flex flex-col justify-between relative ${
                    themeMode === 'light'
                      ? 'border-[#0984E3] bg-[#0984E3]/5 dark:bg-[#0984E3]/10 shadow-sm'
                      : 'border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026] hover:border-[#0984E3]/50'
                  }`}
                >
                  <div>
                    {/* Visual Mockup */}
                    <div className="h-28 rounded-xl border border-[#DFE6E9] bg-white p-3 mb-4 shadow-2xs flex flex-col justify-between overflow-hidden">
                      <div className="flex items-center justify-between border-b border-[#DFE6E9] pb-2">
                        <div className="flex items-center gap-1.5">
                          <div className="w-4 h-4 rounded bg-[#0984E3] text-white flex items-center justify-center text-[9px] font-bold">V</div>
                          <div className="h-2 w-12 bg-[#2D3436] rounded" />
                        </div>
                        <div className="h-2 w-8 bg-[#0984E3] rounded" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 my-auto">
                        <div className="h-8 rounded bg-[#F5F6FA] border border-[#DFE6E9] p-1.5">
                          <div className="h-1.5 w-8 bg-[#636E72] rounded mb-1" />
                          <div className="h-2 w-12 bg-[#2D3436] rounded" />
                        </div>
                        <div className="h-8 rounded bg-[#F5F6FA] border border-[#DFE6E9] p-1.5">
                          <div className="h-1.5 w-8 bg-[#636E72] rounded mb-1" />
                          <div className="h-2 w-12 bg-[#0984E3] rounded" />
                        </div>
                      </div>
                      <div className="h-2 w-full bg-[#DFE6E9] rounded" />
                    </div>

                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-[#F5F6FA] dark:bg-[#202B33] text-[#0984E3]">
                          <Sun className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-sm text-[#1E272E] dark:text-white">
                          Light (लाइट)
                        </span>
                      </div>
                      {themeMode === 'light' && (
                        <CheckCircle className="w-5 h-5 text-[#0984E3]" />
                      )}
                    </div>
                    <p className="text-xs text-[#636E72] dark:text-[#B2BEC3] leading-relaxed">
                      Clean, pure white background for daytime brightness, high visibility, and traditional retail billing.
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#DFE6E9] dark:border-[#2A3642] flex items-center justify-between text-[11px]">
                    <span className="text-[#636E72] dark:text-[#B2BEC3]">Canvas: White #FFFFFF</span>
                    <span className={`font-bold px-2 py-0.5 rounded text-[10px] uppercase ${
                      themeMode === 'light' ? 'bg-[#0984E3] text-white' : 'bg-[#DFE6E9] dark:bg-[#2A3642] text-[#636E72] dark:text-[#B2BEC3]'
                    }`}>
                      {themeMode === 'light' ? 'Active' : 'Select'}
                    </span>
                  </div>
                </div>

                {/* 2. Dark Mode */}
                <div
                  onClick={() => setThemeMode('dark')}
                  className={`cursor-pointer rounded-2xl border-2 p-5 transition flex flex-col justify-between relative ${
                    themeMode === 'dark'
                      ? 'border-[#00CEC9] bg-[#00CEC9]/10 shadow-sm'
                      : 'border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026] hover:border-[#00CEC9]/50'
                  }`}
                >
                  <div>
                    {/* Visual Mockup */}
                    <div className="h-28 rounded-xl border border-[#2A3642] bg-[#12181F] p-3 mb-4 shadow-2xs flex flex-col justify-between overflow-hidden">
                      <div className="flex items-center justify-between border-b border-[#2A3642] pb-2">
                        <div className="flex items-center gap-1.5">
                          <div className="w-4 h-4 rounded bg-[#0984E3] text-white flex items-center justify-center text-[9px] font-bold">V</div>
                          <div className="h-2 w-12 bg-white rounded" />
                        </div>
                        <div className="h-2 w-8 bg-[#00CEC9] rounded" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 my-auto">
                        <div className="h-8 rounded bg-[#1E272E] border border-[#2A3642] p-1.5">
                          <div className="h-1.5 w-8 bg-[#B2BEC3] rounded mb-1" />
                          <div className="h-2 w-12 bg-white rounded" />
                        </div>
                        <div className="h-8 rounded bg-[#1E272E] border border-[#2A3642] p-1.5">
                          <div className="h-1.5 w-8 bg-[#B2BEC3] rounded mb-1" />
                          <div className="h-2 w-12 bg-[#00CEC9] rounded" />
                        </div>
                      </div>
                      <div className="h-2 w-full bg-[#2A3642] rounded" />
                    </div>

                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-[#202B33] text-[#00CEC9]">
                          <Moon className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-sm text-[#1E272E] dark:text-white">
                          Dark (डार्क)
                        </span>
                      </div>
                      {themeMode === 'dark' && (
                        <CheckCircle className="w-5 h-5 text-[#00CEC9]" />
                      )}
                    </div>
                    <p className="text-xs text-[#636E72] dark:text-[#B2BEC3] leading-relaxed">
                      Deep midnight background with layered contrast cards, glowing Cyan accents, and reduced eye strain.
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#DFE6E9] dark:border-[#2A3642] flex items-center justify-between text-[11px]">
                    <span className="text-[#636E72] dark:text-[#B2BEC3]">Canvas: Midnight #12181F</span>
                    <span className={`font-bold px-2 py-0.5 rounded text-[10px] uppercase ${
                      themeMode === 'dark' ? 'bg-[#00CEC9] text-[#1E272E]' : 'bg-[#DFE6E9] dark:bg-[#2A3642] text-[#636E72] dark:text-[#B2BEC3]'
                    }`}>
                      {themeMode === 'dark' ? 'Active' : 'Select'}
                    </span>
                  </div>
                </div>

                {/* 3. Auto / System Mode */}
                <div
                  onClick={() => setThemeMode('auto')}
                  className={`cursor-pointer rounded-2xl border-2 p-5 transition flex flex-col justify-between relative ${
                    themeMode === 'auto'
                      ? 'border-[#0984E3] bg-[#0984E3]/5 dark:bg-[#0984E3]/10 shadow-sm'
                      : 'border-[#DFE6E9] dark:border-[#2A3642] bg-white dark:bg-[#182026] hover:border-[#0984E3]/50'
                  }`}
                >
                  <div>
                    {/* Visual Mockup Split */}
                    <div className="h-28 rounded-xl border border-[#DFE6E9] dark:border-[#2A3642] p-0 mb-4 shadow-2xs flex overflow-hidden">
                      <div className="w-1/2 bg-white p-3 flex flex-col justify-between border-r border-[#DFE6E9]">
                        <div className="h-2 w-8 bg-[#2D3436] rounded" />
                        <div className="h-6 rounded bg-[#F5F6FA] border border-[#DFE6E9]" />
                        <div className="h-2 w-full bg-[#0984E3] rounded" />
                      </div>
                      <div className="w-1/2 bg-[#12181F] p-3 flex flex-col justify-between">
                        <div className="h-2 w-8 bg-white rounded" />
                        <div className="h-6 rounded bg-[#1E272E] border border-[#2A3642]" />
                        <div className="h-2 w-full bg-[#00CEC9] rounded" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-[#F5F6FA] dark:bg-[#202B33] text-[#0984E3] dark:text-[#00CEC9]">
                          <Monitor className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-sm text-[#1E272E] dark:text-white">
                          Auto (सिस्टम डिफॉल्ट)
                        </span>
                      </div>
                      {themeMode === 'auto' && (
                        <CheckCircle className="w-5 h-5 text-[#0984E3]" />
                      )}
                    </div>
                    <p className="text-xs text-[#636E72] dark:text-[#B2BEC3] leading-relaxed">
                      Automatically syncs with your device theme (Mac, Windows, Android, iPhone). Active:{' '}
                      <span className="font-bold text-[#1E272E] dark:text-white">{darkMode ? 'Dark' : 'Light'}</span>.
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#DFE6E9] dark:border-[#2A3642] flex items-center justify-between text-[11px]">
                    <span className="text-[#636E72] dark:text-[#B2BEC3]">Follows Device OS</span>
                    <span className={`font-bold px-2 py-0.5 rounded text-[10px] uppercase ${
                      themeMode === 'auto' ? 'bg-[#0984E3] text-white' : 'bg-[#DFE6E9] dark:bg-[#2A3642] text-[#636E72] dark:text-[#B2BEC3]'
                    }`}>
                      {themeMode === 'auto' ? 'Active' : 'Select'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'invoice' && (
            <div className="space-y-8">
              {/* Subscription Toast Notice */}
              {subscriptionSuccessMessage && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-center justify-between gap-3 shadow-sm animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span className="font-semibold">{subscriptionSuccessMessage}</span>
                  </div>
                  <button
                    onClick={() => setSubscriptionSuccessMessage(null)}
                    className="text-emerald-700 hover:text-emerald-900 font-bold text-xs"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* 1. ENABLE / DISABLE INVOICE PDF GENERATION */}
              <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Download className="w-4 h-4 text-[#0984E3]" />
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        Invoice PDF Generation Mode
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          pdfGenerationEnabled
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                        }`}
                      >
                        {pdfGenerationEnabled ? 'Enabled (Active)' : 'Paused (Disabled)'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
                      Control whether new invoice PDFs can be downloaded by staff. When paused, PDF download buttons are disabled to prevent duplicate customer downloads, but all transactions, invoice numbers, and GST accounting data remain 100% intact.
                    </p>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={pdfGenerationEnabled}
                      onChange={(e) => setPdfGenerationEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0984E3]"></div>
                  </label>
                </div>

                {!pdfGenerationEnabled && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Notice:</strong> PDF generation is currently disabled. Invoices will open in print preview mode only. Statutory billing records and invoice sequences continue uninterrupted.
                    </span>
                  </div>
                )}
              </div>

              {/* 2. INVOICE DESIGN SYSTEM (21 DISTINCT TEMPLATES ACROSS 4 COLLECTIONS) */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <LayoutTemplate className="w-4 h-4 text-[#0984E3]" />
                      Premium Invoice Design Templates (21 Designs)
                    </h3>
                    <p className="text-xs text-slate-500">
                      3 Free templates for all merchants plus 18 premium designs across Professional (₹8/mo), Executive (₹15/mo), and Luxury Flagship (₹30/mo) tiers.
                    </p>
                  </div>

                  {/* Active template badge */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">Active Design:</span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor:
                            DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === invoiceTemplate)?.accentColor || '#0984E3',
                        }}
                      />
                      {DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === invoiceTemplate)?.name || invoiceTemplate}
                    </span>
                  </div>
                </div>

                {/* ACTIVE SUBSCRIPTION SUMMARY CARD */}
                {(() => {
                  const activeSub = Object.values(business.templateSubscriptions || {}).find(
                    (sub) => sub.active && sub.status === 'active' && new Date(sub.renewsAt).getTime() >= Date.now()
                  );
                  const currentTmpl = DEFAULT_INVOICE_TEMPLATES.find((t) => t.id === invoiceTemplate) || DEFAULT_INVOICE_TEMPLATES[0];

                  return (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-50 via-blue-50/30 to-indigo-50/20 dark:from-slate-900/60 dark:via-blue-950/20 dark:to-indigo-950/20 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs shrink-0">
                          <Crown className="w-5 h-5 text-amber-500" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                              Active Billing Design: {currentTmpl.name}
                            </span>
                            {currentTmpl.isFree ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                                Free Tier
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300">
                                Paid Tier (₹{currentTmpl.monthlyPrice}/mo)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {activeSub
                              ? `Active subscription renews on ${new Date(activeSub.renewsAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}. Single active subscription permits switching between any templates in your unlocked tier without double billing.`
                              : currentTmpl.isFree
                              ? 'You are using a 100% free template. Historical invoices retain their original design snapshot permanently.'
                              : 'Template is unlocked and active for all newly generated invoices.'}
                          </p>
                        </div>
                      </div>

                      {invoiceTemplate !== 'template_1' && (
                        <button
                          type="button"
                          onClick={() => handleSelectTemplate('template_1')}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 transition shrink-0 cursor-pointer"
                        >
                          Switch to Free Template
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* COLLECTION FILTER TABS & SEARCH BAR */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
                  {/* Tier Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {[
                      { id: 'all', label: 'All Templates (21)' },
                      { id: 'free', label: 'Free (3)' },
                      { id: 'professional', label: 'Professional ₹8 (6)' },
                      { id: 'executive', label: 'Executive ₹15 (6)' },
                      { id: 'luxury', label: 'Luxury Flagship ₹30 (6)' },
                    ].map((tab) => {
                      const isActive = templateTierFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTemplateTierFilter(tab.id as any)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                            isActive
                              ? 'bg-[#0984E3] text-white shadow-xs'
                              : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full md:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search templates..."
                      value={templateSearchQuery}
                      onChange={(e) => setTemplateSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-1 focus:ring-[#0984E3]"
                    />
                    {templateSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setTemplateSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Grid of Template Cards (All 21) */}
                {(() => {
                  const filtered = DEFAULT_INVOICE_TEMPLATES.filter((tmpl) => {
                    if (templateTierFilter !== 'all' && tmpl.collectionTier !== templateTierFilter) {
                      return false;
                    }
                    if (templateSearchQuery.trim()) {
                      const q = templateSearchQuery.toLowerCase();
                      const matchName = tmpl.name.toLowerCase().includes(q);
                      const matchSub = tmpl.subtitle.toLowerCase().includes(q);
                      const matchDesc = tmpl.description.toLowerCase().includes(q);
                      const matchFeat = tmpl.features.some((f) => f.toLowerCase().includes(q));
                      if (!matchName && !matchSub && !matchDesc && !matchFeat) return false;
                    }
                    return true;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
                        <LayoutTemplate className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No invoice templates match your search</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Try clearing your search term or switching collection filters.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setTemplateSearchQuery('');
                            setTemplateTierFilter('all');
                          }}
                          className="mt-3 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0984E3] text-white"
                        >
                          View All 21 Templates
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filtered.map((tmpl) => {
                        const isSelected = invoiceTemplate === tmpl.id;
                        const unlocked = isTemplateUnlocked(tmpl.id, business);

                        return (
                          <div
                            key={tmpl.id}
                            className={`rounded-2xl border-2 transition p-4 flex flex-col justify-between relative bg-white dark:bg-slate-900 ${
                              isSelected
                                ? 'border-[#0984E3] ring-2 ring-blue-500/20 shadow-md'
                                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                            }`}
                          >
                            <div>
                              {/* Visual Template Preview Thumbnail */}
                              <div className="h-28 rounded-xl border border-slate-200 bg-slate-50 p-2.5 mb-3 flex flex-col justify-between overflow-hidden shadow-2xs relative">
                                {/* Watermark overlay shown ONLY on LOCKED (unpaid) templates */}
                                {!tmpl.isFree && !unlocked && (
                                  <div className="pointer-events-none select-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
                                    <div className="rotate-[-20deg] px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[8px] font-black text-amber-800/70 tracking-widest uppercase">
                                      VYAPARISE • LOCKED WATERMARK
                                    </div>
                                  </div>
                                )}

                                {/* Header stripe with template accent */}
                                <div
                                  className="h-4 rounded px-2 flex items-center justify-between text-[8px] font-bold text-white uppercase tracking-wider"
                                  style={{ backgroundColor: tmpl.accentColor }}
                                >
                                  <span>{tmpl.name}</span>
                                  <span className="font-mono text-[7px]">TAX INVOICE</span>
                                </div>

                                {/* Simulated mini customer & item rows */}
                                <div className="space-y-1 my-auto">
                                  <div className="flex justify-between items-center text-[7px] text-slate-400">
                                    <span className="h-1.5 w-16 bg-slate-300 rounded" />
                                    <span className="h-1.5 w-8 bg-slate-300 rounded" />
                                  </div>
                                  <div className="h-2 w-full bg-slate-200 rounded" />
                                  <div className="h-2 w-3/4 bg-slate-100 rounded" />
                                </div>

                                {/* Mini total bar */}
                                <div className="flex justify-between items-center pt-1 border-t border-slate-200 text-[8px]">
                                  <span className="font-bold text-slate-700">Total:</span>
                                  <span className="font-bold font-mono" style={{ color: tmpl.accentColor }}>
                                    ₹12,233.00
                                  </span>
                                </div>

                                {/* Active badge overlay */}
                                {isSelected && (
                                  <div className="absolute top-1.5 right-1.5 bg-blue-600 text-white p-1 rounded-full shadow-xs z-20">
                                    <Check className="w-3 h-3 stroke-[3]" />
                                  </div>
                                )}
                              </div>

                              {/* Template Title & Price Badge */}
                              <div className="flex items-start justify-between gap-2 mb-1.5">
                                <div>
                                  <h4 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: tmpl.accentColor }}
                                    />
                                    {tmpl.name}
                                  </h4>
                                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    {tmpl.subtitle}
                                  </p>
                                </div>

                                {tmpl.isFree ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 shrink-0">
                                    FREE
                                  </span>
                                ) : unlocked ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300 shrink-0 flex items-center gap-1">
                                    <Sparkles className="w-3 h-3 text-blue-600" /> Active Sub
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 shrink-0 flex items-center gap-1">
                                    <Lock className="w-3 h-3 text-amber-700" /> ₹{tmpl.monthlyPrice}/mo
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-slate-600 dark:text-slate-400 mb-3 leading-relaxed">
                                {tmpl.description}
                              </p>

                              {/* Features List */}
                              <ul className="text-[11px] space-y-1 text-slate-600 dark:text-slate-400 mb-4 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                                {tmpl.features.slice(0, 3).map((feat, i) => (
                                  <li key={i} className="flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                                    <span className="truncate">{feat}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            {/* Card Action Buttons */}
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                              {/* Live Preview Button */}
                              <button
                                type="button"
                                onClick={() => setPreviewModalTemplate(tmpl.id)}
                                className="flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 transition cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-500" />
                                <span>Preview</span>
                              </button>

                              {/* Select / Unlock Button */}
                              {isSelected ? (
                                <button
                                  type="button"
                                  disabled
                                  className="flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center justify-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" /> Selected
                                </button>
                              ) : tmpl.isFree || unlocked ? (
                                <button
                                  type="button"
                                  onClick={() => handleSelectTemplate(tmpl.id)}
                                  className="flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold bg-[#0984E3] hover:bg-[#0770C2] text-white flex items-center justify-center gap-1 transition cursor-pointer"
                                >
                                  Select Template
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5 flex-1">
                                  <button
                                    type="button"
                                    disabled={isInCart(tmpl.id)}
                                    onClick={() =>
                                      addToCart({
                                        itemId: tmpl.id,
                                        itemType: 'invoice_template',
                                        name: tmpl.name,
                                        description: tmpl.description,
                                        billingPeriod: 'monthly',
                                        price: tmpl.monthlyPrice,
                                        originalPrice: tmpl.monthlyPrice,
                                      })
                                    }
                                    className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${
                                      isInCart(tmpl.id)
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                        : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                                    }`}
                                    title="Add template subscription to cart"
                                  >
                                    <ShoppingCart className="w-3 h-3 text-[#0984E3]" />
                                    <span>{isInCart(tmpl.id) ? 'In Cart' : 'Cart'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!isInCart(tmpl.id)) {
                                        await addToCart({
                                          itemId: tmpl.id,
                                          itemType: 'invoice_template',
                                          name: tmpl.name,
                                          description: tmpl.description,
                                          billingPeriod: 'monthly',
                                          price: tmpl.monthlyPrice,
                                          originalPrice: tmpl.monthlyPrice,
                                        });
                                      }
                                      setActiveView('cart');
                                    }}
                                    className="flex-1 py-1.5 px-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:opacity-95 text-white flex items-center justify-center gap-1 transition shadow-xs cursor-pointer truncate"
                                  >
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>Unlock ₹{tmpl.monthlyPrice}/mo</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* 3. BUSINESS LOGO & BRAND CUSTOMIZATION */}
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-[#0984E3]" />
                    Business Logo & Brand Customization
                  </h3>
                  <p className="text-xs text-slate-500">
                    Upload your shop or company logo (PNG, JPG, WebP up to 2MB). Control logo size and alignment across all invoice formats.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Logo Preview & Upload */}
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Company / Shop Logo
                    </label>

                    <div className="flex items-center gap-4">
                      {logo ? (
                        <div className="relative group">
                          <img
                            src={logo}
                            alt="Logo preview"
                            className={`${
                              logoSize === 'small' ? 'h-12 w-12' : logoSize === 'large' ? 'h-20 w-20' : 'h-16 w-16'
                            } object-contain rounded-xl border border-slate-300 dark:border-slate-700 bg-white p-1 shadow-xs`}
                          />
                        </div>
                      ) : (
                        <div className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 bg-slate-50 dark:bg-slate-800/50">
                          <ImageIcon className="w-6 h-6" />
                          <span className="text-[9px] mt-0.5 font-medium">No Logo</span>
                        </div>
                      )}

                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2">
                          <label className="cursor-pointer px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 transition">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{logo ? 'Replace Logo' : 'Upload Logo'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/jpg,image/webp"
                              onChange={handleLogoUpload}
                              className="hidden"
                            />
                          </label>

                          {logo && (
                            <button
                              type="button"
                              onClick={() => setLogo('')}
                              className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center gap-1 transition cursor-pointer"
                              title="Remove logo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500">Supports PNG, JPG, JPEG, WebP (Max 2MB)</p>
                        {logoError && <p className="text-[10px] text-rose-600 font-bold">{logoError}</p>}
                      </div>
                    </div>

                    {/* Logo Size and Alignment Controls */}
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Logo Size on Invoice
                        </label>
                        <select
                          value={logoSize}
                          onChange={(e: any) => setLogoSize(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="small">Small (Compact)</option>
                          <option value="medium">Medium (Standard)</option>
                          <option value="large">Large (High-Res Showcase)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Logo Position
                        </label>
                        <select
                          value={logoPosition}
                          onChange={(e: any) => setLogoPosition(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="left">Left Aligned</option>
                          <option value="center">Centered</option>
                          <option value="right">Right Aligned</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Business Website & Authorized Signatory */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Business Website / Online Store URL
                      </label>
                      <input
                        type="url"
                        placeholder="https://yourstore.in"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Authorized Signatory Name
                        </label>
                        <input
                          type="text"
                          value={authorizedSignatoryName}
                          onChange={(e) => setAuthorizedSignatoryName(e.target.value)}
                          placeholder="e.g. Rajesh Agarwal"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Signatory Title
                        </label>
                        <input
                          type="text"
                          value={signatureTitle}
                          onChange={(e) => setSignatureTitle(e.target.value)}
                          placeholder="e.g. Authorized Signatory / Director"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>

                    {/* Signature Image Upload */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Digital Signature / Stamp Image (Optional)
                      </label>
                      <div className="flex items-center gap-3">
                        {signatureImage ? (
                          <div className="relative">
                            <img
                              src={signatureImage}
                              alt="Signature"
                              className="h-10 w-24 object-contain rounded border border-slate-300 bg-white p-0.5"
                            />
                            <button
                              type="button"
                              onClick={() => setSignatureImage('')}
                              className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white p-0.5 rounded-full hover:bg-rose-600"
                              title="Remove signature"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : null}

                        <label className="cursor-pointer px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 transition">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{signatureImage ? 'Replace Signature' : 'Upload Signature'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleSignatureUpload}
                            className="hidden"
                          />
                        </label>
                        <span className="text-[10px] text-slate-500">PNG/JPG with transparent bg recommended (&lt;1MB)</span>
                      </div>
                      {signatureError && <p className="text-[10px] text-rose-600 font-bold mt-1">{signatureError}</p>}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. INDEPENDENT INVOICE DISPLAY SETTINGS */}
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#0984E3]" />
                    Independent Invoice Display Settings (Toggles)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Control which optional brand elements appear on your printed & PDF bills. Statutory GST tax particulars remain permanently visible for legal compliance.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showLogo}
                      onChange={(e) => setShowLogo(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Business Logo</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showWebsite}
                      onChange={(e) => setShowWebsite(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Website URL</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showEmail}
                      onChange={(e) => setShowEmail(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Business Email</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showPhone}
                      onChange={(e) => setShowPhone(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Phone Number</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showBankDetails}
                      onChange={(e) => setShowBankDetails(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Bank Account Details</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showUpiQr}
                      onChange={(e) => setShowUpiQr(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Dynamic UPI QR Code</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showSignature}
                      onChange={(e) => setShowSignature(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Authorized Signatory Area</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showPaymentStatus}
                      onChange={(e) => setShowPaymentStatus(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Payment Status Stamp</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showTerms}
                      onChange={(e) => setShowTerms(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Terms & Conditions</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showFooterMessage}
                      onChange={(e) => setShowFooterMessage(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Footer Greeting Note</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showHsn}
                      onChange={(e) => setShowHsn(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show HSN/SAC Code Column</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showAmountInWords}
                      onChange={(e) => setShowAmountInWords(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show Grand Total in Words</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={showPoweredBy}
                      onChange={(e) => setShowPoweredBy(e.target.checked)}
                      className="w-4 h-4 rounded text-[#0984E3] border-slate-300 focus:ring-[#0984E3]"
                    />
                    <span>Show "Powered by GOLDEN BAZAAR" Footer</span>
                  </label>
                </div>
              </div>

              {/* 5. PREFIX, TERMS & GREETING */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Invoice Number Prefix
                  </label>
                  <input
                    type="text"
                    value={invoicePrefix}
                    onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Example: VY-2026-000142</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Terms & Conditions (Appears at bottom of invoice)
                  </label>
                  <textarea
                    rows={3}
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* REALISTIC LIVE PREVIEW MODAL */}
              {previewModalTemplate && (
                <InvoicePrintModal
                  invoice={{
                    ...generateSampleInvoice(business),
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

              {/* TEMPLATE SUBSCRIPTION UNLOCK MODAL */}
              {subscribingTemplate && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs animate-in fade-in">
                  <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 animate-modal-pop">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-xs font-black uppercase tracking-wider">
                          <Crown className="w-4 h-4" /> Monthly Template Subscription
                        </div>
                        <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                          Unlock {subscribingTemplate.name}
                        </h3>
                        <p className="text-xs text-slate-500">{subscribingTemplate.subtitle}</p>
                      </div>

                      <button
                        onClick={() => setSubscribingTemplate(null)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Pricing Summary Box */}
                    <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2">
                      <div className="flex justify-between items-baseline">
                        <span className="text-xs font-bold text-amber-950 dark:text-amber-200">Subscription Price:</span>
                        <div className="text-right">
                          <span className="text-2xl font-black text-amber-950 dark:text-amber-100 font-mono">
                            ₹{subscribingTemplate.monthlyPrice}
                          </span>
                          <span className="text-xs text-amber-800 dark:text-amber-300 font-medium"> /month</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-amber-800 dark:text-amber-300/80 leading-relaxed">
                        Automatic monthly renewal. Renews 30 days from unlock date. You can cancel or switch templates anytime from your settings.
                      </p>
                    </div>

                    {/* Payment Method Selector */}
                    <div className="space-y-2 text-xs">
                      <label className="block font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">
                        Select Payment Method
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSubscribingPaymentMethod('upi')}
                          className={`p-3 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                            subscribingPaymentMethod === 'upi'
                              ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600'
                          }`}
                        >
                          <QrCode className="w-4 h-4 text-blue-600" />
                          <span>Instant UPI / QR</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSubscribingPaymentMethod('card')}
                          className={`p-3 rounded-xl border text-left font-bold transition flex items-center gap-2 cursor-pointer ${
                            subscribingPaymentMethod === 'card'
                              ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600'
                          }`}
                        >
                          <CreditCard className="w-4 h-4 text-indigo-600" />
                          <span>Card / NetBanking</span>
                        </button>
                      </div>
                    </div>

                    {/* Transaction Reference (Optional) */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        UTR / Transaction Reference (Optional for instant simulation)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 402918273615"
                        value={subscribingUtr}
                        onChange={(e) => setSubscribingUtr(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    {/* Action buttons */}
                    <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setSubscribingTemplate(null)}
                        className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleExecuteSubscription}
                        disabled={subscribingLoading}
                        className="px-5 py-2.5 text-xs font-black rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {subscribingLoading ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Verifying...
                          </>
                        ) : (
                          <>
                            <Shield className="w-3.5 h-3.5" /> Confirm & Unlock ₹{subscribingTemplate.monthlyPrice}/mo
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'bank' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  UPI ID (VPA) for Instant Payments *
                </label>
                <input
                  type="text"
                  placeholder="e.g. yourshop@okaxis or 9820123456@paytm"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full max-w-md px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={accountNo}
                    onChange={(e) => setAccountNo(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={ifsc}
                    onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Branch Name
                  </label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-6">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Complete Data Export & Offline Backup
                </h4>
                <p className="text-xs text-slate-500">
                  Export all your products, sales invoices, khata ledger, suppliers, and customer balances into an encrypted JSON file for backup.
                </p>
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition"
                >
                  <Download className="w-4 h-4" /> Download Complete JSON Backup
                </button>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Restore Backup from JSON
                </h4>
                <p className="text-xs text-slate-500">
                  Restore a previously exported ShopMate backup file.
                </p>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 cursor-pointer transition">
                  <Upload className="w-4 h-4" /> Choose JSON File to Restore
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportBackup}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="p-4 bg-rose-50 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-900/60 space-y-2">
                <h4 className="text-xs font-bold text-rose-800 dark:text-rose-200 uppercase tracking-wider">
                  Reset Demo Retail Store
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Reset the database back to clean initial Indian retail sample data.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Reset store back to default demo state?')) {
                      resetToDemoData();
                    }
                  }}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition"
                >
                  Reset Demo Store
                </button>
              </div>
            </div>
          )}

          {/* Subscription & Backend Custom Claims Tab */}
          {activeTab === 'subscription' && (
            <div className="space-y-8">
              {/* 1. TOP: Modern Subscription Plans & Monthly/Yearly Segmented Switcher */}
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                <SubscriptionPlansSection />
              </div>

              {/* 2. BOTTOM: Claims Overview Banner & Quotas */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-900/20 via-sky-900/15 to-indigo-900/20 border border-blue-500/30 dark:border-blue-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-3 rounded-2xl bg-[#0984E3] text-white shadow-md">
                    <Shield className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {claims?.planName || `${business.plan.toUpperCase()} Plan`}
                      </h3>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 uppercase">
                        {claims?.subscriptionStatus || 'Active'}
                      </span>
                      {claims?.isSuperAdmin && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          PLATFORM OWNER
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Account: <strong>{claims?.email || business.email}</strong> • Tenant ID: <code className="font-mono text-blue-600 dark:text-cyan-400">{claims?.businessId || business.id}</code>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRefreshClaims}
                  disabled={syncingClaims}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition disabled:opacity-50 self-start md:self-auto cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-blue-500 ${syncingClaims ? 'animate-spin' : ''}`} />
                  <span>{syncingClaims ? 'Syncing Claims...' : 'Verify Backend Claims'}</span>
                </button>
              </div>

              {/* Active Quota & Custom Claims Telemetry */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 1. AI Usage Quota */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      Goldnifi AI Monthly Quota
                    </span>
                    <span className="text-blue-600 dark:text-cyan-400 font-mono">
                      {claims?.usage.aiRequestsThisMonth ?? 0} / {claims?.limits.maxAiRequestsPerMonth ? claims.limits.maxAiRequestsPerMonth : '∞'}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-300"
                      style={{
                        width: `${
                          claims?.limits.maxAiRequestsPerMonth
                            ? Math.min(100, ((claims.usage.aiRequestsThisMonth || 0) / claims.limits.maxAiRequestsPerMonth) * 100)
                            : 10
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Protected by <code>entitlementGuard('ai_usage')</code>
                  </p>
                </div>

                {/* 2. Invoices Allowance */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    <span>GST Invoices Limit</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                      {claims?.limits.maxInvoicesPerMonth === 0 ? 'Unlimited' : `${claims?.limits.maxInvoicesPerMonth}/mo`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Monthly invoices created: <strong>{claims?.usage.invoicesThisMonth ?? 0}</strong>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1.5">Zero per-invoice surcharges</p>
                </div>

                {/* 3. Branch & Staff Limits */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    <span>Branches Allowed</span>
                    <span className="text-blue-600 dark:text-cyan-400 font-mono font-bold">
                      {claims?.limits.maxBranches || 1} Counters
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Staff RBAC Users</span>
                    <span className="text-blue-600 dark:text-cyan-400 font-mono font-bold">
                      {claims?.limits.maxStaffUsers || 1} Accounts
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Enforced server-side in <code>entitlementGuard</code>
                  </p>
                </div>
              </div>

              {/* Verified Feature Entitlements Checklist */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                  Active Verified Entitlements in Custom Claims Token
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(Object.keys(FEATURE_METADATA) as (keyof typeof FEATURE_METADATA)[]).map((feat) => {
                    const isGranted = claims?.entitlements.includes(feat);
                    const meta = FEATURE_METADATA[feat];
                    return (
                      <div
                        key={feat}
                        className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                          isGranted
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200'
                            : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          {isGranted ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className="font-semibold truncate">{meta.title}</span>
                        </div>
                        <span className="text-[10px] uppercase font-bold ml-1 shrink-0">
                          {isGranted ? 'ACTIVE' : meta.minPlan}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Multi-Branch & Warehouses Tab (Protected by EntitlementGuard) */}
          {activeTab === 'branches' && (
            <EntitlementGuard feature="multi_branch">
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <GitBranch className="w-4 h-4 text-[#0984E3]" />
                    Multi-Branch & Warehouse Network Management
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Verified through <code>entitlementGuard('multi_branch')</code> middleware on <code>/api/branch/*</code>.
                  </p>
                </div>

                {loadingBranches ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Loading branch counters from secured backend...
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {branchLocations.map((br) => (
                        <div
                          key={br.id}
                          className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 flex items-start justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-sm text-slate-900 dark:text-white">{br.name}</h4>
                              {br.isPrimary && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">
                                  Primary
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{br.city} • {br.posCounters} POS Terminals</p>
                            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
                              ● Synchronized {new Date(br.inventorySyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-bold px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800">
                            {br.activeStaff} Staff
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Stock Transfer Action */}
                    <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                          Inter-Branch Stock Replenishment Memo
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Dispatches verified stock movement between Flagship Counter and Bandra Branch.
                        </p>
                        {transferStatus && (
                          <p className="text-xs font-bold mt-1.5 text-blue-600 dark:text-cyan-400">
                            {transferStatus}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleSimulateTransfer}
                        className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold shrink-0 transition"
                      >
                        Dispatch Test Transfer Memo
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </EntitlementGuard>
          )}

          {activeTab !== 'backup' && activeTab !== 'subscription' && activeTab !== 'branches' && (
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm transition active:scale-95"
              >
                <Save className="w-4 h-4" /> Save Business Settings
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

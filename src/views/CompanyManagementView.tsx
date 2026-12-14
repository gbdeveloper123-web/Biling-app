import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  GitBranch,
  Users,
  FileText,
  CreditCard,
  History,
  Settings,
  Download,
  Lock,
  Sparkles,
  Check,
  X,
  Eye,
  Layers,
  IndianRupee,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  CompanyRecord,
  BranchRecord,
  AccountEntitlementSummary,
  CompanyStaffMembership,
  CompanyBranchPaymentRecord,
  CompanyBranchActivityLog,
  CompanyPlanId,
  LegalBusinessType,
  CompanyPermissionAction,
  CompanyStaffRole,
} from '../types/companyBranch';
import { formatCurrency, formatDate } from '../utils/formatters';
import { launchCashfreePayment } from '../services/cashfreeService';

type CompanySubTab =
  | 'list'
  | 'add_wizard'
  | 'overview'
  | 'switcher'
  | 'profile'
  | 'subscription'
  | 'branches'
  | 'staff'
  | 'logs';

const ALL_PERMISSIONS_LIST: { id: CompanyPermissionAction; label: string }[] = [
  { id: 'view', label: 'View' },
  { id: 'create', label: 'Create' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Delete' },
  { id: 'approve', label: 'Approve' },
  { id: 'cancel', label: 'Cancel' },
  { id: 'refund', label: 'Refund' },
  { id: 'export', label: 'Export' },
  { id: 'print', label: 'Print' },
  { id: 'manage_staff', label: 'Manage Staff' },
  { id: 'manage_branch', label: 'Manage Branch' },
  { id: 'manage_inventory', label: 'Manage Inventory' },
  { id: 'access_accounting', label: 'Access Accounting' },
  { id: 'access_gst_reports', label: 'Access GST Reports' },
];

export const CompanyManagementView: React.FC = () => {
  const {
    business,
    switchBusiness,
    createNewBusiness,
    setActiveView,
  } = useShop();

  const [activeTab, setActiveTab] = useState<CompanySubTab>('list');
  const [loading, setLoading] = useState<boolean>(true);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [entitlementSummary, setEntitlementSummary] = useState<AccountEntitlementSummary | null>(null);
  const [staffMemberships, setStaffMemberships] = useState<CompanyStaffMembership[]>([]);
  const [payments, setPayments] = useState<CompanyBranchPaymentRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<CompanyBranchActivityLog[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('biz_01');
  const [activeBranchFilterId, setActiveBranchFilterId] = useState<string>('all');

  // List filters
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | CompanyPlanId>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'renewal' | 'branches'>('name');

  // Toast / Banner feedback
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(
    null
  );

  // Add Company 6-Step Wizard State
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [wizLegalName, setWizLegalName] = useState('');
  const [wizTradeName, setWizTradeName] = useState('');
  const [wizBusinessType, setWizBusinessType] = useState<LegalBusinessType>('Private Limited');
  const [wizCategory, setWizCategory] = useState('Retail & Supermarket');
  const [wizLogo, setWizLogo] = useState('');

  const [wizGstRegistered, setWizGstRegistered] = useState(true);
  const [wizGstin, setWizGstin] = useState('27AAACV8821K1Z5');
  const [wizPan, setWizPan] = useState('AAACV8821K');
  const [wizState, setWizState] = useState('Maharashtra');
  const [wizStateCode, setWizStateCode] = useState('27');
  const [wizAddress, setWizAddress] = useState('');
  const [wizTaxMode, setWizTaxMode] = useState<'exclusive' | 'inclusive'>('exclusive');
  const [wizDefaultGstRate, setWizDefaultGstRate] = useState<number>(18);

  const [wizMobile, setWizMobile] = useState('+91 98765 11220');
  const [wizEmail, setWizEmail] = useState('newcompany@vyaparrise.in');
  const [wizCity, setWizCity] = useState('Mumbai');
  const [wizPinCode, setWizPinCode] = useState('400001');

  const [wizFinYear, setWizFinYear] = useState('2026-27');
  const [wizInvPrefix, setWizInvPrefix] = useState('VYP-26-');
  const [wizInvStartNo, setWizInvStartNo] = useState<number>(1001);
  const [wizInvTemplate, setWizInvTemplate] = useState('template_1');
  const [wizBankName, setWizBankName] = useState('HDFC Bank');
  const [wizAccountNo, setWizAccountNo] = useState('');
  const [wizIfsc, setWizIfsc] = useState('');
  const [wizOpeningCash, setWizOpeningCash] = useState<number>(50000);
  const [wizOpeningBank, setWizOpeningBank] = useState<number>(200000);

  const [wizOpeningStockImport, setWizOpeningStockImport] = useState(true);
  const [wizManagerName, setWizManagerName] = useState('Store Manager');
  const [wizPreventNegativeStock, setWizPreventNegativeStock] = useState(true);
  const [wizPermissions, setWizPermissions] = useState<CompanyPermissionAction[]>(
    ALL_PERMISSIONS_LIST.map((p) => p.id)
  );

  const [wizPlanId, setWizPlanId] = useState<CompanyPlanId>('pro');
  const [wizBillingCycle, setWizBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [wizPaymentMethod, setWizPaymentMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [wizPaymentSimStatus, setWizPaymentSimStatus] = useState<'verified' | 'pending' | 'failed'>('verified');
  const [isSubmittingWizard, setIsSubmittingWizard] = useState(false);

  // +100 Invoices for ₹50 Add-on state
  const [invoiceAddonPacks, setInvoiceAddonPacks] = useState<number>(1);
  const [isBuyingInvoiceAddon, setIsBuyingInvoiceAddon] = useState(false);

  // Staff modal state
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffRole, setStaffRole] = useState<CompanyStaffRole>('branch_manager');
  const [staffBranchId, setStaffBranchId] = useState<string>('all');
  const [staffPerms, setStaffPerms] = useState<CompanyPermissionAction[]>([
    'view',
    'create',
    'edit',
    'print',
    'manage_inventory',
  ]);
  const [simulatedActorRole, setSimulatedActorRole] = useState<'primary_owner' | 'secondary_owner'>(
    'primary_owner'
  );

  // Profile edit state
  const [editTradeName, setEditTradeName] = useState('');
  const [editLegalName, setEditLegalName] = useState('');
  const [editGstin, setEditGstin] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editInvPrefix, setEditInvPrefix] = useState('');

  const fetchBootstrapData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/company-branch/bootstrap');
      const data = await res.json();
      if (data?.success) {
        setCompanies(data.companies || []);
        setBranches(data.branches || []);
        setEntitlementSummary(data.entitlementSummary || null);
        setStaffMemberships(data.staffMemberships || []);
        setPayments(data.payments || []);
        setActivityLogs(data.activityLogs || []);
      }
    } catch (err) {
      console.error('Failed to load Company & Branch bootstrap:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBootstrapData();
  }, []);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.companyId === selectedCompanyId) || companies[0],
    [companies, selectedCompanyId]
  );

  useEffect(() => {
    if (selectedCompany) {
      setEditTradeName(selectedCompany.tradeName);
      setEditLegalName(selectedCompany.legalName);
      setEditGstin(selectedCompany.gstDetails.gstin);
      setEditMobile(selectedCompany.contact.mobile);
      setEditAddress(selectedCompany.gstDetails.registeredAddress);
      setEditInvPrefix(selectedCompany.accountingSetup.invoicePrefix);
    }
  }, [selectedCompany]);

  const filteredCompanies = useMemo(() => {
    return companies
      .filter((c) => {
        if (planFilter !== 'all' && c.subscription.planId !== planFilter) return false;
        if (statusFilter !== 'all' && c.companyStatus !== statusFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            c.tradeName.toLowerCase().includes(q) ||
            c.legalName.toLowerCase().includes(q) ||
            c.gstDetails.gstin.toLowerCase().includes(q) ||
            c.contact.city.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.tradeName.localeCompare(b.tradeName);
        if (sortBy === 'branches') return b.usage.activeBranchesCount - a.usage.activeBranchesCount;
        return new Date(a.subscription.renewalDate).getTime() - new Date(b.subscription.renewalDate).getTime();
      });
  }, [companies, planFilter, statusFilter, searchQuery, sortBy]);

  const companyBranches = useMemo(
    () => branches.filter((b) => b.companyId === selectedCompany?.companyId),
    [branches, selectedCompany]
  );

  const companyStaff = useMemo(
    () => staffMemberships.filter((s) => s.companyId === selectedCompany?.companyId),
    [staffMemberships, selectedCompany]
  );

  const companyLogs = useMemo(
    () => activityLogs.filter((l) => l.companyId === selectedCompany?.companyId),
    [activityLogs, selectedCompany]
  );

  // Live quote calculation for Step 6 of Add Company Wizard
  const wizardQuote = useMemo(() => {
    const hasFreeSlot = (entitlementSummary?.remainingFreeAdditionalCompanySlots || 0) > 0;
    const creationBase = hasFreeSlot ? 0 : 299;
    const creationGst = Number(((creationBase * 18) / 100).toFixed(2));
    const creationTotal = Number((creationBase + creationGst).toFixed(2));

    const planPrices: Record<CompanyPlanId, { name: string; monthly: number; yearly: number }> = {
      starter: { name: 'Starter Plan', monthly: 120, yearly: 1200 },
      pro: { name: 'Professional Plan', monthly: 299, yearly: 2990 },
      business: { name: 'Business Plan', monthly: 499, yearly: 4990 },
    };
    const p = planPrices[wizPlanId];
    const subBase = wizBillingCycle === 'yearly' ? p.yearly : p.monthly;
    const subGst = Number(((subBase * 18) / 100).toFixed(2));
    const subTotal = Number((subBase + subGst).toFixed(2));

    return {
      hasFreeSlot,
      creationBase,
      creationGst,
      creationTotal,
      planName: p.name,
      subBase,
      subGst,
      subTotal,
      grandSubtotal: Number((creationBase + subBase).toFixed(2)),
      grandGst: Number((creationGst + subGst).toFixed(2)),
      grandTotal: Number((creationTotal + subTotal).toFixed(2)),
    };
  }, [entitlementSummary, wizPlanId, wizBillingCycle]);

  const handleSwitchActiveCompany = (comp: CompanyRecord) => {
    if (comp.companyStatus === 'draft' || comp.companyStatus === 'payment_pending') {
      setBannerMsg({
        type: 'warning',
        text: `Cannot switch operational POS to "${comp.tradeName}" until its payment is verified. Use Retry Payment to activate.`,
      });
      return;
    }
    setSelectedCompanyId(comp.companyId);
    switchBusiness(comp.companyId);
    localStorage.setItem('vyaparrise_active_company_id', comp.companyId);
    localStorage.setItem('vyaparrise_active_branch_id', 'all');
    setActiveBranchFilterId('all');
    setBannerMsg({
      type: 'success',
      text: `Switched active workspace to "${comp.tradeName}" (${comp.subscription.planName}). Strict company data isolation is active.`,
    });
  };

  const handleCreateCompanySubmit = async () => {
    if (!wizLegalName.trim()) {
      setBannerMsg({ type: 'error', text: 'Please enter the Legal Business Name in Step 1.' });
      setWizardStep(1);
      return;
    }

    setIsSubmittingWizard(true);
    setBannerMsg(null);
    try {
      let resolvedSimStatus: 'verified' | 'pending' | 'failed' = 'verified';
      let resolvedMethod = wizPaymentMethod;

      if (wizardQuote.grandTotal > 0) {
        const cfResult = await launchCashfreePayment({
          amount: wizardQuote.grandTotal,
          customerId: business.id,
          customerName: wizTradeName.trim() || wizLegalName.trim(),
          customerPhone: wizMobile.trim() || business.phone || '9876543210',
          customerEmail: wizEmail.trim() || business.email || 'owner@vyaparise.in',
          orderNote: `New Company Creation & ${wizardQuote.planName} Subscription`,
        });

        if (!cfResult.paid) {
          setBannerMsg({
            type: 'error',
            text:
              cfResult.error ||
              'Payment was not completed on Cashfree Payment Gateway. Please complete payment to activate the company.',
          });
          setIsSubmittingWizard(false);
          return;
        }
        resolvedSimStatus = 'verified';
        resolvedMethod = (cfResult.paymentMethod?.toLowerCase().includes('card')
          ? 'card'
          : cfResult.paymentMethod?.toLowerCase().includes('net')
          ? 'netbanking'
          : 'upi') as any;
      }

      const res = await fetch('/api/company-branch/companies/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: `idem_cmp_${wizLegalName.trim()}_${Date.now()}`,
          paymentSimulationStatus: resolvedSimStatus,
          paymentMethod: resolvedMethod,
          planId: wizPlanId,
          billingCycle: wizBillingCycle,
          basicDetails: {
            legalName: wizLegalName,
            tradeName: wizTradeName || wizLegalName,
            businessType: wizBusinessType,
            businessCategory: wizCategory,
            logo: wizLogo,
          },
          gstDetails: {
            gstRegistered: wizGstRegistered,
            gstin: wizGstRegistered ? wizGstin : '',
            pan: wizPan,
            state: wizState,
            stateCode: wizStateCode,
            registeredAddress: wizAddress,
            taxMode: wizTaxMode,
            defaultGstRate: wizDefaultGstRate,
          },
          contact: {
            mobile: wizMobile,
            email: wizEmail,
            city: wizCity,
            state: wizState,
            pinCode: wizPinCode,
          },
          accountingSetup: {
            financialYear: wizFinYear,
            invoicePrefix: wizInvPrefix,
            startingInvoiceNumber: wizInvStartNo,
            defaultGstSettings: 'Standard GST',
            invoiceTemplate: wizInvTemplate,
            bankDetails: {
              bankName: wizBankName,
              accountNo: wizAccountNo,
              ifsc: wizIfsc,
              branch: wizCity,
            },
            openingCashBalance: wizOpeningCash,
            openingBankBalance: wizOpeningBank,
          },
          inventoryAccess: {
            openingStockImport: wizOpeningStockImport,
            assignedStaffIds: [],
            defaultPermissions: wizPermissions,
            ownerName: business.ownerName || 'Gaurav Bhardwaj',
            managerName: wizManagerName,
            preventNegativeStock: wizPreventNegativeStock,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.error || 'Failed to create company' });
        return;
      }

      await fetchBootstrapData();
      if (data.company) {
        setSelectedCompanyId(data.company.companyId);
        if (data.success) {
          // Also sync into ShopContext allBusinesses so header switcher sees it immediately
          createNewBusiness({
            ...business,
            name: data.company.tradeName,
            gstin: data.company.gstDetails.gstin,
            phone: data.company.contact.mobile,
            email: data.company.contact.email,
            city: data.company.contact.city,
            state: data.company.contact.state,
            pinCode: data.company.contact.pinCode,
            plan: data.company.subscription.planId,
          });
          setActiveTab('overview');
          setBannerMsg({ type: 'success', text: data.message });
        } else {
          setActiveTab('list');
          setBannerMsg({ type: 'warning', text: data.message });
        }
      }
      // Reset wizard
      setWizardStep(1);
      setWizLegalName('');
      setWizTradeName('');
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message || 'Network error while creating company' });
    } finally {
      setIsSubmittingWizard(false);
    }
  };

  const handleRetryCompanyPayment = async (companyId: string) => {
    try {
      const comp = companies.find((c) => c.companyId === companyId);
      const retryAmount =
        comp?.subscription?.planId === 'business'
          ? 588.82
          : comp?.subscription?.planId === 'pro'
          ? 352.82
          : 141.6;
      const cfResult = await launchCashfreePayment({
        amount: retryAmount,
        customerId: companyId,
        customerName: comp?.tradeName || business.name,
        customerPhone: comp?.contact?.mobile || business.phone || '9876543210',
        customerEmail: comp?.contact?.email || business.email || 'owner@vyaparise.in',
        orderNote: `Retry Company Subscription Payment (${comp?.tradeName || companyId})`,
      });
      if (!cfResult.paid) {
        setBannerMsg({
          type: 'error',
          text: cfResult.error || 'Payment was not completed on Cashfree Payment Gateway.',
        });
        return;
      }

      const res = await fetch(`/api/company-branch/companies/${companyId}/retry-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod: 'upi' }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchBootstrapData();
        setSelectedCompanyId(companyId);
        setActiveTab('overview');
        setBannerMsg({
          type: 'success',
          text: `Payment verified via Cashfree (${cfResult.transactionRef})! "${data.company.tradeName}" and its Primary Branch are now active.`,
        });
      }
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message || 'Retry payment failed' });
    }
  };

  const handlePurchase100InvoicesAddon = async () => {
    if (!selectedCompany) return;
    setIsBuyingInvoiceAddon(true);
    try {
      const totalInclGst = Number((invoiceAddonPacks * 50 * 1.18).toFixed(2));
      const cfResult = await launchCashfreePayment({
        amount: totalInclGst,
        customerId: selectedCompany.companyId,
        customerName: selectedCompany.tradeName,
        customerPhone: selectedCompany.contact.mobile || business.phone || '9876543210',
        customerEmail: selectedCompany.contact.email || business.email || 'owner@vyaparise.in',
        orderNote: `+${invoiceAddonPacks * 100} Sales Invoices Add-on (${selectedCompany.tradeName})`,
      });
      if (!cfResult.paid) {
        setBannerMsg({
          type: 'error',
          text: cfResult.error || 'Payment was not completed on Cashfree Payment Gateway.',
        });
        return;
      }

      const res = await fetch('/api/company-branch/addons/invoices-100', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: selectedCompany.companyId,
          packsCount: invoiceAddonPacks,
          paymentMethod: 'upi',
          idempotencyKey: `idem_inv100_${cfResult.orderId}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchBootstrapData();
        setBannerMsg({
          type: 'success',
          text: `${data.message} (Cashfree Ref: ${cfResult.transactionRef})`,
        });
      } else {
        setBannerMsg({ type: 'error', text: data.error || 'Failed to activate 100 Invoices Add-on' });
      }
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message || 'Error purchasing add-on' });
    } finally {
      setIsBuyingInvoiceAddon(false);
    }
  };

  const handleUpdateSubscriptionStatus = async (
    action: 'upgrade_or_renew' | 'simulate_expiry' | 'cancel_subscription',
    planId?: CompanyPlanId,
    billingCycle?: 'monthly' | 'yearly'
  ) => {
    if (!selectedCompany) return;
    if (simulatedActorRole === 'secondary_owner') {
      setBannerMsg({
        type: 'error',
        text: 'Access Denied: Secondary Owners cannot modify company subscriptions or sensitive payment settings. Primary Owner authorization is required.',
      });
      return;
    }

    try {
      const res = await fetch(`/api/company-branch/companies/${selectedCompany.companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionAction: action,
          planId,
          billingCycle,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchBootstrapData();
        setBannerMsg({
          type: action === 'upgrade_or_renew' ? 'success' : 'warning',
          text:
            action === 'upgrade_or_renew'
              ? `Updated "${selectedCompany.tradeName}" subscription to ${data.company.subscription.planName} (Active).`
              : `Simulated subscription ${
                  action === 'simulate_expiry' ? 'expiry' : 'cancellation'
                } for "${selectedCompany.tradeName}". All business data is 100% preserved in Read-Only Grace mode and Account-Level Free Branch Allowance has been recalculated.`,
        });
      }
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message });
    }
  };

  const handleSaveCompanyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCompany) return;
    try {
      const res = await fetch(`/api/company-branch/companies/${selectedCompany.companyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          legalName: editLegalName,
          tradeName: editTradeName,
          gstDetails: {
            ...selectedCompany.gstDetails,
            gstin: editGstin,
            registeredAddress: editAddress,
          },
          contact: {
            ...selectedCompany.contact,
            mobile: editMobile,
          },
          accountingSetup: {
            ...selectedCompany.accountingSetup,
            invoicePrefix: editInvPrefix,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchBootstrapData();
        setBannerMsg({ type: 'success', text: `Saved profile settings for "${editTradeName}".` });
      }
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message });
    }
  };

  const handleAddCompanyStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCompany || !staffName.trim()) return;
    try {
      const res = await fetch('/api/company-branch/staff/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: selectedCompany.companyId,
          branchId: staffBranchId,
          name: staffName,
          email: staffEmail,
          phone: staffPhone,
          role: staffRole,
          permissions: staffPerms,
          actorRole: simulatedActorRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.error || 'Failed to save staff member' });
        return;
      }
      await fetchBootstrapData();
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('');
      setBannerMsg({
        type: 'success',
        text: `Added "${data.member.name}" (${data.member.role.replace('_', ' ')}) to ${selectedCompany.tradeName}.`,
      });
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5 pb-24">
      {/* Top Header & Account-Level Entitlement Summary Strip */}
      <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#0984E3]" />
              <h1 className="text-lg sm:text-xl font-black text-[#1E272E] dark:text-white tracking-tight">
                Company Management &amp; Multi-Business Control
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              One Primary Owner Account • Independent GST, Inventory, Accounting &amp; Subscription per Company • Strict Company Isolation
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('branches')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-[#1E272E] dark:text-white hover:bg-slate-200/70 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#0984E3]" />
              <span>Branch Management ({branches.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWizardStep(1);
                setActiveTab('add_wizard');
              }}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#0984E3] hover:bg-blue-600 text-white shadow-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>+ Add New Company</span>
            </button>
          </div>
        </div>

        {/* Account-Level Entitlement Metrics */}
        {entitlementSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 tabular-nums">
            <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/60">
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Active Companies
              </div>
              <div className="text-base font-black text-[#1E272E] dark:text-white mt-0.5">
                {entitlementSummary.activeCompaniesCount} / {entitlementSummary.totalCompaniesCount} Total
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Primary Owner: Gaurav Bhardwaj
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/60">
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Free Additional Company Slots
              </div>
              <div className="text-base font-black text-[#0984E3] mt-0.5">
                {entitlementSummary.remainingFreeAdditionalCompanySlots} Available
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Used {entitlementSummary.usedFreeAdditionalCompanySlots} of {entitlementSummary.totalFreeAdditionalCompanySlots} free slots
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/60">
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Account Free Branch Pool
              </div>
              <div className="text-base font-black text-[#16A34A] mt-0.5">
                {entitlementSummary.remainingFreeAdditionalBranchSlots} Free Slots Left
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Used {entitlementSummary.usedFreeAdditionalBranchSlots} of {entitlementSummary.totalFreeAdditionalBranchSlots} shared slots
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700/60">
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Next Company Creation Fee
              </div>
              <div className="text-base font-black text-[#1E272E] dark:text-white mt-0.5 font-mono">
                {entitlementSummary.nextCompanyRequiresCreationFee
                  ? '₹299 + GST (One-time)'
                  : '₹0 (Covered by Free Slot)'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                + Independent Company Subscription
              </div>
            </div>
          </div>
        )}

        {/* Over-Allowance Warning Banner (Section 12) */}
        {entitlementSummary?.overAllowanceWarning && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Account-Level Branch Allowance Alert</p>
              <p className="mt-0.5">{entitlementSummary.overAllowanceMessage}</p>
            </div>
          </div>
        )}

        {/* Action Feedback Banner */}
        {bannerMsg && (
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-semibold ${
              bannerMsg.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : bannerMsg.type === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 9-Item Sub-Navigation Strip (Section 3) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800 no-scrollbar">
          {[
            { id: 'list', label: '1. Company List' },
            { id: 'add_wizard', label: '2. Add New Company' },
            { id: 'switcher', label: '3. Company & Branch Switcher' },
            { id: 'overview', label: '4. Company Overview' },
            { id: 'profile', label: '5. Company Profile' },
            { id: 'subscription', label: '6. Company Subscription & +100 Invoices Add-on' },
            { id: 'branches', label: '7. Company Branches' },
            { id: 'staff', label: '8. Company Staff & RBAC' },
            { id: 'logs', label: '9. Company Activity Logs' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as CompanySubTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'bg-[#F5F6FA] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* =====================================================================
          TAB 1: COMPANY LIST (Section 3)
      ===================================================================== */}
      {activeTab === 'list' && (
        <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
          {/* Search, Filters & Sorting */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company name, GSTIN, or city..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs text-[#1E272E] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold text-[#1E272E] dark:text-white"
              >
                <option value="all">All Plans</option>
                <option value="starter">Starter (₹120/mo)</option>
                <option value="pro">Professional (₹299/mo)</option>
                <option value="business">Business (₹499/mo)</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold text-[#1E272E] dark:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="payment_pending">Payment Pending</option>
                <option value="draft">Draft / Failed</option>
                <option value="expired_grace">Expired (Grace Read-Only)</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold text-[#1E272E] dark:text-white"
              >
                <option value="name">Sort by Name</option>
                <option value="renewal">Sort by Renewal Date</option>
                <option value="branches">Sort by Total Branches</option>
              </select>
            </div>
          </div>

          {/* Companies Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-800 bg-[#F5F6FA] dark:bg-slate-800/50 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-3.5 font-bold">Company Name &amp; Type</th>
                  <th className="py-3 px-3.5 font-bold">GSTIN / Legal Status</th>
                  <th className="py-3 px-3.5 font-bold">Subscription Plan</th>
                  <th className="py-3 px-3.5 font-bold">Renewal Date</th>
                  <th className="py-3 px-3.5 font-bold text-center">Branches</th>
                  <th className="py-3 px-3.5 font-bold">Company Status</th>
                  <th className="py-3 px-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {filteredCompanies.map((comp) => {
                  const isCurrentSelected = comp.companyId === selectedCompany?.companyId;
                  return (
                    <tr
                      key={comp.companyId}
                      className={`hover:bg-[#F5F6FA]/70 dark:hover:bg-slate-800/40 transition ${
                        isCurrentSelected ? 'bg-[#0984E3]/[0.04]' : ''
                      }`}
                    >
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[#0984E3] text-white font-black text-sm flex items-center justify-center shrink-0">
                            {comp.tradeName.substring(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-[#1E272E] dark:text-white flex items-center gap-1.5">
                              <span>{comp.tradeName}</span>
                              {isCurrentSelected && (
                                <span className="text-[10px] font-bold text-[#0984E3]">
                                  · Active Workspace
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {comp.businessType} · {comp.contact.city}, {comp.contact.state}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3.5 font-mono">
                        {comp.gstDetails.gstRegistered && comp.gstDetails.gstin ? (
                          <div>
                            <span className="font-bold text-[#1E272E] dark:text-white">
                              {comp.gstDetails.gstin}
                            </span>
                            <div className="text-[10px] text-[#16A34A]">GST Registered</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Unregistered</span>
                        )}
                      </td>

                      <td className="py-3 px-3.5">
                        <div className="font-bold text-[#0984E3]">
                          {comp.subscription.planName}
                        </div>
                        <div className="text-[11px] text-slate-500 capitalize">
                          {comp.subscription.billingCycle} · Status: {comp.subscription.status.replace('_', ' ')}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 font-medium text-[#1E272E] dark:text-slate-200">
                        {formatDate(comp.subscription.renewalDate)}
                      </td>

                      <td className="py-3 px-3.5 text-center font-bold text-[#1E272E] dark:text-white">
                        {comp.usage.activeBranchesCount}
                      </td>

                      <td className="py-3 px-3.5">
                        {comp.companyStatus === 'active' ? (
                          <span className="font-bold text-[#16A34A]">Active</span>
                        ) : comp.companyStatus === 'payment_pending' ? (
                          <span className="font-bold text-[#F59E0B]">Payment Pending</span>
                        ) : comp.companyStatus === 'expired_grace' ? (
                          <span className="font-bold text-[#DC2626]">Expired (Read-Only Grace)</span>
                        ) : (
                          <span className="font-bold text-[#DC2626]">Draft / Payment Failed</span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(comp.companyStatus === 'payment_pending' || comp.companyStatus === 'draft') && (
                            <button
                              type="button"
                              onClick={() => handleRetryCompanyPayment(comp.companyId)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#16A34A] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              Retry Payment
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCompanyId(comp.companyId);
                              setActiveTab('overview');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-[#1E272E] dark:text-white cursor-pointer whitespace-nowrap"
                          >
                            View Details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCompanyId(comp.companyId);
                              setActiveTab('profile');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-[#1E272E] dark:text-white cursor-pointer whitespace-nowrap"
                          >
                            Manage
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchActiveCompany(comp)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0984E3] hover:bg-blue-600 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Switch Company
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: ADD NEW COMPANY (6-STEP WIZARD WITH SEPARATE CREATION FEE & SUBSCRIPTION)
      ===================================================================== */}
      {activeTab === 'add_wizard' && (
        <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#1E272E] dark:text-white">
                Add New Company — 6-Step Registration &amp; Entitlement Wizard
              </h2>
              <p className="text-xs text-slate-500">
                Creates an isolated company environment under your Primary Owner account.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setWizardStep(st)}
                  className={`w-7 h-7 rounded-lg text-xs font-black transition cursor-pointer ${
                    wizardStep === st
                      ? 'bg-[#0984E3] text-white'
                      : wizardStep > st
                      ? 'bg-emerald-500/15 text-[#16A34A]'
                      : 'bg-[#F5F6FA] dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* STEP 1: Basic Business Details */}
          {wizardStep === 1 && (
            <div className="space-y-4">
              <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                Step 1 of 6: Basic Business Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Legal Business Name *
                  </label>
                  <input
                    type="text"
                    value={wizLegalName}
                    onChange={(e) => setWizLegalName(e.target.value)}
                    placeholder="e.g., Sunrise Retail Ventures Pvt. Ltd."
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Trade Name (Store / Brand Name) *
                  </label>
                  <input
                    type="text"
                    value={wizTradeName}
                    onChange={(e) => setWizTradeName(e.target.value)}
                    placeholder="e.g., Sunrise Supermart"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Business Constitution Type *
                  </label>
                  <select
                    value={wizBusinessType}
                    onChange={(e) => setWizBusinessType(e.target.value as LegalBusinessType)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="Proprietorship">Proprietorship</option>
                    <option value="Partnership">Partnership</option>
                    <option value="LLP">LLP</option>
                    <option value="Private Limited">Private Limited</option>
                    <option value="Public Limited">Public Limited</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Business Category
                  </label>
                  <input
                    type="text"
                    value={wizCategory}
                    onChange={(e) => setWizCategory(e.target.value)}
                    placeholder="e.g., Grocery, Electronics, Textiles, Pharmacy"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                >
                  Next: GST &amp; Legal Info →
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: GST & Legal Information */}
          {wizardStep === 2 && (
            <div className="space-y-4">
              <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                Step 2 of 6: GST and Legal Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    GST Registration Status
                  </label>
                  <select
                    value={wizGstRegistered ? 'registered' : 'unregistered'}
                    onChange={(e) => setWizGstRegistered(e.target.value === 'registered')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="registered">GST Registered Regular / Composition</option>
                    <option value="unregistered">Unregistered Business</option>
                  </select>
                </div>
                {wizGstRegistered && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      15-Digit GSTIN
                    </label>
                    <input
                      type="text"
                      value={wizGstin}
                      onChange={(e) => setWizGstin(e.target.value.toUpperCase())}
                      placeholder="27AAACV8821K1Z5"
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Company PAN
                  </label>
                  <input
                    type="text"
                    value={wizPan}
                    onChange={(e) => setWizPan(e.target.value.toUpperCase())}
                    placeholder="AAACV8821K"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    State &amp; State Code
                  </label>
                  <input
                    type="text"
                    value={wizState}
                    onChange={(e) => setWizState(e.target.value)}
                    placeholder="Maharashtra"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Registered Business Address
                  </label>
                  <input
                    type="text"
                    value={wizAddress}
                    onChange={(e) => setWizAddress(e.target.value)}
                    placeholder="Complete street, building, and area address"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                >
                  Next: Contact Information →
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Contact Information */}
          {wizardStep === 3 && (
            <div className="space-y-4">
              <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                Step 3 of 6: Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    value={wizMobile}
                    onChange={(e) => setWizMobile(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Official Email *
                  </label>
                  <input
                    type="email"
                    value={wizEmail}
                    onChange={(e) => setWizEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    value={wizCity}
                    onChange={(e) => setWizCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    value={wizPinCode}
                    onChange={(e) => setWizPinCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(4)}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                >
                  Next: Accounting &amp; Invoice Setup →
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Accounting and Invoice Setup */}
          {wizardStep === 4 && (
            <div className="space-y-4">
              <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                Step 4 of 6: Accounting and Invoice Setup
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Financial Year
                  </label>
                  <select
                    value={wizFinYear}
                    onChange={(e) => setWizFinYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="2026-27">FY 2026-27 (Apr 2026 - Mar 2027)</option>
                    <option value="2025-26">FY 2025-26 (Apr 2025 - Mar 2026)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Invoice Prefix
                  </label>
                  <input
                    type="text"
                    value={wizInvPrefix}
                    onChange={(e) => setWizInvPrefix(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Starting Invoice Number
                  </label>
                  <input
                    type="number"
                    value={wizInvStartNo}
                    onChange={(e) => setWizInvStartNo(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Bank Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={wizBankName}
                    onChange={(e) => setWizBankName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Opening Cash Balance (₹)
                  </label>
                  <input
                    type="number"
                    value={wizOpeningCash}
                    onChange={(e) => setWizOpeningCash(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Opening Bank Balance (₹)
                  </label>
                  <input
                    type="number"
                    value={wizOpeningBank}
                    onChange={(e) => setWizOpeningBank(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(5)}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                >
                  Next: Inventory &amp; Access →
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: Inventory and Access */}
          {wizardStep === 5 && (
            <div className="space-y-4">
              <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                Step 5 of 6: Inventory and Access
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Primary Owner (Account Holder)
                  </label>
                  <input
                    type="text"
                    disabled
                    value="Gaurav Bhardwaj (Primary Owner)"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-slate-100 dark:bg-slate-800/50 text-xs font-bold text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Designated Company Manager Name
                  </label>
                  <input
                    type="text"
                    value={wizManagerName}
                    onChange={(e) => setWizManagerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="chk_neg_stock"
                    checked={wizPreventNegativeStock}
                    onChange={(e) => setWizPreventNegativeStock(e.target.checked)}
                    className="rounded"
                  />
                  <label htmlFor="chk_neg_stock" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Prevent negative stock billing across all branches of this company
                  </label>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="chk_open_stock"
                    checked={wizOpeningStockImport}
                    onChange={(e) => setWizOpeningStockImport(e.target.checked)}
                    className="rounded"
                  />
                  <label htmlFor="chk_open_stock" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Initialize ready-to-use product catalogue structure
                  </label>
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(4)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(6)}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                >
                  Next: Review &amp; Payment →
                </button>
              </div>
            </div>
          )}

          {/* STEP 6: Review and Payment (Separate Creation Fee + Independent Subscription) */}
          {wizardStep === 6 && (
            <div className="space-y-5">
              <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                Step 6 of 6: Review &amp; Two-Item Payment Breakdown
              </h3>

              {/* Free Company Allowance Notice */}
              <div
                className={`p-4 rounded-xl border text-xs ${
                  wizardQuote.hasFreeSlot
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                {wizardQuote.hasFreeSlot ? (
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Free Additional Company Entitlement Available ({entitlementSummary?.remainingFreeAdditionalCompanySlots} slot left)
                      </p>
                      <p className="mt-0.5">
                        Your one-time Company Creation Fee is <strong>₹0</strong> (covered by your active subscription entitlement). The new company still requires its own independent subscription below.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#0984E3] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Free Additional Company Allowance Exhausted — One-Time Creation Fee Applies
                      </p>
                      <p className="mt-0.5">
                        A one-time Company Creation Fee of <strong>₹299 + 18% GST</strong> applies (NOT a monthly charge), plus the new company&apos;s own subscription plan.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Select Subscription Plan for the New Company */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    id: 'starter' as CompanyPlanId,
                    name: 'Starter Plan',
                    price: wizBillingCycle === 'yearly' ? 1200 : 120,
                    desc: '1 Owner, 0 Staff • 600 Products • 200 Invoices/mo • 0 Free Extra Branches',
                  },
                  {
                    id: 'pro' as CompanyPlanId,
                    name: 'Professional Plan',
                    price: wizBillingCycle === 'yearly' ? 2990 : 299,
                    desc: '1 Owner + 2 Staff • 1,500 Products • 300 Invoices/mo • +3 Free Branch Slots',
                  },
                  {
                    id: 'business' as CompanyPlanId,
                    name: 'Business Plan',
                    price: wizBillingCycle === 'yearly' ? 4990 : 499,
                    desc: '1 Owner + 9 Staff • 4,000 Products • 2,500 Invoices/mo • +5 Free Branch Slots',
                  },
                ].map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setWizPlanId(pl.id)}
                    className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                      wizPlanId === pl.id
                        ? 'border-2 border-[#0984E3] bg-[#0984E3]/5'
                        : 'border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#1E272E] dark:text-white">
                        {pl.name}
                      </span>
                      <span className="text-sm font-black text-[#0984E3] font-mono">
                        ₹{pl.price}/{wizBillingCycle === 'yearly' ? 'yr' : 'mo'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{pl.desc}</p>
                  </button>
                ))}
              </div>

              {/* Two Separate Payment Items Table */}
              <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F5F6FA] dark:bg-slate-800 font-bold text-xs text-[#1E272E] dark:text-white flex items-center justify-between">
                  <span>Separate Payment Breakdown (Exclusive of 18% GST)</span>
                  <div className="inline-flex rounded-lg bg-white dark:bg-slate-900 p-0.5 border border-[#E2E8F0] dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setWizBillingCycle('monthly')}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                        wizBillingCycle === 'monthly' ? 'bg-[#0984E3] text-white' : 'text-slate-500'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizBillingCycle('yearly')}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                        wizBillingCycle === 'yearly' ? 'bg-[#0984E3] text-white' : 'text-slate-500'
                      }`}
                    >
                      Yearly (10+2)
                    </button>
                  </div>
                </div>
                <div className="p-4 space-y-2.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="font-bold text-[#1E272E] dark:text-white">
                        Item 1: Company Creation Fee (One-Time Charge)
                      </span>
                      <div className="text-[11px] text-slate-500">
                        {wizardQuote.hasFreeSlot
                          ? 'Covered by available Free Additional Company Entitlement'
                          : 'One-time company setup fee (₹299 + 18% GST)'}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-bold text-[#1E272E] dark:text-white">
                        ₹{wizardQuote.creationBase.toFixed(2)} + ₹{wizardQuote.creationGst.toFixed(2)} GST
                      </div>
                      <div className="text-[11px] font-bold text-[#0984E3]">
                        Total: ₹{wizardQuote.creationTotal.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="font-bold text-[#1E272E] dark:text-white">
                        Item 2: Company Subscription ({wizardQuote.planName} — {wizBillingCycle})
                      </span>
                      <div className="text-[11px] text-slate-500">
                        Independent subscription for {wizTradeName || wizLegalName || 'New Company'}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-bold text-[#1E272E] dark:text-white">
                        ₹{wizardQuote.subBase.toFixed(2)} + ₹{wizardQuote.subGst.toFixed(2)} GST
                      </div>
                      <div className="text-[11px] font-bold text-[#0984E3]">
                        Total: ₹{wizardQuote.subTotal.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 text-sm font-black text-[#1E272E] dark:text-white font-mono">
                    <span>Total Payable Now (Incl. 18% GST)</span>
                    <span className="text-[#0984E3]">₹{wizardQuote.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Official Cashfree Payment Gateway Notice */}
              <div className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="text-xs">
                    <p className="font-black text-[#1E272E] dark:text-white">
                      Cashfree Payments — Live Production Gateway
                    </p>
                    <p className="text-slate-500">
                      Pay securely via UPI QR, Google Pay, PhonePe, Paytm, Credit/Debit Cards, or Net Banking.
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-black text-[10px] uppercase shrink-0">
                  Live PG
                </span>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(5)}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  disabled={isSubmittingWizard}
                  onClick={handleCreateCompanySubmit}
                  className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  {isSubmittingWizard
                    ? 'Opening Cashfree Gateway...'
                    : `Pay ₹${wizardQuote.grandTotal.toFixed(2)} via Cashfree & Create Company`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: COMPANY & BRANCH SWITCHER (Section 2 & 8)
      ===================================================================== */}
      {activeTab === 'switcher' && (
        <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#1E272E] dark:text-white">
              Company Switcher &amp; Branch Context Selector
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch between your companies and select either <strong>All Branches (Consolidated Reporting Only)</strong> or an <strong>Individual Operational Branch</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {companies.map((comp) => {
              const isSelected = comp.companyId === selectedCompany?.companyId;
              const compBranches = branches.filter((b) => b.companyId === comp.companyId);
              return (
                <div
                  key={comp.companyId}
                  className={`p-4 rounded-xl border transition space-y-3 ${
                    isSelected
                      ? 'border-2 border-[#0984E3] bg-[#0984E3]/[0.03]'
                      : 'border-[#E2E8F0] dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-black text-sm text-[#1E272E] dark:text-white">
                        {comp.tradeName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {comp.legalName} · GSTIN: {comp.gstDetails.gstin || 'Unregistered'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchActiveCompany(comp)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        isSelected
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-[#0984E3] text-white hover:bg-blue-600'
                      }`}
                    >
                      {isSelected ? 'Active Company ✓' : 'Switch to Company'}
                    </button>
                  </div>

                  {/* Branch Selector for this Company */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Select Operational Branch Context:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          handleSwitchActiveCompany(comp);
                          setActiveBranchFilterId('all');
                          localStorage.setItem('vyaparrise_active_branch_id', 'all');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          isSelected && activeBranchFilterId === 'all'
                            ? 'bg-[#1E272E] text-white border-[#1E272E]'
                            : 'bg-[#F5F6FA] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        All Branches (Consolidated Reports Only)
                      </button>
                      {compBranches.map((br) => (
                        <button
                          key={br.branchId}
                          type="button"
                          onClick={() => {
                            handleSwitchActiveCompany(comp);
                            setActiveBranchFilterId(br.branchId);
                            localStorage.setItem('vyaparrise_active_branch_id', br.branchId);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            isSelected && activeBranchFilterId === br.branchId
                              ? 'bg-[#0984E3] text-white border-[#0984E3]'
                              : 'bg-[#F5F6FA] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {br.branchName} ({br.branchCode})
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: COMPANY OVERVIEW PAGE (Section 3)
      ===================================================================== */}
      {activeTab === 'overview' && selectedCompany && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0984E3] text-white font-black text-lg flex items-center justify-center">
                  {selectedCompany.tradeName.substring(0, 1)}
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#1E272E] dark:text-white">
                    {selectedCompany.tradeName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedCompany.legalName} · {selectedCompany.businessType} · GSTIN:{' '}
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                      {selectedCompany.gstDetails.gstin || 'Unregistered'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedCompany.companyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-bold"
                >
                  {companies.map((c) => (
                    <option key={c.companyId} value={c.companyId}>
                      {c.tradeName} ({c.subscription.planName})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setActiveTab('subscription')}
                  className="px-3 py-1.5 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                >
                  Manage Subscription
                </button>
              </div>
            </div>

            {/* Company Usage & Quota Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Subscription &amp; Renewal
                </div>
                <div className="text-sm font-black text-[#0984E3] mt-0.5">
                  {selectedCompany.subscription.planName}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Renews {formatDate(selectedCompany.subscription.renewalDate)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Products Catalogue (Shared Across Branches)
                </div>
                <div className="text-sm font-black text-[#1E272E] dark:text-white mt-0.5">
                  {selectedCompany.usage.productsCount} / {selectedCompany.usage.productsLimit} Products
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Company-level shared catalog
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Monthly Sales Invoices Quota
                </div>
                <div className="text-sm font-black text-[#1E272E] dark:text-white mt-0.5">
                  {selectedCompany.usage.invoicesThisMonth} / {selectedCompany.usage.invoicesLimit} Invoices
                </div>
                <div className="text-[11px] text-[#16A34A] font-semibold mt-0.5">
                  Base: {selectedCompany.usage.baseInvoicesLimit} + Add-on: +{selectedCompany.usage.additionalInvoicesAllowance}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Branches &amp; Staff Usage
                </div>
                <div className="text-sm font-black text-[#1E272E] dark:text-white mt-0.5">
                  {selectedCompany.usage.activeBranchesCount} Branches · {selectedCompany.usage.staffCount}/{selectedCompany.usage.staffLimit + 1} Staff
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Free Branches Used: {selectedCompany.usage.freeBranchesUsed} · Paid: {selectedCompany.usage.paidBranchesCount}
                </div>
              </div>
            </div>

            {/* Financial Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">Today&apos;s Sales</div>
                <div className="text-base font-black text-[#16A34A] font-mono mt-0.5">
                  {formatCurrency(selectedCompany.financialSummary.todaySales)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">Monthly Sales</div>
                <div className="text-base font-black text-[#0984E3] font-mono mt-0.5">
                  {formatCurrency(selectedCompany.financialSummary.monthlySales)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">Monthly Purchases</div>
                <div className="text-base font-black text-[#1E272E] dark:text-white font-mono mt-0.5">
                  {formatCurrency(selectedCompany.financialSummary.monthlyPurchases)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700">
                <div className="text-[10px] font-bold uppercase text-slate-500">Cash + Bank Balance</div>
                <div className="text-base font-black text-[#1E272E] dark:text-white font-mono mt-0.5">
                  {formatCurrency(
                    selectedCompany.financialSummary.cashBalance +
                      selectedCompany.financialSummary.bankBalance
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: COMPANY PROFILE & SETTINGS
      ===================================================================== */}
      {activeTab === 'profile' && selectedCompany && (
        <form
          onSubmit={handleSaveCompanyProfile}
          className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-black text-[#1E272E] dark:text-white">
            Edit Company Profile &amp; GST Settings ({selectedCompany.tradeName})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Trade Name
              </label>
              <input
                type="text"
                value={editTradeName}
                onChange={(e) => setEditTradeName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Legal Business Name
              </label>
              <input
                type="text"
                value={editLegalName}
                onChange={(e) => setEditLegalName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                GSTIN
              </label>
              <input
                type="text"
                value={editGstin}
                onChange={(e) => setEditGstin(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Invoice Prefix
              </label>
              <input
                type="text"
                value={editInvPrefix}
                onChange={(e) => setEditInvPrefix(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Contact Mobile
              </label>
              <input
                type="text"
                value={editMobile}
                onChange={(e) => setEditMobile(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Registered Address
              </label>
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
            >
              Save Company Profile
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          TAB 6: COMPANY SUBSCRIPTION & +100 INVOICES FOR ₹50 ADD-ON (Section 4 & 12)
      ===================================================================== */}
      {activeTab === 'subscription' && selectedCompany && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#1E272E] dark:text-white">
                  Company Subscription &amp; Quota Management — {selectedCompany.tradeName}
                </h2>
                <p className="text-xs text-slate-500">
                  Each company requires its own independent subscription. All branches of {selectedCompany.tradeName} inherit this plan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateSubscriptionStatus('simulate_expiry')}
                  className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold cursor-pointer"
                >
                  Simulate Subscription Expiry (Test Grace Mode)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateSubscriptionStatus(
                      'upgrade_or_renew',
                      selectedCompany.subscription.planId,
                      selectedCompany.subscription.billingCycle
                    )
                  }
                  className="px-3.5 py-1.5 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                >
                  Renew / Activate Now
                </button>
              </div>
            </div>

            {/* 3 Confirmed Company Plans Differentiation */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
              {[
                {
                  id: 'starter' as CompanyPlanId,
                  name: 'STARTER',
                  price: 120,
                  staff: '1 Owner (0 Staff)',
                  products: '600 Products',
                  invoices: '200 Sales Invoices/mo',
                  purchases: '200 Purchase Entries/mo',
                  freeCompanies: '0 Free Extra Companies',
                  freeBranches: '0 Free Extra Branches',
                  aiAndWa: 'No Included AI or Auto WhatsApp',
                },
                {
                  id: 'pro' as CompanyPlanId,
                  name: 'PROFESSIONAL',
                  price: 299,
                  staff: '1 Owner + 2 Staff',
                  products: '1,500 Products',
                  invoices: '300 Sales Invoices/mo',
                  purchases: '300 Purchase Entries/mo',
                  freeCompanies: '2 Free Extra Companies',
                  freeBranches: '3 Free Extra Branches',
                  aiAndWa: '100 AI req/mo • 10 Auto WhatsApp/day',
                },
                {
                  id: 'business' as CompanyPlanId,
                  name: 'BUSINESS',
                  price: 499,
                  staff: '1 Owner + 9 Staff',
                  products: '4,000 Products',
                  invoices: '2,500 Sales Invoices/mo',
                  purchases: '2,500 Purchase Entries/mo',
                  freeCompanies: '4 Free Extra Companies',
                  freeBranches: '5 Free Extra Branches',
                  aiAndWa: 'Fair-use Unlimited AI & WhatsApp',
                },
              ].map((pl) => {
                const isCurrent = selectedCompany.subscription.planId === pl.id;
                return (
                  <div
                    key={pl.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between space-y-4 ${
                      isCurrent
                        ? 'border-2 border-[#0984E3] bg-[#0984E3]/[0.03]'
                        : 'border-[#E2E8F0] dark:border-slate-700'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-black text-[#1E272E] dark:text-white">
                          {pl.name}
                        </span>
                        <span className="text-base font-black text-[#0984E3] font-mono">
                          ₹{pl.price}/mo + GST
                        </span>
                      </div>
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <li>• {pl.staff}</li>
                        <li>• {pl.products}</li>
                        <li>• {pl.invoices}</li>
                        <li>• {pl.purchases}</li>
                        <li>• Unlimited Customers &amp; Suppliers</li>
                        <li className="font-bold text-[#0984E3]">• {pl.freeCompanies}</li>
                        <li className="font-bold text-[#16A34A]">• {pl.freeBranches}</li>
                        <li>• {pl.aiAndWa}</li>
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUpdateSubscriptionStatus('upgrade_or_renew', pl.id, 'monthly')}
                      className={`w-full py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        isCurrent
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0984E3] hover:bg-blue-600 text-white'
                      }`}
                    >
                      {isCurrent ? 'Current Active Plan (Renew)' : `Switch to ${pl.name}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* +100 Invoices for ₹50 Add-on Card */}
            <div className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/70 border border-[#0984E3]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-black uppercase text-[#0984E3]">
                  Instant Monthly Invoice Top-Up Add-on
                </div>
                <h3 className="text-sm font-black text-[#1E272E] dark:text-white">
                  +100 Sales Invoices Add-on — ₹50 per 100 Invoices (+ 18% GST)
                </h3>
                <p className="text-xs text-slate-500">
                  Shared across all branches of {selectedCompany.tradeName}. Current Limit:{' '}
                  <strong>{selectedCompany.usage.invoicesLimit} invoices/month</strong> (Base:{' '}
                  {selectedCompany.usage.baseInvoicesLimit} + Add-on:{' '}
                  {selectedCompany.usage.additionalInvoicesAllowance}).
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={invoiceAddonPacks}
                  onChange={(e) => setInvoiceAddonPacks(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold font-mono"
                >
                  <option value={1}>1 Pack (+100 Invoices = ₹50 + GST)</option>
                  <option value={2}>2 Packs (+200 Invoices = ₹100 + GST)</option>
                  <option value={5}>5 Packs (+500 Invoices = ₹250 + GST)</option>
                  <option value={10}>10 Packs (+1,000 Invoices = ₹500 + GST)</option>
                </select>
                <button
                  type="button"
                  disabled={isBuyingInvoiceAddon}
                  onClick={handlePurchase100InvoicesAddon}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isBuyingInvoiceAddon
                    ? 'Activating...'
                    : `Buy +${invoiceAddonPacks * 100} Invoices (₹${invoiceAddonPacks * 50})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 7: COMPANY BRANCHES
      ===================================================================== */}
      {activeTab === 'branches' && selectedCompany && (
        <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-[#1E272E] dark:text-white">
                Branches of {selectedCompany.tradeName} ({companyBranches.length})
              </h2>
              <p className="text-xs text-slate-500">
                Every branch inherits {selectedCompany.tradeName}&apos;s {selectedCompany.subscription.planName} and shares its product catalogue &amp; invoice quota.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('branches')}
              className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-extrabold cursor-pointer"
            >
              + Add / Manage Branches →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {companyBranches.map((br) => (
              <div
                key={br.branchId}
                className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-700 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-sm text-[#1E272E] dark:text-white">
                    {br.branchName} ({br.branchCode})
                  </span>
                  <span className="text-[11px] font-bold text-[#0984E3]">
                    {br.entitlement.type === 'primary_included'
                      ? 'Primary Included'
                      : br.entitlement.type === 'free_additional'
                      ? 'Free Slot (₹0)'
                      : 'Paid Add-on (₹159/mo)'}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  {br.branchType} · {br.address.street}, {br.address.city} · Manager: {br.management.managerName}
                </div>
                <div className="text-[11px] font-semibold text-[#16A34A]">
                  Inherited Plan: {selectedCompany.subscription.planName} · Status: {br.branchStatus.toUpperCase()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 8: COMPANY STAFF & RBAC (Section 10)
      ===================================================================== */}
      {activeTab === 'staff' && selectedCompany && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-[#1E272E] dark:text-white">
                  Company Staff, Secondary Owner &amp; Granular Permissions ({selectedCompany.tradeName})
                </h2>
                <p className="text-xs text-slate-500">
                  Secondary Owner is a delegated company membership and cannot transfer primary ownership or delete the company.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-500">Test RBAC Actor:</span>
                <select
                  value={simulatedActorRole}
                  onChange={(e) => setSimulatedActorRole(e.target.value as any)}
                  className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800 font-bold"
                >
                  <option value="primary_owner">Primary Owner (Full Authority)</option>
                  <option value="secondary_owner">Secondary Owner (Delegated — Restricted)</option>
                </select>
              </div>
            </div>

            {/* Add Staff Member Form */}
            <form
              onSubmit={handleAddCompanyStaff}
              className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-3"
            >
              <div className="text-xs font-black text-[#1E272E] dark:text-white">
                Assign Staff or Secondary Owner to {selectedCompany.tradeName}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="Full Name *"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="text"
                  placeholder="Mobile Number"
                  value={staffPhone}
                  onChange={(e) => setStaffPhone(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as CompanyStaffRole)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="secondary_owner">Secondary Owner (Delegated)</option>
                  <option value="company_manager">Company Manager</option>
                  <option value="branch_manager">Branch Manager</option>
                  <option value="accountant">Accountant</option>
                  <option value="inventory_manager">Inventory Manager</option>
                  <option value="cashier">Cashier</option>
                  <option value="custom_staff">Custom Staff Role</option>
                </select>
                <select
                  value={staffBranchId}
                  onChange={(e) => setStaffBranchId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="all">All Branches (Company-Wide)</option>
                  {companyBranches.map((b) => (
                    <option key={b.branchId} value={b.branchId}>
                      {b.branchName}
                    </option>
                  ))}
                </select>
              </div>

              {/* 14 Granular Permissions */}
              <div className="flex flex-wrap gap-2 pt-1">
                {ALL_PERMISSIONS_LIST.map((perm) => {
                  const checked = staffPerms.includes(perm.id);
                  return (
                    <label
                      key={perm.id}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setStaffPerms([...staffPerms, perm.id]);
                          } else {
                            setStaffPerms(staffPerms.filter((p) => p !== perm.id));
                          }
                        }}
                      />
                      <span>{perm.label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                >
                  + Assign Role &amp; Permissions
                </button>
              </div>
            </form>

            {/* Staff List */}
            <div className="space-y-2">
              {companyStaff.map((st) => (
                <div
                  key={st.membershipId}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#1E272E] dark:text-white">
                      {st.name} ·{' '}
                      <span className="text-[#0984E3] uppercase">{st.role.replace('_', ' ')}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Branch Scope: {st.branchName} · Permissions: {st.permissions.length} granted
                    </div>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {st.isPrimaryOwner
                      ? 'Primary Account Owner (Protected)'
                      : st.isSecondaryOwner
                      ? 'Delegated Secondary Owner (Cannot Delete Company or Transfer Ownership)'
                      : 'Active Staff Member'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 9: COMPANY ACTIVITY LOGS
      ===================================================================== */}
      {activeTab === 'logs' && selectedCompany && (
        <div className="rounded-2xl bg-white dark:bg-[#1E272E] border border-[#E2E8F0] dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-3">
          <h2 className="text-base font-black text-[#1E272E] dark:text-white">
            Immutable Activity &amp; Audit Logs — {selectedCompany.tradeName}
          </h2>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 text-xs">
            {companyLogs.map((log) => (
              <div key={log.logId} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <span className="font-bold text-[#1E272E] dark:text-white">{log.action}</span>
                  <span className="text-slate-400"> · {log.actorName} ({log.actorRole})</span>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">{log.details}</p>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  {formatDate(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanyManagementView;

import React, { useState, useEffect, useMemo } from 'react';
import {
  GitBranch,
  Plus,
  CheckCircle2,
  ArrowRightLeft,
  Package,
  MapPin,
  FileText,
  RefreshCw,
  Edit3,
  Truck,
  Check,
  X,
  CreditCard,
  Activity,
  Store,
  Warehouse,
  Lock,
  KeyRound,
  ShieldCheck,
  Trash2,
  LayoutDashboard,
  ShoppingCart,
  Users,
  Receipt,
  BarChart3,
  Settings,
  Search,
  AlertTriangle,
  Eye,
  Copy,
  ArrowLeft,
  Sparkles,
  UserCheck,
  UserPlus,
  Building2,
  ChevronRight,
  ChevronLeft,
  MoreHorizontal,
  LayoutGrid,
  List,
  Download,
  Bell,
  HelpCircle,
  TrendingUp,
  Briefcase,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  CompanyRecord,
  BranchRecord,
  AccountEntitlementSummary,
  BranchStockItem,
  BranchStockMovementRecord,
  StockTransferRecord,
  CompanyBranchActivityLog,
  StockTransferStatus,
  CompanyStaffMembership,
} from '../types/companyBranch';
import { formatCurrency } from '../utils/formatters';
import { launchCashfreePayment } from '../services/cashfreeService';
import {
  BranchEntryConfirmationModal,
  AddStaffWizardModal,
  StockTransferDetailModal,
} from '../components/branch/BranchWizardsAndModals';
import { AddNewBranchWizardView } from '../components/branch/AddNewBranchWizardView';

type MainBranchPage =
  | 'overview'
  | 'all_branches'
  | 'add_branch'
  | 'branch_stock'
  | 'stock_transfers'
  | 'activity_logs'
  | 'branch_settings';

type BranchWorkspaceSection =
  | 'overview'
  | 'quick_billing'
  | 'sales'
  | 'purchases'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'expenses'
  | 'reports'
  | 'staff'
  | 'settings';

export const BranchManagementView: React.FC = () => {
  const {
    language,
    setActiveView,
    invoices = [],
    purchases = [],
    expenses = [],
    customers = [],
    suppliers = [],
    branches: contextBranches = [],
    activeBranch,
    selectBranch,
    canAccessBranch,
    createBranchInContext,
    updateBranchInContext,
    hasBranchTransactions,
    normalizeBranchCodeInput,
    generateBranchCodeSuggestions,
  } = useShop();

  const t = (en: string, hi: string, hinglish: string) => {
    if (language === 'hi') return hi;
    if (language === 'hinglish') return hinglish;
    return en;
  };

  // Part 1: 7 Dedicated Pages + Collapsible Sidebar
  const [activePage, setActivePage] = useState<MainBranchPage>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [workspaceSidebarCollapsed, setWorkspaceSidebarCollapsed] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [actionBusy, setActionBusy] = useState<boolean>(false);
  const [bannerMsg, setBannerMsg] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Server state
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('biz_01');
  const [branches, setBranches] = useState<BranchRecord[]>(contextBranches);
  const [entitlementSummary, setEntitlementSummary] = useState<AccountEntitlementSummary | null>(
    null
  );
  const [branchStock, setBranchStock] = useState<BranchStockItem[]>([]);
  const [stockMovements, setStockMovements] = useState<BranchStockMovementRecord[]>([]);
  const [stockTransfers, setStockTransfers] = useState<StockTransferRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<CompanyBranchActivityLog[]>([]);
  const [staffMemberships, setStaffMemberships] = useState<CompanyStaffMembership[]>([]);

  // Active POS Branch ID synced with ShopContext activeBranch
  const [activeBranchId, setActiveBranchId] = useState<string>(() => {
    return activeBranch?.branchId || localStorage.getItem('vyaparrise_active_branch_id') || 'br_01_main';
  });

  useEffect(() => {
    if (activeBranch?.branchId && activeBranch.branchId !== activeBranchId) {
      setActiveBranchId(activeBranch.branchId);
    }
  }, [activeBranch?.branchId, activeBranchId]);

  // Part 2: Access Role Selector (Primary Owner vs Branch Manager)
  const [accessRole, setAccessRole] = useState<'owner' | 'branch_manager'>('owner');

  // Part 4: All Branches Search, Filters & View Mode
  const [branchSearch, setBranchSearch] = useState<string>('');
  const [filterBranchType, setFilterBranchType] = useState<string>('all');
  const [filterBranchStatus, setFilterBranchStatus] = useState<string>('all');
  const [filterHierarchy, setFilterHierarchy] = useState<'all' | 'main' | 'additional'>('all');
  const [filterEntitlement, setFilterEntitlement] = useState<'all' | 'free' | 'paid'>('all');
  const [filterStateCity, setFilterStateCity] = useState<string>('all');
  const [branchViewMode, setBranchViewMode] = useState<'grid' | 'list'>('grid');
  const [openMoreMenuBranchId, setOpenMoreMenuBranchId] = useState<string | null>(null);

  // Part 5 & 6: Dedicated Branch Workspace + Animated Opening Transition
  const [openWorkspaceBranchId, setOpenWorkspaceBranchId] = useState<string | null>(null);
  const [workspaceSection, setWorkspaceSection] = useState<BranchWorkspaceSection>('overview');
  const [confirmOpenBranch, setConfirmOpenBranch] = useState<BranchRecord | null>(null);
  const [pinInputForOpen, setPinInputForOpen] = useState<string>('');
  const [pinVerifyError, setPinVerifyError] = useState<string | null>(null);
  const [isWorkspaceTransitioning, setIsWorkspaceTransitioning] = useState<boolean>(false);
  const [workspaceBranchSearch, setWorkspaceBranchSearch] = useState<string>('');
  const [showBranchSwitcherDropdown, setShowBranchSwitcherDropdown] = useState<boolean>(false);
  const [hasUnsavedWorkspaceChanges, setHasUnsavedWorkspaceChanges] = useState<boolean>(false);

  // Part 7: 5-Step Add Staff & Multi-Branch Assignment Wizard Modal
  const [staffWizardOpen, setStaffWizardOpen] = useState<boolean>(false);
  const [editingStaffMember, setEditingStaffMember] = useState<CompanyStaffMembership | null>(null);
  const [staffWizardDefaultBranchId, setStaffWizardDefaultBranchId] = useState<string | 'all'>('all');

  // Part 10: Stock Transfer Details Modal
  const [detailModalTransfer, setDetailModalTransfer] = useState<StockTransferRecord | null>(null);
  const [transferStatusFilter, setTransferStatusFilter] = useState<string>('all');

  // Activity Log Filters
  const [auditBranchFilter, setAuditBranchFilter] = useState<string>('all');
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('all');
  const [auditSearch, setAuditSearch] = useState<string>('');

  // Help Modal
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);

  // One-time Generated/Reset PIN Modal (Owner only)
  const [oneTimePinModal, setOneTimePinModal] = useState<{
    branchName: string;
    branchCode: string;
    pin: string;
    title: string;
  } | null>(null);

  // Manage Branch PIN Modal (Owner only)
  const [managePinBranch, setManagePinBranch] = useState<BranchRecord | null>(null);
  const [customResetPin, setCustomResetPin] = useState<string>('');
  const [confirmResetPinStep, setConfirmResetPinStep] = useState<boolean>(false);

  // Remove Additional Branch Confirmation Modal
  const [removeModalBranch, setRemoveModalBranch] = useState<BranchRecord | null>(null);
  const [removeReason, setRemoveReason] = useState<string>('');

  // Edit Branch Modal + Controlled Branch Code Migration Confirmation
  const [editingBranch, setEditingBranch] = useState<BranchRecord | null>(null);
  const [editingOriginalCode, setEditingOriginalCode] = useState<string>('');
  const [allowBranchCodeMigration, setAllowBranchCodeMigration] = useState<boolean>(false);

  // Part 9: Stock & Inventory Filters & Adjustment Modal
  const [selectedStockBranchId, setSelectedStockBranchId] = useState<string>('all');
  const [stockSearch, setStockSearch] = useState<string>('');
  const [stockCategoryFilter, setStockCategoryFilter] = useState<string>('all');
  const [stockStatusFilter, setStockStatusFilter] = useState<
    'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
  >('all');
  const [stockAdjustModal, setStockAdjustModal] = useState<{
    branchId: string;
    productId: string;
    productName: string;
    sku: string;
    barcode?: string;
    category?: string;
    unit: string;
    currentStock: number;
    adjustmentType: BranchStockMovementRecord['adjustmentType'];
    quantity: number;
    reason: string;
    referenceNumber: string;
    staffMember: string;
    purchasePrice: number;
    sellingPrice: number;
    minStockLevel: number;
    isNew?: boolean;
  } | null>(null);

  // Create Stock Transfer Form
  const [showCreateTransferForm, setShowCreateTransferForm] = useState<boolean>(false);
  const [transferForm, setTransferForm] = useState({
    sourceBranchId: 'br_01_main',
    destinationBranchId: 'br_01_lucknow',
    productId: 'prod_1',
    productName: 'Aashirvaad Whole Wheat Atta 10kg',
    sku: 'GRO-ATTA-10KG',
    unit: 'BAG',
    requestedQty: 15,
    unitCost: 390,
    vehicleDetails: 'UP-78-CV-9021',
    referenceNumber: 'DC-2026-104',
    notes: 'Regular weekly branch stock replenishment',
  });

  // Workspace Sales / Expense filter states
  const [wsSalesSearch, setWsSalesSearch] = useState<string>('');
  const [wsSalesStatus, setWsSalesStatus] = useState<string>('all');
  const [wsExpenseCategory, setWsExpenseCategory] = useState<string>('All');

  const mergedBranches = useMemo(() => {
    const map = new Map<string, BranchRecord>();
    contextBranches.forEach((b) => map.set(b.branchId, b));
    branches.forEach((b) => map.set(b.branchId, b));
    return Array.from(map.values());
  }, [contextBranches, branches]);

  const primaryCompany = useMemo(
    () => companies.find((c) => c.companyId === selectedCompanyId) || companies[0] || null,
    [companies, selectedCompanyId]
  );

  const companyBranches = useMemo(() => {
    if (!primaryCompany) return mergedBranches;
    return mergedBranches.filter((b) => b.companyId === primaryCompany.companyId);
  }, [mergedBranches, primaryCompany]);

  const activeBranches = useMemo(
    () => companyBranches.filter((b) => b.branchStatus !== 'inactive'),
    [companyBranches]
  );

  const activePosBranch = useMemo(
    () =>
      activeBranches.find((b) => b.branchId === activeBranchId) ||
      activeBranches.find((b) => b.isPrimary) ||
      activeBranches[0] ||
      null,
    [activeBranches, activeBranchId]
  );

  const workspaceBranch = useMemo(
    () => companyBranches.find((b) => b.branchId === openWorkspaceBranchId) || null,
    [companyBranches, openWorkspaceBranchId]
  );

  const fetchBootstrapData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/company-branch/bootstrap');
      const data = await res.json();
      if (data.success) {
        const loadedCompanies = data.companies || [];
        setCompanies(loadedCompanies);
        if (
          loadedCompanies.length > 0 &&
          !loadedCompanies.some((c: CompanyRecord) => c.companyId === selectedCompanyId)
        ) {
          setSelectedCompanyId(loadedCompanies[0].companyId);
        }
        setBranches(data.branches || []);
        setEntitlementSummary(data.entitlementSummary || null);
        setBranchStock(data.branchStock || []);
        setStockMovements(data.stockMovements || []);
        setStockTransfers(data.stockTransfers || []);
        setActivityLogs(data.activityLogs || []);
        setStaffMemberships(data.staffMemberships || []);
      }
    } catch (err: any) {
      console.error('Failed to load branch management data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBootstrapData();
  }, []);

  const handleSelectActivePosBranch = (branch: BranchRecord) => {
    if (!canAccessBranch(branch.branchId)) {
      setBannerMsg({
        type: 'error',
        text: `Access Denied: Current staff member is not assigned to ${branch.branchCode} – ${branch.branchName}.`,
      });
      return;
    }
    const res = selectBranch(branch.branchId, { force: true });
    if (!res.ok) {
      setBannerMsg({ type: 'error', text: res.message || res.error || 'Could not select branch' });
      return;
    }
    setActiveBranchId(branch.branchId);
    setOpenMoreMenuBranchId(null);
    setBannerMsg({
      type: 'success',
      text: `Active branch workspace set to "${branch.branchCode} – ${branch.branchName}".`,
    });
  };

  // Primary Action: Select Branch & Open Main VYAPARRISE Interface for that Branch
  const handleSelectBranchAndOpenMainApp = (branch: BranchRecord) => {
    if (!canAccessBranch(branch.branchId)) {
      setBannerMsg({
        type: 'error',
        text: `Access Denied: Current staff member is not assigned to ${branch.branchCode} – ${branch.branchName}.`,
      });
      return;
    }
    const res = selectBranch(branch.branchId, { openWorkspace: true, force: true });
    if (!res.ok) {
      setBannerMsg({ type: 'error', text: res.message || res.error || 'Could not open branch' });
      return;
    }
    setActiveBranchId(branch.branchId);
    setOpenMoreMenuBranchId(null);
  };

  // Part 5: Trigger Branch Entry Confirmation Dialog
  const handleInitiateOpenBranchDashboard = (branch: BranchRecord) => {
    if (openWorkspaceBranchId && hasUnsavedWorkspaceChanges) {
      const proceed = window.confirm(
        'You have unsaved changes in the current branch workspace. Switch branch anyway?'
      );
      if (!proceed) return;
      setHasUnsavedWorkspaceChanges(false);
    }
    setOpenMoreMenuBranchId(null);
    setShowBranchSwitcherDropdown(false);
    setConfirmOpenBranch(branch);
    setPinInputForOpen('');
    setPinVerifyError(null);
  };

  // Part 5: Verify Access + Smooth 500ms Transition into Dedicated Branch Workspace
  const handleConfirmAndOpenDashboard = async () => {
    if (!confirmOpenBranch) return;
    setActionBusy(true);
    setPinVerifyError(null);

    try {
      const res = await fetch(
        `/api/company-branch/branches/${confirmOpenBranch.branchId}/pin/verify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessRole,
            pin: accessRole === 'branch_manager' ? pinInputForOpen.trim() : undefined,
            actorName:
              accessRole === 'owner'
                ? primaryCompany?.inventoryAccess.ownerName || 'Primary Owner'
                : confirmOpenBranch.management.managerName || 'Branch Manager',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.verified) {
        setPinVerifyError(
          data.message || data.error || 'Invalid 6-digit Branch PIN. Access denied.'
        );
        if (data.branches) setBranches(data.branches);
        if (data.activityLogs) setActivityLogs(data.activityLogs);
        setActionBusy(false);
        return;
      }

      if (data.branches) setBranches(data.branches);
      if (data.activityLogs) setActivityLogs(data.activityLogs);

      const targetBranch = confirmOpenBranch;
      setIsWorkspaceTransitioning(true);
      setTimeout(() => {
        setIsWorkspaceTransitioning(false);
        setConfirmOpenBranch(null);
        setActiveBranchId(targetBranch.branchId);
        localStorage.setItem('vyaparrise_active_branch_id', targetBranch.branchId);
        setOpenWorkspaceBranchId(targetBranch.branchId);
        setWorkspaceSection('overview');
        setActionBusy(false);
      }, 480);
    } catch (err: any) {
      setPinVerifyError(err.message || 'Verification failed');
      setActionBusy(false);
    }
  };

  // Part 7: Save Staff & Multi-Branch Assignment
  const handleSaveStaffAssignment = async (payload: {
    membershipId?: string;
    companyId: string;
    branchId: string | 'all';
    branchAssignmentMode: 'single' | 'multiple' | 'all';
    assignedBranchIds: string[];
    employeeId: string;
    photoUrl?: string;
    name: string;
    email: string;
    phone: string;
    role: CompanyStaffMembership['role'];
    customRoleName?: string;
    permissions: CompanyStaffMembership['permissions'];
    modulePermissions: string[];
    status: 'active' | 'suspended' | 'invited';
  }) => {
    const res = await fetch('/api/company-branch/staff/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        actorRole: 'primary_owner',
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to save staff assignment');
    }
    if (data.branches) setBranches(data.branches);
    if (data.staffMemberships) setStaffMemberships(data.staffMemberships);
    if (data.activityLogs) setActivityLogs(data.activityLogs);
    setBannerMsg({
      type: 'success',
      text: `Saved staff assignment for "${payload.name}" (${payload.employeeId}).`,
    });
  };

  // Part 8: Submit 6-Step Full-Page Add New Branch Wizard
  const handleCreateBranchFromWizard = async (wizardData: {
    branchName: string;
    branchCode: string;
    branchType: BranchRecord['branchType'];
    description: string;
    street: string;
    city: string;
    state: string;
    stateCode: string;
    pinCode: string;
    contactMobile: string;
    email: string;
    gstRegistrationStatus: 'same_as_company' | 'separate_state_gstin' | 'unregistered';
    gstin: string;
    managerName: string;
    managerPhone: string;
    openingCash: number;
    openingBankBalance: number;
    invoicePrefix: string;
    startingInvoiceNumber: number;
    preventNegativeStock: boolean;
    lowStockAlertThreshold: number;
    paymentMethod: 'upi' | 'card' | 'netbanking';
  }) => {
    const companyId = primaryCompany?.companyId || 'biz_01';
    setActionBusy(true);
    try {
      const hasFreeBranchSlot = (entitlementSummary?.remainingFreeAdditionalBranchSlots ?? 0) > 0;
      if (!hasFreeBranchSlot) {
        const cfResult = await launchCashfreePayment({
          amount: 187.62,
          customerId: companyId,
          customerName: wizardData.branchName,
          customerPhone: wizardData.contactMobile || primaryCompany?.contact?.mobile || '9876543210',
          customerEmail: wizardData.email || primaryCompany?.contact?.email || 'owner@vyaparise.in',
          orderNote: `Additional Branch Add-on (${wizardData.branchName}) - ₹159 + 18% GST`,
        });

        if (!cfResult.paid) {
          setBannerMsg({
            type: 'error',
            text:
              cfResult.error ||
              'Branch Add-on payment (₹187.62) was not completed on Cashfree Payment Gateway.',
          });
          setActionBusy(false);
          return;
        }
      }

      const res = await fetch('/api/company-branch/branches/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: `idem_br_${Date.now()}`,
          companyId,
          paymentSimulationStatus: 'verified',
          paymentMethod: wizardData.paymentMethod,
          branchDetails: {
            branchName: wizardData.branchName,
            branchCode: wizardData.branchCode,
            branchType: wizardData.branchType,
            description: wizardData.description,
          },
          address: {
            street: wizardData.street,
            city: wizardData.city,
            state: wizardData.state,
            stateCode: wizardData.stateCode,
            pinCode: wizardData.pinCode,
            country: 'India',
            contactMobile: wizardData.contactMobile,
            email: wizardData.email,
          },
          gstDetails: {
            registrationStatus: wizardData.gstRegistrationStatus,
            gstin: wizardData.gstin,
            state: wizardData.state,
            stateCode: wizardData.stateCode,
            taxJurisdiction: `${wizardData.state} State GST`,
          },
          management: {
            managerName: wizardData.managerName || 'Branch Manager',
            managerPhone: wizardData.managerPhone,
            assignedStaffIds: ['staff_1'],
            openingCash: wizardData.openingCash,
            openingBankBalance: wizardData.openingBankBalance,
          },
          invoiceSettings: {
            invoicePrefix: wizardData.invoicePrefix,
            startingInvoiceNumber: wizardData.startingInvoiceNumber,
            invoiceTemplate: 'template_1',
          },
          inventorySettings: {
            openingStockValue: 0,
            assignedProductCount: primaryCompany?.usage.productsCount || 250,
            preventNegativeStock: wizardData.preventNegativeStock,
            lowStockAlertThreshold: wizardData.lowStockAlertThreshold,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create branch');
      }

      // Also sync new branch into ShopContext so Header, Purchases, Inventory & Staff immediately see it
      await createBranchInContext({
        branchName: wizardData.branchName,
        branchCode: wizardData.branchCode,
        branchType: wizardData.branchType,
        fullAddress: wizardData.street,
        city: wizardData.city,
        state: wizardData.state,
        stateCode: wizardData.stateCode,
        pincode: wizardData.pinCode,
        phone: wizardData.contactMobile,
        email: wizardData.email,
        branchManagerName: wizardData.managerName || 'Branch Manager',
        branchManagerPhone: wizardData.managerPhone,
        invoicePrefix: wizardData.invoicePrefix,
        startingInvoiceNumber: wizardData.startingInvoiceNumber,
        lowStockAlertThreshold: wizardData.lowStockAlertThreshold,
        preventNegativeStock: wizardData.preventNegativeStock,
      });

      setBannerMsg({
        type: 'success',
        text: data.message,
      });

      await fetchBootstrapData();
      setActivePage('all_branches');

      if (data.generatedPinOnce && data.branch) {
        setOneTimePinModal({
          branchName: data.branch.branchName,
          branchCode: data.branch.branchCode,
          pin: data.generatedPinOnce,
          title: 'New Branch Activated — Unique 6-Digit Branch PIN',
        });
      }
    } finally {
      setActionBusy(false);
    }
  };

  // Owner Reset / Regenerate 6-Digit Branch PIN
  const handleResetBranchPin = async () => {
    if (!managePinBranch) return;
    if (accessRole !== 'owner') {
      setBannerMsg({
        type: 'error',
        text: 'Only the Primary Owner can reset or regenerate a Branch PIN.',
      });
      return;
    }

    setActionBusy(true);
    try {
      const res = await fetch(
        `/api/company-branch/branches/${managePinBranch.branchId}/pin/reset`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorRole: 'owner',
            actorName: primaryCompany?.inventoryAccess.ownerName || 'Primary Owner',
            customNewPin: customResetPin.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBannerMsg({
          type: 'error',
          text: data.error || 'Failed to reset Branch PIN',
        });
        return;
      }

      if (data.branches) setBranches(data.branches);
      if (data.activityLogs) setActivityLogs(data.activityLogs);

      const branchRef = managePinBranch;
      setManagePinBranch(null);
      setConfirmResetPinStep(false);
      setCustomResetPin('');

      setOneTimePinModal({
        branchName: branchRef.branchName,
        branchCode: branchRef.branchCode,
        pin: data.newPinOnce,
        title: 'Branch PIN Regenerated Successfully',
      });
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message || 'PIN reset error' });
    } finally {
      setActionBusy(false);
    }
  };

  // Remove Additional Branch (Main Branch is strictly protected)
  const handleConfirmRemoveBranch = async () => {
    if (!removeModalBranch) return;
    if (removeModalBranch.isPrimary) {
      setBannerMsg({
        type: 'error',
        text: 'Main Branch can never be removed.',
      });
      return;
    }
    setActionBusy(true);
    try {
      const res = await fetch(
        `/api/company-branch/branches/${removeModalBranch.branchId}/remove`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorName: primaryCompany?.inventoryAccess.ownerName || 'Primary Owner',
            reason: removeReason.trim() || 'Removed by Owner from Branch Management',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBannerMsg({
          type: 'error',
          text: data.error || 'Failed to remove branch',
        });
        return;
      }

      setBannerMsg({
        type: 'success',
        text: data.message,
      });
      setRemoveModalBranch(null);
      setRemoveReason('');
      if (activeBranchId === removeModalBranch.branchId) {
        const mainBr = branches.find((b) => b.isPrimary);
        if (mainBr) setActiveBranchId(mainBr.branchId);
      }
      await fetchBootstrapData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message || 'Error removing branch' });
    } finally {
      setActionBusy(false);
    }
  };

  // Save Edited Branch
  const handleSaveBranchEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch) return;
    setActionBusy(true);
    try {
      const normalizedCode = normalizeBranchCodeInput(editingBranch.branchCode);
      if (!editingBranch.branchName.trim() || !normalizedCode) {
        setBannerMsg({
          type: 'error',
          text: 'Both Branch Name and Unique Branch Code are mandatory.',
        });
        setActionBusy(false);
        return;
      }

      // Update in ShopContext first (handles duplicate check & controlled code migration)
      const ctxRes = await updateBranchInContext(
        editingBranch.branchId,
        {
          branchName: editingBranch.branchName.trim(),
          branchCode: normalizedCode,
          branchType: editingBranch.branchType,
          branchStatus: editingBranch.branchStatus,
          address: editingBranch.address,
          management: editingBranch.management,
          invoiceSettings: editingBranch.invoiceSettings,
        },
        { allowCodeMigration: allowBranchCodeMigration }
      );

      if (!ctxRes.ok) {
        setBannerMsg({ type: 'error', text: ctxRes.message || ctxRes.error || 'Could not update branch' });
        setActionBusy(false);
        return;
      }

      const res = await fetch(`/api/company-branch/branches/${editingBranch.branchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...editingBranch,
          branchCode: normalizedCode,
          actorName: primaryCompany?.inventoryAccess.ownerName || 'Primary Owner',
          actorRole: accessRole === 'owner' ? 'primary_owner' : 'branch_manager',
          allowCodeMigration: allowBranchCodeMigration,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.error || 'Failed to update branch' });
        return;
      }
      setBannerMsg({
        type: 'success',
        text: `Updated branch "${editingBranch.branchName}" (${normalizedCode}) successfully.`,
      });
      setEditingBranch(null);
      setAllowBranchCodeMigration(false);
      setHasUnsavedWorkspaceChanges(false);
      await fetchBootstrapData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  // Save Branch Stock Adjustment with Permanent Movement Audit
  const handleSaveStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockAdjustModal) return;
    setActionBusy(true);

    const companyId = primaryCompany?.companyId || 'biz_01';
    const {
      branchId,
      productId,
      productName,
      sku,
      barcode,
      category,
      unit,
      currentStock,
      adjustmentType,
      quantity,
      reason,
      referenceNumber,
      staffMember,
      purchasePrice,
      sellingPrice,
      minStockLevel,
    } = stockAdjustModal;

    const qtyNum = Math.max(0, Number(quantity) || 0);
    let computedNewStock = currentStock;
    let delta = 0;

    if (adjustmentType === 'Opening Stock' || adjustmentType === 'Manual Correction') {
      computedNewStock = qtyNum;
      delta = computedNewStock - currentStock;
    } else if (adjustmentType === 'Stock In') {
      computedNewStock = currentStock + qtyNum;
      delta = qtyNum;
    } else if (adjustmentType === 'Stock Out' || adjustmentType === 'Damaged Stock') {
      computedNewStock = currentStock - qtyNum;
      delta = -qtyNum;
    }

    try {
      const res = await fetch('/api/company-branch/branch-stock/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId,
          branchId,
          productId,
          productName,
          sku,
          barcode,
          category,
          unit,
          newStock: computedNewStock,
          adjustmentType,
          quantityChanged: delta,
          reason: reason.trim() || `${adjustmentType} adjustment`,
          referenceNumber: referenceNumber.trim() || undefined,
          sellingPrice,
          purchasePrice,
          minStockLevel,
          actorName: staffMember || 'Primary Owner',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.error || 'Failed to adjust stock' });
        return;
      }
      setBannerMsg({
        type: 'success',
        text: `Stock updated for "${productName}" (${currentStock} → ${computedNewStock} ${unit}). Permanent movement log saved.`,
      });
      setStockAdjustModal(null);
      await fetchBootstrapData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  // Create Inter-Branch Stock Transfer
  const handleCreateStockTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const companyId = primaryCompany?.companyId || 'biz_01';
    setActionBusy(true);
    try {
      const res = await fetch('/api/company-branch/stock-transfers/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId,
          sourceBranchId: transferForm.sourceBranchId,
          destinationBranchId: transferForm.destinationBranchId,
          items: [
            {
              productId: transferForm.productId,
              productName: transferForm.productName,
              sku: transferForm.sku,
              unit: transferForm.unit,
              requestedQty: Number(transferForm.requestedQty),
              unitCost: Number(transferForm.unitCost),
            },
          ],
          notes: `${transferForm.notes}${
            transferForm.vehicleDetails ? ` | Vehicle: ${transferForm.vehicleDetails}` : ''
          }${transferForm.referenceNumber ? ` | Ref: ${transferForm.referenceNumber}` : ''}`,
          actorName: primaryCompany?.inventoryAccess.ownerName || 'Primary Owner',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.error || 'Failed to create stock transfer' });
        return;
      }
      setBannerMsg({
        type: 'success',
        text: `Created Stock Transfer ${data.transfer.transferNumber} (${data.transfer.totalItemsCount} units).`,
      });
      setShowCreateTransferForm(false);
      await fetchBootstrapData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message || 'Transfer error' });
    } finally {
      setActionBusy(false);
    }
  };

  // Transition Stock Transfer Status (Part 10)
  const handleTransitionTransferModal = async (payload: {
    transferId: string;
    targetStatus: StockTransferStatus;
    note?: string;
    vehicleDetails?: string;
    referenceNumber?: string;
    reconciliationNote?: string;
    itemReceipts?: {
      productId: string;
      receivedQty: number;
      damagedQty?: number;
      missingQty?: number;
    }[];
  }) => {
    setActionBusy(true);
    try {
      const res = await fetch(`/api/company-branch/stock-transfers/${payload.transferId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetStatus: payload.targetStatus,
          actorName: primaryCompany?.inventoryAccess.ownerName || 'Primary Owner',
          note: payload.note || payload.reconciliationNote,
          vehicleDetails: payload.vehicleDetails,
          referenceNumber: payload.referenceNumber,
          reconciliationNote: payload.reconciliationNote,
          itemReceipts: payload.itemReceipts,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.error || 'Failed to update transfer status' });
        return;
      }
      setBannerMsg({
        type: 'success',
        text: `Transfer ${data.transfer.transferNumber} updated to ${data.transfer.status.replace('_', ' ').toUpperCase()}.`,
      });
      await fetchBootstrapData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  // Export All Branches CSV
  const handleExportBranchesCsv = () => {
    const headers = [
      'Branch Name',
      'Branch Code',
      'Type',
      'Hierarchy',
      'Status',
      'City',
      'State',
      'GSTIN',
      'Manager',
      'Phone',
      'Monthly Sales',
      'Stock Value',
    ];
    const rows = filteredBranchesList.map((b) => [
      `"${b.branchName}"`,
      b.branchCode,
      b.branchType,
      b.isPrimary ? 'Main Branch' : 'Additional Branch',
      b.branchStatus,
      `"${b.address.city}"`,
      `"${b.address.state}"`,
      b.gstDetails.gstin || 'Unregistered',
      `"${b.management.managerName}"`,
      b.management.managerPhone || b.address.contactMobile,
      b.metrics.monthlySales || 0,
      b.metrics.totalStockValue || 0,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vyaparrise_branches_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Part 4: Filtered Branches List
  const filteredBranchesList = useMemo(() => {
    return companyBranches
      .filter((b) => {
        if (filterBranchStatus === 'all') return b.branchStatus !== 'inactive';
        return b.branchStatus === filterBranchStatus;
      })
      .filter((b) => (filterBranchType === 'all' ? true : b.branchType === filterBranchType))
      .filter((b) => {
        if (filterHierarchy === 'main') return b.isPrimary;
        if (filterHierarchy === 'additional') return !b.isPrimary;
        return true;
      })
      .filter((b) => {
        if (filterEntitlement === 'free')
          return b.entitlement.type === 'primary_included' || b.entitlement.type === 'free_additional';
        if (filterEntitlement === 'paid') return b.entitlement.type === 'paid_additional';
        return true;
      })
      .filter((b) => {
        if (filterStateCity === 'all') return true;
        return (
          b.address.state.toLowerCase() === filterStateCity.toLowerCase() ||
          b.address.city.toLowerCase() === filterStateCity.toLowerCase()
        );
      })
      .filter((b) => {
        if (!branchSearch.trim()) return true;
        const q = branchSearch.toLowerCase();
        return (
          b.branchName.toLowerCase().includes(q) ||
          b.branchCode.toLowerCase().includes(q) ||
          b.address.city.toLowerCase().includes(q) ||
          b.management.managerName.toLowerCase().includes(q)
        );
      });
  }, [
    companyBranches,
    filterBranchStatus,
    filterBranchType,
    filterHierarchy,
    filterEntitlement,
    filterStateCity,
    branchSearch,
  ]);

  // Filtered Branch Stock Items
  const filteredStockItems = useMemo(() => {
    const companyId = primaryCompany?.companyId || 'biz_01';
    return branchStock
      .filter((s) => s.companyId === companyId)
      .filter((s) =>
        selectedStockBranchId === 'all' ? true : s.branchId === selectedStockBranchId
      )
      .filter((s) =>
        stockCategoryFilter === 'all' ? true : s.category === stockCategoryFilter
      )
      .filter((s) => {
        if (stockStatusFilter === 'out_of_stock') return s.stock <= 0;
        if (stockStatusFilter === 'low_stock')
          return s.stock > 0 && s.stock <= s.minStockLevel;
        if (stockStatusFilter === 'in_stock') return s.stock > s.minStockLevel;
        return true;
      })
      .filter((s) => {
        if (!stockSearch.trim()) return true;
        const q = stockSearch.toLowerCase();
        return (
          s.productName.toLowerCase().includes(q) ||
          s.sku.toLowerCase().includes(q) ||
          (s.barcode || '').toLowerCase().includes(q) ||
          s.hsnCode.toLowerCase().includes(q)
        );
      });
  }, [
    branchStock,
    primaryCompany,
    selectedStockBranchId,
    stockCategoryFilter,
    stockStatusFilter,
    stockSearch,
  ]);

  const stockCategories = useMemo(() => {
    const set = new Set<string>();
    branchStock.forEach((s) => {
      if (s.category) set.add(s.category);
    });
    return Array.from(set);
  }, [branchStock]);

  // Filtered Activity Logs
  const filteredActivityLogs = useMemo(() => {
    return activityLogs
      .filter((l) => (auditBranchFilter === 'all' ? true : l.branchId === auditBranchFilter))
      .filter((l) => (auditCategoryFilter === 'all' ? true : l.category === auditCategoryFilter))
      .filter((l) => {
        if (!auditSearch.trim()) return true;
        const q = auditSearch.toLowerCase();
        return (
          l.action.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q) ||
          l.actorName.toLowerCase().includes(q) ||
          (l.branchName || '').toLowerCase().includes(q)
        );
      });
  }, [activityLogs, auditBranchFilter, auditCategoryFilter, auditSearch]);

  // Shared Modals Rendered in Both Main & Workspace Views
  const renderSharedModals = () => (
    <>
      {/* Part 5: Modern Branch Entry Confirmation & Animated Transition */}
      <BranchEntryConfirmationModal
        branch={confirmOpenBranch}
        accessRole={accessRole}
        pinInput={pinInputForOpen}
        onPinChange={setPinInputForOpen}
        error={pinVerifyError}
        loading={actionBusy}
        isTransitioning={isWorkspaceTransitioning}
        onClose={() => {
          if (!isWorkspaceTransitioning) setConfirmOpenBranch(null);
        }}
        onConfirmEnter={handleConfirmAndOpenDashboard}
      />

      {/* Part 7: 5-Step Add Staff & Multi-Branch Assignment Wizard */}
      <AddStaffWizardModal
        isOpen={staffWizardOpen}
        companyId={primaryCompany?.companyId || 'biz_01'}
        companyName={primaryCompany?.tradeName || 'Golden Bazaar Superstore'}
        branches={activeBranches}
        defaultBranchId={staffWizardDefaultBranchId}
        existingMember={editingStaffMember}
        onClose={() => {
          setStaffWizardOpen(false);
          setEditingStaffMember(null);
        }}
        onSaveStaff={handleSaveStaffAssignment}
      />

      {/* Part 10: Stock Transfer Details & 7-Stage Reconciliation Modal */}
      <StockTransferDetailModal
        transfer={detailModalTransfer}
        branches={activeBranches}
        onClose={() => setDetailModalTransfer(null)}
        onTransitionStatus={handleTransitionTransferModal}
      />

      {/* One-Time Generated / Reset 6-Digit PIN Modal */}
      {oneTimePinModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                Shown Once Only — Copy Securely
              </span>
              <button
                type="button"
                onClick={() => setOneTimePinModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#1E272E]">{oneTimePinModal.title}</h3>
              <p className="text-xs text-[#636E72] mt-1">
                Branch: <strong>{oneTimePinModal.branchName}</strong> (
                <span className="font-mono text-[#0984E3]">{oneTimePinModal.branchCode}</span>)
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F5F6FA] border-2 border-[#0984E3] text-center space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#636E72]">
                Unique 6-Digit Branch Security PIN
              </div>
              <div className="text-3xl font-extrabold font-mono tracking-[0.35em] text-[#0984E3]">
                {oneTimePinModal.pin}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(oneTimePinModal.pin);
                  setBannerMsg({
                    type: 'success',
                    text: `Copied 6-digit PIN for ${oneTimePinModal.branchName} to clipboard.`,
                  });
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy PIN</span>
              </button>
            </div>
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl font-medium">
              For security, VYAPARRISE stores only the salted SHA-256 cryptographic hash of this PIN. Share it securely with your assigned Branch Manager.
            </p>
            <button
              type="button"
              onClick={() => setOneTimePinModal(null)}
              className="w-full py-2.5 rounded-xl bg-[#1E272E] text-white text-xs font-bold"
            >
              I Have Saved This Branch PIN
            </button>
          </div>
        </div>
      )}

      {/* Manage / Reset Branch PIN Modal */}
      {managePinBranch && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1E272E] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-600" />
                <span>Manage Branch PIN — {managePinBranch.branchName}</span>
              </h3>
              <button
                type="button"
                onClick={() => setManagePinBranch(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F6FA] border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#636E72]">Branch Code:</span>
                <strong className="font-mono text-[#0984E3]">{managePinBranch.branchCode}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#636E72]">PIN Status:</span>
                <strong className="uppercase text-emerald-600">
                  {managePinBranch.pinSecurity?.pinStatus || 'Active'} (6-Digit Hash)
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#636E72]">Current PIN Value:</span>
                <strong className="font-mono">•••••• (Encrypted SHA-256)</strong>
              </div>
            </div>

            {accessRole !== 'owner' ? (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                Only the Primary Business Owner can reset or regenerate a Branch PIN.
              </div>
            ) : !confirmResetPinStep ? (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-[#1E272E] mb-1">
                    Optional Custom 6-Digit PIN (Leave blank to auto-generate)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={customResetPin}
                    onChange={(e) =>
                      setCustomResetPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="Auto-generate random 6-digit PIN"
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono text-center tracking-widest font-bold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmResetPinStep(true)}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold"
                >
                  Reset / Regenerate Branch PIN
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                <div className="font-bold text-amber-900">
                  Confirm PIN Reset: Generating a new PIN will immediately invalidate the previous PIN for {managePinBranch.branchName}.
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetPinStep(false)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleResetBranchPin}
                    className="px-3.5 py-1.5 rounded-lg bg-[#D63031] text-white font-bold"
                  >
                    {actionBusy ? 'Generating...' : 'Confirm & Generate New PIN'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Remove Additional Branch Modal */}
      {removeModalBranch && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#D63031] flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                <span>Remove Additional Branch</span>
              </h3>
              <button
                type="button"
                onClick={() => setRemoveModalBranch(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#636E72]">
              You are removing additional branch{' '}
              <strong className="text-[#1E272E]">{removeModalBranch.branchName}</strong> (
              <span className="font-mono">{removeModalBranch.branchCode}</span>). All historical invoices, purchases, stock movements, and GST records remain safely preserved.
            </p>
            <div>
              <label className="block font-bold text-[#1E272E] mb-1">Reason for Removal</label>
              <input
                type="text"
                value={removeReason}
                onChange={(e) => setRemoveReason(e.target.value)}
                placeholder="e.g. Consolidating operations into Main Branch"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRemoveModalBranch(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-[#1E272E] font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmRemoveBranch}
                className="px-4 py-2 rounded-xl bg-[#D63031] text-white font-bold"
              >
                {actionBusy ? 'Removing...' : 'Confirm Remove Branch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Branch Modal */}
      {editingBranch && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1E272E]">
                Edit Branch — {editingBranch.branchName} ({editingBranch.branchCode})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingBranch(null);
                  setAllowBranchCodeMigration(false);
                }}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBranchEdit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">
                    Branch Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingBranch.branchName}
                    onChange={(e) =>
                      setEditingBranch({ ...editingBranch, branchName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">
                    Unique Branch Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={
                      hasBranchTransactions(editingBranch.branchId) && !allowBranchCodeMigration
                    }
                    value={editingBranch.branchCode}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        branchCode: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono font-bold uppercase disabled:opacity-60"
                  />
                </div>

                {hasBranchTransactions(editingBranch.branchId) && (
                  <div className="sm:col-span-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1.5">
                    <p className="font-bold">
                      Protected Branch Code ({editingOriginalCode || editingBranch.branchCode}):
                      This branch already has recorded purchases or stock transactions.
                    </p>
                    {accessRole === 'owner' ? (
                      <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowBranchCodeMigration}
                          onChange={(e) => setAllowBranchCodeMigration(e.target.checked)}
                          className="rounded border-amber-400"
                        />
                        <span>
                          Owner Controlled Migration: Unlock Branch Code and migrate existing transaction snapshots
                        </span>
                      </label>
                    ) : (
                      <p className="text-rose-700 font-semibold">
                        Only the Primary Owner can migrate a Branch Code after transactions exist.
                      </p>
                    )}
                  </div>
                )}

                {(!hasBranchTransactions(editingBranch.branchId) || allowBranchCodeMigration) && (
                  <div className="sm:col-span-2 p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                    <div className="text-[10.5px] font-extrabold text-[#1E272E] flex items-center justify-between">
                      <span>✨ Smart Branch Code Suggestions (One-Click Pick)</span>
                      <span className="text-[9.5px] font-semibold text-slate-500">
                        Guaranteed Unique in Company
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {generateBranchCodeSuggestions({
                        branchName: editingBranch.branchName,
                        city: editingBranch.address.city,
                        state: editingBranch.address.state,
                        branchType: editingBranch.branchType,
                        pinCode: editingBranch.address.pinCode,
                        companyId: editingBranch.companyId,
                        excludeBranchId: editingBranch.branchId,
                      }).map((sugg) => {
                        const isCurr =
                          normalizeBranchCodeInput(editingBranch.branchCode) ===
                          normalizeBranchCodeInput(sugg.code);
                        return (
                          <button
                            key={sugg.category}
                            type="button"
                            onClick={() =>
                              setEditingBranch({
                                ...editingBranch,
                                branchCode: sugg.code,
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border transition cursor-pointer ${
                              isCurr
                                ? 'bg-[#0984E3] text-white border-[#0984E3]'
                                : 'bg-white text-[#1E272E] border-slate-200 hover:bg-blue-50'
                            }`}
                          >
                            <span className="font-mono font-black">{sugg.code}</span>{' '}
                            <span className={isCurr ? 'text-blue-100' : 'text-slate-500'}>
                              ({sugg.label.replace(' (Recommended)', '')})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-bold mb-1">Branch Manager</label>
                  <input
                    type="text"
                    required
                    value={editingBranch.management.managerName}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        management: { ...editingBranch.management, managerName: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Branch Status</label>
                  <select
                    value={editingBranch.branchStatus}
                    disabled={editingBranch.isPrimary}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        branchStatus: e.target.value as BranchRecord['branchStatus'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold disabled:opacity-60"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={editingBranch.address.city}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        address: { ...editingBranch.address, city: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">PIN Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={editingBranch.address.pinCode}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        address: {
                          ...editingBranch.address,
                          pinCode: e.target.value.replace(/\D/g, '').slice(0, 6),
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editingBranch.address.contactMobile}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        address: { ...editingBranch.address, contactMobile: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Invoice Prefix</label>
                  <input
                    type="text"
                    value={editingBranch.invoiceSettings.invoicePrefix}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        invoiceSettings: {
                          ...editingBranch.invoiceSettings,
                          invoicePrefix: e.target.value.toUpperCase(),
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">Street Address</label>
                  <input
                    type="text"
                    value={editingBranch.address.street}
                    onChange={(e) =>
                      setEditingBranch({
                        ...editingBranch,
                        address: { ...editingBranch.address, street: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingBranch(null);
                    setAllowBranchCodeMigration(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white font-bold"
                >
                  {actionBusy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Part 9: Stock Adjustment Modal with 5 Adjustment Types + Reference Number */}
      {stockAdjustModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1E272E]">
                {stockAdjustModal.isNew ? 'Add Branch Stock Item' : 'Adjust Branch Stock'}
              </h3>
              <button
                type="button"
                onClick={() => setStockAdjustModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStockAdjustment} className="space-y-3">
              {stockAdjustModal.isNew && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="col-span-2">
                    <label className="block font-bold mb-1">Product Name *</label>
                    <input
                      type="text"
                      required
                      value={stockAdjustModal.productName}
                      onChange={(e) =>
                        setStockAdjustModal({ ...stockAdjustModal, productName: e.target.value })
                      }
                      placeholder="e.g. Fortune Sunlite Oil 5L"
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">SKU Code *</label>
                    <input
                      type="text"
                      required
                      value={stockAdjustModal.sku}
                      onChange={(e) =>
                        setStockAdjustModal({
                          ...stockAdjustModal,
                          sku: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Unit</label>
                    <input
                      type="text"
                      value={stockAdjustModal.unit}
                      onChange={(e) =>
                        setStockAdjustModal({
                          ...stockAdjustModal,
                          unit: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold mb-1">Adjustment Type</label>
                <select
                  value={stockAdjustModal.adjustmentType}
                  onChange={(e) =>
                    setStockAdjustModal({
                      ...stockAdjustModal,
                      adjustmentType: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold"
                >
                  <option value="Opening Stock">1. Opening Stock (Set Balance)</option>
                  <option value="Stock In">2. Stock In (+ Add Quantity)</option>
                  <option value="Stock Out">3. Stock Out (- Deduct Quantity)</option>
                  <option value="Damaged Stock">4. Damaged Stock (- Write-off)</option>
                  <option value="Manual Correction">5. Manual Correction (Set Exact Count)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">
                    Quantity ({stockAdjustModal.unit}) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stockAdjustModal.quantity}
                    onChange={(e) =>
                      setStockAdjustModal({
                        ...stockAdjustModal,
                        quantity: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Reference Number</label>
                  <input
                    type="text"
                    value={stockAdjustModal.referenceNumber}
                    onChange={(e) =>
                      setStockAdjustModal({
                        ...stockAdjustModal,
                        referenceNumber: e.target.value,
                      })
                    }
                    placeholder="e.g. ADJ-2026-09"
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">Low Stock Alert Level</label>
                  <input
                    type="number"
                    min={0}
                    value={stockAdjustModal.minStockLevel}
                    onChange={(e) =>
                      setStockAdjustModal({
                        ...stockAdjustModal,
                        minStockLevel: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Recorded By</label>
                  <input
                    type="text"
                    required
                    value={stockAdjustModal.staffMember}
                    onChange={(e) =>
                      setStockAdjustModal({ ...stockAdjustModal, staffMember: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Adjustment Reason *</label>
                <input
                  type="text"
                  required
                  value={stockAdjustModal.reason}
                  onChange={(e) =>
                    setStockAdjustModal({ ...stockAdjustModal, reason: e.target.value })
                  }
                  placeholder="e.g. Physical audit count / vendor delivery"
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStockAdjustModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] text-white font-bold"
                >
                  {actionBusy ? 'Saving...' : 'Save Stock Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Help Guide Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1E272E] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[#0984E3]" />
                <span>Multi-Store &amp; Branch Compliance Guide</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-slate-600 leading-relaxed">
              <p>
                <strong className="text-slate-900">1. Primary Owner vs. Branch Manager:</strong> The Primary Business Owner has direct authorized access to all branches without entering a 6-digit PIN. Branch Managers can only access assigned branches and must verify their salted 6-digit Branch PIN.
              </p>
              <p>
                <strong className="text-slate-900">2. Free Branch Slots &amp; Paid Add-ons:</strong> Pro Plan includes 3 free additional branches; Business Plan includes 5. Additional branches beyond your free pool cost ₹159/month + 18% GST (₹187.62/month) via Cashfree.
              </p>
              <p>
                <strong className="text-slate-900">3. Stock Transfers &amp; GST Rules:</strong> Source stock is deducted upon dispatch and added to destination stock only upon receipt confirmation. Inter-state transfers or distinct GSTIN transfers require a Tax Invoice + E-Way Bill; intra-state same-GSTIN transfers use a Delivery Challan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#0984E3] text-white font-bold"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );

  // ============================================================================
  // PART 6: DEDICATED BRANCH WORKSPACE (WITH ITS OWN 11-ITEM SIDEBAR)
  // ============================================================================
  if (workspaceBranch) {
    const brStockList = branchStock.filter((s) => s.branchId === workspaceBranch.branchId);
    const brLowStockCount = brStockList.filter(
      (s) => s.stock > 0 && s.stock <= s.minStockLevel
    ).length;
    const brOutOfStockCount = brStockList.filter((s) => s.stock <= 0).length;
    const brTotalProducts =
      brStockList.length || workspaceBranch.inventorySettings.assignedProductCount;
    const brTodaySales = workspaceBranch.metrics.todaySales || 28400;
    const brTodayPurchases = Math.round((workspaceBranch.metrics.monthlyPurchases || 320000) / 25);
    const brTotalExpenses = workspaceBranch.metrics.monthlyExpenses || 42000;
    const brTodayProfit = Math.max(0, Math.round(brTodaySales * 0.24));
    const brCashBalance = workspaceBranch.management.currentCashBalance || 65000;
    const brBankBalance = workspaceBranch.management.currentBankBalance || 420000;
    const brUpiBalance = Math.round(brBankBalance * 0.35);
    const brPendingCustomerPayments = workspaceBranch.metrics.pendingPayments || 38500;

    // Staff assigned to this branch (or company-wide 'all')
    const branchStaffList = staffMemberships.filter(
      (m) =>
        m.companyId === workspaceBranch.companyId &&
        (m.branchId === 'all' ||
          m.branchId === workspaceBranch.branchId ||
          (Array.isArray(m.assignedBranchIds) &&
            m.assignedBranchIds.includes(workspaceBranch.branchId)))
    );
    const brActiveStaff = Math.max(
      workspaceBranch.management.staffCount || 1,
      branchStaffList.length
    );

    // Scoped operational records for this branch
    const branchInvoices = invoices
      .filter((inv: any) => !inv.branchId || inv.branchId === workspaceBranch.branchId)
      .filter((inv: any) => {
        if (wsSalesStatus !== 'all' && (inv.status || 'Paid').toLowerCase() !== wsSalesStatus) {
          return false;
        }
        if (!wsSalesSearch.trim()) return true;
        const q = wsSalesSearch.toLowerCase();
        return (
          (inv.invoiceNumber || '').toLowerCase().includes(q) ||
          (inv.customerName || '').toLowerCase().includes(q)
        );
      });

    const branchPurchases = purchases.filter(
      (pur: any) => !pur.branchId || pur.branchId === workspaceBranch.branchId
    );
    const branchExpenses = expenses
      .filter((exp: any) => !exp.branchId || exp.branchId === workspaceBranch.branchId)
      .filter((exp: any) =>
        wsExpenseCategory === 'All'
          ? true
          : (exp.category || 'Other').toLowerCase() === wsExpenseCategory.toLowerCase()
      );

    const workspaceNavItems: {
      id: BranchWorkspaceSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }[] = [
      { id: 'overview', label: 'Branch Dashboard', icon: LayoutDashboard },
      { id: 'quick_billing', label: 'Quick Billing / POS', icon: ShoppingCart },
      { id: 'sales', label: 'Sales & Invoices', icon: FileText },
      { id: 'purchases', label: 'Purchases', icon: Truck },
      { id: 'inventory', label: 'Inventory & Stock', icon: Package },
      { id: 'customers', label: 'Customers & Khata', icon: Users },
      { id: 'suppliers', label: 'Suppliers', icon: Store },
      { id: 'expenses', label: 'Expenses', icon: Receipt },
      { id: 'reports', label: 'Reports & Profit/Loss', icon: BarChart3 },
      { id: 'staff', label: 'Staff & Permissions', icon: UserCheck },
      { id: 'settings', label: 'Branch Settings', icon: Settings },
    ];

    const switcherBranches = activeBranches.filter((b) => {
      if (!workspaceBranchSearch.trim()) return true;
      const q = workspaceBranchSearch.toLowerCase();
      return (
        b.branchName.toLowerCase().includes(q) ||
        b.branchCode.toLowerCase().includes(q) ||
        b.address.city.toLowerCase().includes(q)
      );
    });

    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#F5F6FA] text-[#1E272E] rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
        {renderSharedModals()}

        {/* Persistent Branch Workspace Header (Part 5 & 6) */}
        <header className="bg-[#1E272E] text-white px-5 py-3.5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0984E3] flex items-center justify-center shrink-0 shadow-sm">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-400 font-semibold">Current Workspace:</span>
                <span className="font-extrabold text-white truncate">
                  {workspaceBranch.branchName}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#0984E3]/30 text-cyan-300 font-mono font-bold">
                  {workspaceBranch.branchCode}
                </span>
                <span className="text-slate-300 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#00CEC9]" />
                  {workspaceBranch.address.city}, {workspaceBranch.address.state}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold uppercase text-[10px]">
                  {accessRole === 'owner' ? 'Primary Owner' : 'Branch Manager'}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                GSTIN:{' '}
                <strong className="font-mono text-slate-200">
                  {workspaceBranch.gstDetails.gstin || 'Unregistered'}
                </strong>{' '}
                • Invoice Series:{' '}
                <strong className="font-mono text-cyan-300">
                  {workspaceBranch.invoiceSettings.invoicePrefix}
                </strong>{' '}
                • Manager: <strong className="text-slate-200">{workspaceBranch.management.managerName}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Searchable Branch Switcher Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowBranchSwitcherDropdown((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-2 whitespace-nowrap transition"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#00CEC9]" />
                <span>Switch Branch</span>
              </button>

              {showBranchSwitcherDropdown && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white text-[#1E272E] shadow-2xl border border-slate-200 p-3 z-40 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={workspaceBranchSearch}
                      onChange={(e) => setWorkspaceBranchSearch(e.target.value)}
                      placeholder="Search branch name or code..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-[#0984E3] focus:outline-none"
                    />
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                    {switcherBranches.map((b) => {
                      const isCurrent = b.branchId === workspaceBranch.branchId;
                      return (
                        <button
                          key={b.branchId}
                          type="button"
                          onClick={() => handleInitiateOpenBranchDashboard(b)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition ${
                            isCurrent ? 'bg-blue-50 text-[#0984E3] font-bold' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold truncate">{b.branchName}</div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {b.branchCode} • {b.address.city}
                            </div>
                          </div>
                          {isCurrent && <Check className="w-3.5 h-3.5 shrink-0 text-[#0984E3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (hasUnsavedWorkspaceChanges) {
                  const ok = window.confirm('Discard unsaved changes and return to Branch Management?');
                  if (!ok) return;
                  setHasUnsavedWorkspaceChanges(false);
                }
                setOpenWorkspaceBranchId(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-white text-[#1E272E] hover:bg-slate-100 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Branch Management</span>
            </button>
          </div>
        </header>

        {/* Workspace Body with Dedicated Left Sidebar */}
        <div className="flex flex-1 min-h-0">
          {/* Desktop Collapsible Workspace Sidebar */}
          <aside
            className={`hidden md:flex flex-col bg-white border-r border-slate-200 transition-all duration-200 shrink-0 ${
              workspaceSidebarCollapsed ? 'w-16' : 'w-60'
            }`}
          >
            <div className="p-3 border-b border-slate-100 flex items-center justify-between">
              {!workspaceSidebarCollapsed && (
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-2">
                  Branch Modules
                </span>
              )}
              <button
                type="button"
                onClick={() => setWorkspaceSidebarCollapsed((v) => !v)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 ml-auto"
                title="Toggle Sidebar"
              >
                {workspaceSidebarCollapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
            </div>
            <nav className="p-2.5 space-y-1 flex-1 overflow-y-auto">
              {workspaceNavItems.map((item) => {
                const Icon = item.icon;
                const active = workspaceSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setWorkspaceSection(item.id)}
                    title={item.label}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                      active
                        ? 'bg-[#0984E3] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!workspaceSidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Mobile Workspace Navigation Strip */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {workspaceNavItems.map((item) => {
                const Icon = item.icon;
                const active = workspaceSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setWorkspaceSection(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-1.5 ${
                      active ? 'bg-[#0984E3] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Workspace Main Content Area */}
            <main className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
              {bannerMsg && (
                <div
                  className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-bold ${
                    bannerMsg.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : bannerMsg.type === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <span>{bannerMsg.text}</span>
                  <button type="button" onClick={() => setBannerMsg(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* 1. BRANCH DASHBOARD */}
              {workspaceSection === 'overview' && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        {workspaceBranch.branchName} — Real-Time Branch Dashboard
                      </h2>
                      <p className="text-xs text-slate-500">
                        Isolated financial, POS, inventory, and staff KPIs for {workspaceBranch.branchCode}.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWorkspaceSection('quick_billing')}
                        className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Quick POS Billing</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWorkspaceSection('inventory')}
                        className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 whitespace-nowrap"
                      >
                        Manage Branch Stock
                      </button>
                    </div>
                  </div>

                  {/* 12 KPI Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                    {[
                      {
                        title: "Today's Sales",
                        value: formatCurrency(brTodaySales),
                        sub: `Monthly: ${formatCurrency(workspaceBranch.metrics.monthlySales || 742000)}`,
                        color: 'text-[#0984E3]',
                      },
                      {
                        title: "Today's Purchases",
                        value: formatCurrency(brTodayPurchases),
                        sub: `Monthly: ${formatCurrency(workspaceBranch.metrics.monthlyPurchases || 420000)}`,
                        color: 'text-slate-900',
                      },
                      {
                        title: "Today's Profit",
                        value: formatCurrency(brTodayProfit),
                        sub: `Monthly Net: ${formatCurrency(workspaceBranch.metrics.profitLoss || 268000)}`,
                        color: 'text-emerald-600',
                      },
                      {
                        title: 'Total Expenses',
                        value: formatCurrency(brTotalExpenses),
                        sub: 'Rent, Electricity & Store Ops',
                        color: 'text-rose-600',
                      },
                      {
                        title: 'Cash Balance',
                        value: formatCurrency(brCashBalance),
                        sub: `Opening: ${formatCurrency(workspaceBranch.management.openingCash)}`,
                        color: 'text-slate-900',
                      },
                      {
                        title: 'UPI Balance',
                        value: formatCurrency(brUpiBalance),
                        sub: 'Branch QR Settlements',
                        color: 'text-[#0984E3]',
                      },
                      {
                        title: 'Bank Balance',
                        value: formatCurrency(brBankBalance),
                        sub: `Opening: ${formatCurrency(workspaceBranch.management.openingBankBalance)}`,
                        color: 'text-slate-900',
                      },
                      {
                        title: 'Customer Receivables',
                        value: formatCurrency(brPendingCustomerPayments),
                        sub: 'Branch Khata Due',
                        color: 'text-amber-600',
                      },
                      {
                        title: 'Total Products',
                        value: `${brTotalProducts} SKUs`,
                        sub: `Stock Value: ${formatCurrency(workspaceBranch.metrics.totalStockValue || 680000)}`,
                        color: 'text-slate-900',
                      },
                      {
                        title: 'Low-Stock Items',
                        value: String(brLowStockCount),
                        sub: `Threshold ≤ ${workspaceBranch.inventorySettings.lowStockAlertThreshold} units`,
                        color: 'text-amber-600',
                      },
                      {
                        title: 'Out-of-Stock Items',
                        value: String(brOutOfStockCount),
                        sub: workspaceBranch.inventorySettings.preventNegativeStock
                          ? 'Negative Stock Blocked'
                          : 'Negative Allowed',
                        color: 'text-rose-600',
                      },
                      {
                        title: 'Assigned Staff',
                        value: `${brActiveStaff} Active`,
                        sub: `Mgr: ${workspaceBranch.management.managerName}`,
                        color: 'text-emerald-600',
                      },
                    ].map((kpi, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs"
                      >
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {kpi.title}
                        </div>
                        <div className={`text-xl font-extrabold font-mono mt-1 ${kpi.color}`}>
                          {kpi.value}
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium mt-1 truncate">
                          {kpi.sub}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Recent Transactions + Low Stock Alerts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Recent Branch Invoices
                        </h3>
                        <button
                          type="button"
                          onClick={() => setWorkspaceSection('sales')}
                          className="text-xs font-bold text-[#0984E3]"
                        >
                          View All →
                        </button>
                      </div>
                      <div className="divide-y divide-slate-100 text-xs">
                        {branchInvoices.slice(0, 5).map((inv: any, idx: number) => (
                          <div key={inv.id || idx} className="py-2.5 flex items-center justify-between">
                            <div>
                              <span className="font-mono font-bold text-[#0984E3]">
                                {inv.invoiceNumber ||
                                  `${workspaceBranch.invoiceSettings.invoicePrefix}${1001 + idx}`}
                              </span>
                              <span className="text-slate-600 ml-2 font-medium">
                                {inv.customerName || 'Walk-in Customer'}
                              </span>
                            </div>
                            <span className="font-mono font-bold text-slate-900">
                              {formatCurrency(inv.grandTotal || inv.total || 1450)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Low-Stock Alerts &amp; Recent Activity
                        </h3>
                        <button
                          type="button"
                          onClick={() => setWorkspaceSection('inventory')}
                          className="text-xs font-bold text-[#0984E3]"
                        >
                          Replenish Stock →
                        </button>
                      </div>
                      <div className="space-y-2 text-xs">
                        {brStockList
                          .filter((s) => s.stock <= s.minStockLevel)
                          .slice(0, 4)
                          .map((s) => (
                            <div
                              key={s.id}
                              className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between"
                            >
                              <div>
                                <span className="font-bold text-amber-950">{s.productName}</span>
                                <span className="text-[11px] font-mono text-amber-700 ml-2">
                                  ({s.sku})
                                </span>
                              </div>
                              <span className="font-mono font-extrabold text-amber-900">
                                {s.stock} {s.unit} left
                              </span>
                            </div>
                          ))}
                        {brStockList.filter((s) => s.stock <= s.minStockLevel).length === 0 && (
                          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                            All branch SKUs are above the minimum stock threshold.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. QUICK BILLING / POS & 3. SALES & INVOICES */}
              {(workspaceSection === 'quick_billing' || workspaceSection === 'sales') && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        {workspaceSection === 'quick_billing'
                          ? `Quick POS Billing — ${workspaceBranch.branchName}`
                          : `Sales & Invoices — ${workspaceBranch.branchName}`}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Branch Series:{' '}
                        <strong className="font-mono text-[#0984E3]">
                          {workspaceBranch.invoiceSettings.invoicePrefix}
                        </strong>{' '}
                        • State: <strong>{workspaceBranch.address.state} ({workspaceBranch.address.stateCode})</strong> • Deducts stock strictly from {workspaceBranch.branchName}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectActivePosBranch(workspaceBranch);
                        setActiveView('invoices');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Launch Full POS Invoice Builder</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={wsSalesSearch}
                        onChange={(e) => setWsSalesSearch(e.target.value)}
                        placeholder="Search by invoice number or customer..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>
                    <select
                      value={wsSalesStatus}
                      onChange={(e) => setWsSalesStatus(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      <option value="all">All Payment Status</option>
                      <option value="paid">Paid</option>
                      <option value="pending">Pending / Credit</option>
                    </select>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Invoice No</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Customer</th>
                          <th className="py-2.5 px-3">Tax Type</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {branchInvoices.slice(0, 12).map((inv: any, idx: number) => (
                          <tr key={inv.id || idx} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">
                              {inv.invoiceNumber ||
                                `${workspaceBranch.invoiceSettings.invoicePrefix}${1001 + idx}`}
                            </td>
                            <td className="py-2.5 px-3">{inv.date || 'Today'}</td>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {inv.customerName || 'Walk-in Retail Customer'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                                {workspaceBranch.gstDetails.registrationStatus === 'unregistered'
                                  ? 'Commercial Invoice'
                                  : 'CGST + SGST'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-extrabold">
                              {formatCurrency(inv.grandTotal || inv.total || 1450)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                                {inv.status || 'Paid'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 4. PURCHASES */}
              {workspaceSection === 'purchases' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Purchases &amp; Supplier Bills — {workspaceBranch.branchName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Inward supplier bills automatically increase stock in {workspaceBranch.branchName}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectActivePosBranch(workspaceBranch);
                        setActiveView('purchases');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold"
                    >
                      + Record Branch Purchase Bill
                    </button>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Bill No</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Supplier</th>
                          <th className="py-2.5 px-3">Stock Impact</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {branchPurchases.slice(0, 8).map((pur: any, idx: number) => (
                          <tr key={pur.id || idx} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-bold">
                              {pur.billNumber || `PUR-${workspaceBranch.branchCode}-${101 + idx}`}
                            </td>
                            <td className="py-2.5 px-3">{pur.date || '2026-11-10'}</td>
                            <td className="py-2.5 px-3 font-bold">
                              {pur.supplierName || 'Metro Wholesale Distributors'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                + Stock Added to {workspaceBranch.branchCode}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-extrabold">
                              {formatCurrency(pur.grandTotal || pur.total || 18400)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 5. INVENTORY & STOCK */}
              {workspaceSection === 'inventory' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Branch Inventory &amp; Stock — {workspaceBranch.branchName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Manage branch-isolated SKU quantities, valuation, and stock adjustments.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setStockAdjustModal({
                          branchId: workspaceBranch.branchId,
                          productId: `prod_${Date.now()}`,
                          productName: '',
                          sku: 'SKU-NEW',
                          barcode: '',
                          category: 'General',
                          unit: 'PCS',
                          currentStock: 0,
                          adjustmentType: 'Opening Stock',
                          quantity: 25,
                          reason: 'Initial branch stock entry',
                          referenceNumber: `OPEN-${workspaceBranch.branchCode}`,
                          staffMember: workspaceBranch.management.managerName,
                          purchasePrice: 150,
                          sellingPrice: 195,
                          minStockLevel: 10,
                          isNew: true,
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold"
                    >
                      + Add / Adjust Branch Stock
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Product &amp; SKU</th>
                          <th className="py-2.5 px-3">Category</th>
                          <th className="py-2.5 px-3 text-right">Cost / Selling</th>
                          <th className="py-2.5 px-3 text-right">Available Stock</th>
                          <th className="py-2.5 px-3 text-right">Stock Valuation</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {brStockList.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{item.productName}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {item.sku} • HSN: {item.hsnCode}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">{item.category}</td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              {formatCurrency(item.purchasePrice)} /{' '}
                              <strong>{formatCurrency(item.sellingPrice)}</strong>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-extrabold">
                              {item.stock} {item.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-700">
                              {formatCurrency(item.stock * item.purchasePrice)}
                            </td>
                            <td className="py-2.5 px-3">
                              {item.stock <= 0 ? (
                                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-bold">
                                  Out of Stock
                                </span>
                              ) : item.stock <= item.minStockLevel ? (
                                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">
                                  Low Stock
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                  In Stock
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setStockAdjustModal({
                                    branchId: item.branchId,
                                    productId: item.productId,
                                    productName: item.productName,
                                    sku: item.sku,
                                    barcode: item.barcode,
                                    category: item.category,
                                    unit: item.unit,
                                    currentStock: item.stock,
                                    adjustmentType: 'Manual Correction',
                                    quantity: item.stock,
                                    reason: 'Cycle count verification',
                                    referenceNumber: `ADJ-${Date.now().toString().slice(-4)}`,
                                    staffMember: workspaceBranch.management.managerName,
                                    purchasePrice: item.purchasePrice,
                                    sellingPrice: item.sellingPrice,
                                    minStockLevel: item.minStockLevel,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#0984E3] text-[11px] font-bold"
                              >
                                Adjust
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 6. CUSTOMERS & KHATA */}
              {workspaceSection === 'customers' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Customers &amp; Khata Ledger — {workspaceBranch.branchName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Customer receivables, credit collection, and invoice history for this branch.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveView('customers')}
                      className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold"
                    >
                      Open Full Customer Khata →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {customers.slice(0, 6).map((c: any, idx: number) => (
                      <div
                        key={c.id || idx}
                        className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-xs text-slate-900">{c.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{c.phone}</div>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Outstanding
                          </span>
                          <span className="font-mono font-extrabold text-xs text-[#0984E3]">
                            {formatCurrency(c.balance || 0)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 7. SUPPLIERS */}
              {workspaceSection === 'suppliers' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Suppliers Directory — {workspaceBranch.branchName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Branch vendor accounts, inward supply history, and pending payables.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveView('suppliers')}
                      className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold"
                    >
                      Open Suppliers →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {suppliers.slice(0, 6).map((s: any, idx: number) => (
                      <div
                        key={s.id || idx}
                        className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-xs text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            GSTIN: {s.gstin || 'Unregistered'}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Payable
                          </span>
                          <span className="font-mono font-extrabold text-xs text-rose-600">
                            {formatCurrency(s.balance || 0)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 8. EXPENSES */}
              {workspaceSection === 'expenses' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Branch Expenses — {workspaceBranch.branchName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Track Rent, Electricity, Staff Welfare, Transport &amp; Store Operating Expenses.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={wsExpenseCategory}
                        onChange={(e) => setWsExpenseCategory(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                      >
                        {['All', 'Rent', 'Electricity', 'Staff', 'Transport', 'Other'].map((c) => (
                          <option key={c} value={c}>
                            Category: {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setActiveView('expenses')}
                        className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold"
                      >
                        + Add Expense
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {branchExpenses.slice(0, 6).map((e: any, idx: number) => (
                      <div
                        key={e.id || idx}
                        className="p-3.5 rounded-xl bg-[#F5F6FA] border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-900">
                            {e.title || e.category || 'Store Electricity & Maintenance'}
                          </span>
                          <span className="text-slate-500 ml-2">({e.date || 'This Month'})</span>
                        </div>
                        <span className="font-mono font-extrabold text-rose-600">
                          {formatCurrency(e.amount || 3500)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 9. REPORTS & PROFIT/LOSS */}
              {workspaceSection === 'reports' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Branch Financial &amp; Profit/Loss Summary — {workspaceBranch.branchName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Estimated gross and net profitability based on branch sales, purchases, and operating expenses.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200">
                      <span className="text-slate-400 font-bold uppercase text-[10px]">
                        Monthly Sales Revenue
                      </span>
                      <div className="text-xl font-extrabold text-[#0984E3] font-mono mt-1">
                        {formatCurrency(workspaceBranch.metrics.monthlySales || 742000)}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200">
                      <span className="text-slate-400 font-bold uppercase text-[10px]">
                        Monthly Purchases + Expenses
                      </span>
                      <div className="text-xl font-extrabold text-slate-900 font-mono mt-1">
                        {formatCurrency(
                          (workspaceBranch.metrics.monthlyPurchases || 420000) +
                            (workspaceBranch.metrics.monthlyExpenses || 42000)
                        )}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-emerald-700 font-bold uppercase text-[10px]">
                        Estimated Net Profit
                      </span>
                      <div className="text-xl font-extrabold text-emerald-700 font-mono mt-1">
                        {formatCurrency(workspaceBranch.metrics.profitLoss || 268000)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 10. STAFF & PERMISSIONS (PART 6 & PART 7) */}
              {workspaceSection === 'staff' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Branch Staff &amp; Role Permissions — {workspaceBranch.branchName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        View employees assigned to {workspaceBranch.branchName} or assign staff across single, multiple, or all branches.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStaffMember(null);
                        setStaffWizardDefaultBranchId(workspaceBranch.branchId);
                        setStaffWizardOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>+ Add Staff &amp; Branch Assignment</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {branchStaffList.map((member) => (
                      <div
                        key={member.membershipId}
                        className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-slate-900">
                                {member.name}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-blue-100 text-[#0984E3] font-mono text-[10px] font-bold">
                                {member.employeeId || 'EMP-101'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 font-mono mt-0.5">
                              {member.phone} {member.email ? `• ${member.email}` : ''}
                            </p>
                            <p className="text-[11px] text-slate-600 mt-1">
                              Scope: <strong>{member.branchName || workspaceBranch.branchName}</strong>
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">
                            {member.role.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-xs">
                          <span className="text-[11px] text-slate-500">
                            {member.permissions.length} Action Permissions Enabled
                          </span>
                          {!member.isPrimaryOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStaffMember(member);
                                setStaffWizardDefaultBranchId(workspaceBranch.branchId);
                                setStaffWizardOpen(true);
                              }}
                              className="text-[#0984E3] font-bold hover:underline"
                            >
                              Edit Assignment &amp; Role
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 11. BRANCH SETTINGS */}
              {workspaceSection === 'settings' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Settings className="w-4 h-4 text-[#0984E3]" />
                      <span>Branch Invoice &amp; Inventory Configuration</span>
                    </h3>
                    <div className="text-xs space-y-2 text-slate-600">
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span>Invoice Prefix:</span>
                        <strong className="font-mono text-slate-900">
                          {workspaceBranch.invoiceSettings.invoicePrefix}
                        </strong>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span>Starting Invoice No:</span>
                        <strong className="font-mono text-slate-900">
                          {workspaceBranch.invoiceSettings.startingInvoiceNumber}
                        </strong>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span>Prevent Negative Stock:</span>
                        <strong className="text-emerald-600">
                          {workspaceBranch.inventorySettings.preventNegativeStock
                            ? 'Enabled (Strict)'
                            : 'Disabled'}
                        </strong>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span>Low Stock Alert Threshold:</span>
                        <strong className="font-mono text-slate-900">
                          {workspaceBranch.inventorySettings.lowStockAlertThreshold} units
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingBranch(workspaceBranch)}
                      className="px-4 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold"
                    >
                      Edit Branch Configuration
                    </button>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#0984E3]" />
                      <span>6-Digit Branch PIN Security</span>
                    </h3>
                    <p className="text-xs text-slate-600">
                      PIN Status:{' '}
                      <strong className="text-emerald-600 uppercase">
                        {workspaceBranch.pinSecurity?.pinStatus || 'Active'}
                      </strong>{' '}
                      • Salted SHA-256 Hash on Backend.
                    </p>
                    {accessRole === 'owner' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setManagePinBranch(workspaceBranch);
                          setConfirmResetPinStep(false);
                        }}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                      >
                        Manage / Regenerate Branch PIN
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        Only the Primary Business Owner can reset or regenerate the Branch PIN.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PART 1: MAIN BRANCH MANAGEMENT ARCHITECTURE (7 DEDICATED PAGES + SIDEBAR)
  // ============================================================================
  const totalMainCount = activeBranches.filter((b) => b.isPrimary).length;
  const totalAdditionalCount = activeBranches.filter((b) => !b.isPrimary).length;

  const totalTodaySalesAllBranches = activeBranches.reduce(
    (sum, b) => sum + (b.metrics.todaySales || 24500),
    0
  );
  const totalMonthlySalesAllBranches = activeBranches.reduce(
    (sum, b) => sum + (b.metrics.monthlySales || 620000),
    0
  );
  const topPerformingBranch =
    [...activeBranches].sort(
      (a, b) => (b.metrics.monthlySales || 0) - (a.metrics.monthlySales || 0)
    )[0] || activeBranches[0];

  const mainSidebarItems: {
    id: MainBranchPage;
    label: string;
    shortDesc: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      shortDesc: 'Consolidated multi-store performance, entitlements & quick actions.',
      icon: LayoutDashboard,
    },
    {
      id: 'all_branches',
      label: 'All Branches',
      shortDesc: 'Search, filter, switch active POS & open dedicated branch workspaces.',
      icon: GitBranch,
      badge: activeBranches.length,
    },
    {
      id: 'add_branch',
      label: 'Add New Branch',
      shortDesc: '6-step guided provisioning wizard with GST & PIN setup.',
      icon: Plus,
    },
    {
      id: 'branch_stock',
      label: 'Stock & Inventory',
      shortDesc: 'Branch-isolated stock ledger, valuation & permanent audit adjustments.',
      icon: Package,
    },
    {
      id: 'stock_transfers',
      label: 'Stock Transfers',
      shortDesc: '7-stage inter-branch stock dispatch, receipt & GST documentation.',
      icon: ArrowRightLeft,
      badge: stockTransfers.length,
    },
    {
      id: 'activity_logs',
      label: 'Activity & Audit Logs',
      shortDesc: 'Immutable audit trail of branch creation, PIN resets, stock & staff.',
      icon: Activity,
    },
    {
      id: 'branch_settings',
      label: 'Branch Settings',
      shortDesc: 'Manage multi-branch staff assignments, PIN security & add-on billing.',
      icon: Settings,
    },
  ];

  const currentPageMeta =
    mainSidebarItems.find((i) => i.id === activePage) || mainSidebarItems[0];

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#F5F6FA] text-[#1E272E] rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
      {renderSharedModals()}

      {/* PART 1: CONTEXTUAL PAGE HEADER */}
      <header className="bg-white border-b border-slate-200 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          {/* Breadcrumb */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-400">
            <span>Business</span>
            <ChevronRight className="w-3 h-3" />
            <button
              type="button"
              onClick={() => setActivePage('overview')}
              className="hover:text-[#0984E3] transition"
            >
              Branch Management
            </button>
            <ChevronRight className="w-3 h-3" />
            <span className="text-[#0984E3]">{currentPageMeta.label}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              {currentPageMeta.label}
            </h1>
            <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#0984E3] border border-blue-200 text-[11px] font-bold">
              {primaryCompany?.subscription.planName || 'Pro Plan'}
            </span>
          </div>
          <p className="text-xs text-slate-500">{currentPageMeta.shortDesc}</p>
        </div>

        {/* Right Header Controls: Company Selector, Role Switcher, Notifications, Help */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Company Selector */}
          {companies.length > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F6FA] border border-slate-200 text-xs">
              <Building2 className="w-3.5 h-3.5 text-[#0984E3]" />
              <select
                value={primaryCompany?.companyId || ''}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="bg-transparent font-extrabold text-slate-800 focus:outline-none"
              >
                {companies.map((c) => (
                  <option key={c.companyId} value={c.companyId}>
                    {c.tradeName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Owner / Branch Manager Role Indicator & Toggle */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F5F6FA] border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setAccessRole('owner')}
              className={`px-2.5 py-1 rounded-lg font-bold transition whitespace-nowrap ${
                accessRole === 'owner'
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Owner (Direct Access)
            </button>
            <button
              type="button"
              onClick={() => setAccessRole('branch_manager')}
              className={`px-2.5 py-1 rounded-lg font-bold transition whitespace-nowrap ${
                accessRole === 'branch_manager'
                  ? 'bg-[#0984E3] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manager (PIN Mode)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('activity_logs')}
            className="p-2 rounded-xl bg-[#F5F6FA] hover:bg-slate-200/70 border border-slate-200 text-slate-700 relative"
            title="Recent Branch Activity"
          >
            <Bell className="w-4 h-4" />
            {activityLogs.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#0984E3] absolute top-1.5 right-1.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="p-2 rounded-xl bg-[#F5F6FA] hover:bg-slate-200/70 border border-slate-200 text-slate-700"
            title="Multi-Store Compliance Help"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={fetchBootstrapData}
            className="p-2 rounded-xl bg-[#F5F6FA] hover:bg-slate-200/70 border border-slate-200 text-slate-700"
            title="Sync Multi-Store Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#0984E3]' : ''}`} />
          </button>
        </div>
      </header>

      {/* BODY: COLLAPSIBLE SIDEBAR + DEDICATED PAGE VIEWPORT */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop Collapsible Branch Management Sidebar */}
        <aside
          className={`hidden md:flex flex-col bg-white border-r border-slate-200 transition-all duration-200 shrink-0 ${
            sidebarCollapsed ? 'w-16' : 'w-64'
          }`}
        >
          <div className="p-3 border-b border-slate-100 flex items-center justify-between">
            {!sidebarCollapsed && (
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-2">
                Branch Navigation
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 ml-auto"
              title="Collapse / Expand Sidebar"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav className="p-2.5 space-y-1 flex-1 overflow-y-auto">
            {mainSidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  title={item.label}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                    isActive
                      ? 'bg-[#0984E3] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {!sidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && activePosBranch && (
            <div className="p-3.5 m-2.5 rounded-xl bg-[#F5F6FA] border border-slate-200 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase text-[#0984E3]">
                  Active POS Branch
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
              </div>
              <div className="font-extrabold text-slate-900 truncate">
                {activePosBranch.branchName}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                {activePosBranch.branchCode} • {activePosBranch.address.city}
              </div>
              <button
                type="button"
                onClick={() => handleInitiateOpenBranchDashboard(activePosBranch)}
                className="w-full py-1.5 rounded-lg bg-[#0984E3] text-white text-[11px] font-bold"
              >
                Open POS Workspace →
              </button>
            </div>
          )}
        </aside>

        {/* Mobile Navigation Strip + Page Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {mainSidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-1.5 ${
                    isActive ? 'bg-[#0984E3] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <main className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
            {/* Banner Message */}
            {bannerMsg && (
              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-bold ${
                  bannerMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : bannerMsg.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <span>{bannerMsg.text}</span>
                <button type="button" onClick={() => setBannerMsg(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ============================================================== */}
            {/* PAGE 1: OVERVIEW (PART 3)                                      */}
            {/* ============================================================== */}
            {activePage === 'overview' && (
              <div className="space-y-6">
                {/* Top Overview CTA Bar */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Multi-Store Operations &amp; Branch Entitlement Summary
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Real-time overview across all {activeBranches.length} active branches under{' '}
                      <strong className="text-slate-800">{primaryCompany?.tradeName}</strong>.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActivePage('all_branches')}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 whitespace-nowrap"
                    >
                      View All Branches ({activeBranches.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePage('add_branch')}
                      className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Add New Branch</span>
                    </button>
                  </div>
                </div>

                {/* 4 Summary Cards */}
                {entitlementSummary && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Card 1: Total Active Branches */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Total Active Branches
                        </span>
                        <Store className="w-4 h-4 text-[#0984E3]" />
                      </div>
                      <div className="text-2xl font-extrabold font-mono text-slate-900 mt-2">
                        {activeBranches.length} Branches
                      </div>
                      <div className="text-xs text-slate-500 font-medium mt-1">
                        {totalMainCount} Main Branch • {totalAdditionalCount} Additional
                      </div>
                    </div>

                    {/* Card 2: Active POS Branch */}
                    <div className="bg-white rounded-2xl border-2 border-[#0984E3]/40 p-4 shadow-2xs flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#0984E3]">
                          Active POS Branch
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                          {activePosBranch?.branchStatus || 'Active'}
                        </span>
                      </div>
                      <div className="mt-2">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {activePosBranch?.branchName}
                        </div>
                        <div className="text-xs font-mono text-[#0984E3] font-bold">
                          {activePosBranch?.branchCode}
                        </div>
                      </div>
                      <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            activePosBranch && handleInitiateOpenBranchDashboard(activePosBranch)
                          }
                          className="font-bold text-[#0984E3] hover:underline"
                        >
                          Open POS →
                        </button>
                        <button
                          type="button"
                          onClick={() => setActivePage('all_branches')}
                          className="text-slate-500 hover:text-slate-800 font-semibold"
                        >
                          Change POS
                        </button>
                      </div>
                    </div>

                    {/* Card 3: Free Branch Slots */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Free Branch Slots
                        </span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="text-2xl font-extrabold font-mono text-emerald-600 mt-2">
                        {entitlementSummary.remainingFreeAdditionalBranchSlots}{' '}
                        <span className="text-xs font-bold text-slate-400">
                          / {entitlementSummary.totalFreeAdditionalBranchSlots} Free Left
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-medium mt-1">
                        Total: {entitlementSummary.totalFreeAdditionalBranchSlots} • Used:{' '}
                        {entitlementSummary.usedFreeAdditionalBranchSlots} • Left:{' '}
                        {entitlementSummary.remainingFreeAdditionalBranchSlots}
                      </div>
                    </div>

                    {/* Card 4: Paid Add-on Branches */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Paid Add-on Branches
                        </span>
                        <CreditCard className="w-4 h-4 text-[#0984E3]" />
                      </div>
                      <div className="text-2xl font-extrabold font-mono text-slate-900 mt-2">
                        {entitlementSummary.paidAdditionalBranchesCount} Active
                      </div>
                      <div className="text-xs text-slate-500 font-medium mt-1">
                        ₹159 + 18% GST = <strong className="text-[#0984E3]">₹187.62/mo</strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Section C: Quick Actions Bar */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Quick Multi-Store Actions
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActivePage('add_branch')}
                      className="p-3 rounded-xl bg-[#F5F6FA] hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-left transition group"
                    >
                      <Plus className="w-4 h-4 text-[#0984E3] mb-1.5" />
                      <div className="text-xs font-extrabold text-slate-900 group-hover:text-[#0984E3]">
                        Add Branch
                      </div>
                      <div className="text-[10px] text-slate-500">6-Step Setup</div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        activePosBranch && handleInitiateOpenBranchDashboard(activePosBranch)
                      }
                      className="p-3 rounded-xl bg-[#F5F6FA] hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-left transition group"
                    >
                      <ShoppingCart className="w-4 h-4 text-[#0984E3] mb-1.5" />
                      <div className="text-xs font-extrabold text-slate-900 group-hover:text-[#0984E3]">
                        Open Active POS
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {activePosBranch?.branchCode}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingStaffMember(null);
                        setStaffWizardDefaultBranchId('all');
                        setStaffWizardOpen(true);
                      }}
                      className="p-3 rounded-xl bg-[#F5F6FA] hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-left transition group"
                    >
                      <UserPlus className="w-4 h-4 text-[#0984E3] mb-1.5" />
                      <div className="text-xs font-extrabold text-slate-900 group-hover:text-[#0984E3]">
                        Manage Staff
                      </div>
                      <div className="text-[10px] text-slate-500">Assign Branches</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('stock_transfers');
                        setShowCreateTransferForm(true);
                      }}
                      className="p-3 rounded-xl bg-[#F5F6FA] hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-left transition group"
                    >
                      <ArrowRightLeft className="w-4 h-4 text-[#0984E3] mb-1.5" />
                      <div className="text-xs font-extrabold text-slate-900 group-hover:text-[#0984E3]">
                        Stock Transfer
                      </div>
                      <div className="text-[10px] text-slate-500">Inter-Branch</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePage('branch_stock')}
                      className="p-3 rounded-xl bg-[#F5F6FA] hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-left transition group"
                    >
                      <Package className="w-4 h-4 text-[#0984E3] mb-1.5" />
                      <div className="text-xs font-extrabold text-slate-900 group-hover:text-[#0984E3]">
                        View Stock
                      </div>
                      <div className="text-[10px] text-slate-500">Inventory Ledger</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveView('reports')}
                      className="p-3 rounded-xl bg-[#F5F6FA] hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-left transition group"
                    >
                      <BarChart3 className="w-4 h-4 text-[#0984E3] mb-1.5" />
                      <div className="text-xs font-extrabold text-slate-900 group-hover:text-[#0984E3]">
                        View Reports
                      </div>
                      <div className="text-[10px] text-slate-500">Consolidated P&amp;L</div>
                    </button>
                  </div>
                </div>

                {/* Section A: Branch Performance Comparison & Section B: Recent Branch Activity */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {/* Section A: Branch Performance */}
                  <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-[#0984E3]" />
                          <span>Branch-Wise Sales &amp; Stock Performance</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Today Total:{' '}
                          <strong className="font-mono text-slate-900">
                            {formatCurrency(totalTodaySalesAllBranches)}
                          </strong>{' '}
                          • Monthly Total:{' '}
                          <strong className="font-mono text-[#0984E3]">
                            {formatCurrency(totalMonthlySalesAllBranches)}
                          </strong>
                        </p>
                      </div>
                      {topPerformingBranch && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                          Top Branch: {topPerformingBranch.branchName}
                        </span>
                      )}
                    </div>

                    <div className="space-y-3">
                      {activeBranches.map((br) => {
                        const monthly = br.metrics.monthlySales || 480000;
                        const maxSales = Math.max(
                          ...activeBranches.map((b) => b.metrics.monthlySales || 500000),
                          1
                        );
                        const pct = Math.min(100, Math.round((monthly / maxSales) * 100));
                        const brLowCount = branchStock.filter(
                          (s) => s.branchId === br.branchId && s.stock <= s.minStockLevel
                        ).length;

                        return (
                          <div
                            key={br.branchId}
                            className="p-3.5 rounded-xl bg-[#F5F6FA] border border-slate-200/80 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-slate-900">
                                  {br.branchName}
                                </span>
                                <span className="font-mono text-[11px] text-[#0984E3] font-bold">
                                  ({br.branchCode})
                                </span>
                                {brLowCount > 0 && (
                                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                    {brLowCount} Low Stock
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-slate-500">
                                  Today:{' '}
                                  <strong className="font-mono text-slate-800">
                                    {formatCurrency(br.metrics.todaySales || 22000)}
                                  </strong>
                                </span>
                                <span className="font-mono font-extrabold text-[#0984E3]">
                                  {formatCurrency(monthly)}/mo
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleInitiateOpenBranchDashboard(br)}
                                  className="px-2.5 py-1 rounded-lg bg-[#0984E3] text-white text-[11px] font-bold"
                                >
                                  Open
                                </button>
                              </div>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#0984E3] to-[#00CEC9] rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section B: Recent Branch Activity */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                          <Activity className="w-4 h-4 text-[#00CEC9]" />
                          <span>Recent Branch Activity</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActivePage('activity_logs')}
                          className="text-xs font-bold text-[#0984E3]"
                        >
                          Full Audit →
                        </button>
                      </div>

                      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                        {activityLogs.slice(0, 6).map((log) => (
                          <div
                            key={log.logId}
                            className="p-3 rounded-xl bg-[#F5F6FA] border border-slate-200/80 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-[10px] text-[#0984E3] uppercase">
                                {log.action.replace(/_/g, ' ')}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                {new Date(log.timestamp).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="text-slate-700 font-medium line-clamp-2">{log.details}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* PAGE 2: ALL BRANCHES (PART 4)                                  */}
            {/* ============================================================== */}
            {activePage === 'all_branches' && (
              <div className="space-y-5">
                {/* Search, 5 Filters, View Mode Toggle & Export CSV */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[240px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={branchSearch}
                        onChange={(e) => setBranchSearch(e.target.value)}
                        placeholder="Search by branch name, code, city, or manager..."
                        className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 text-xs font-medium focus:border-[#0984E3] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="inline-flex p-1 rounded-xl bg-[#F5F6FA] border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setBranchViewMode('grid')}
                          className={`p-1.5 rounded-lg ${
                            branchViewMode === 'grid'
                              ? 'bg-[#0984E3] text-white'
                              : 'text-slate-500'
                          }`}
                          title="Grid View"
                        >
                          <LayoutGrid className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBranchViewMode('list')}
                          className={`p-1.5 rounded-lg ${
                            branchViewMode === 'list'
                              ? 'bg-[#0984E3] text-white'
                              : 'text-slate-500'
                          }`}
                          title="List View"
                        >
                          <List className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleExportBranchesCsv}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActivePage('add_branch')}
                        className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Branch</span>
                      </button>
                    </div>
                  </div>

                  {/* 5 Filter Dropdowns */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                    <select
                      value={filterBranchType}
                      onChange={(e) => setFilterBranchType(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-semibold"
                    >
                      <option value="all">All Branch Types</option>
                      <option value="Store">Store</option>
                      <option value="Warehouse">Warehouse</option>
                      <option value="Office">Office</option>
                      <option value="Other">Other</option>
                    </select>

                    <select
                      value={filterBranchStatus}
                      onChange={(e) => setFilterBranchStatus(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-semibold"
                    >
                      <option value="all">All Active Branches</option>
                      <option value="active">Active Only</option>
                      <option value="read_only_grace">Read-Only Grace</option>
                      <option value="inactive">Removed / Inactive</option>
                    </select>

                    <select
                      value={filterHierarchy}
                      onChange={(e) => setFilterHierarchy(e.target.value as any)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-semibold"
                    >
                      <option value="all">Main &amp; Additional</option>
                      <option value="main">Main Branch Only</option>
                      <option value="additional">Additional Branches</option>
                    </select>

                    <select
                      value={filterEntitlement}
                      onChange={(e) => setFilterEntitlement(e.target.value as any)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-semibold"
                    >
                      <option value="all">Free &amp; Paid Entitlement</option>
                      <option value="free">Free / Included Slot</option>
                      <option value="paid">Paid Add-on (₹187.62/mo)</option>
                    </select>

                    <select
                      value={filterStateCity}
                      onChange={(e) => setFilterStateCity(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-semibold"
                    >
                      <option value="all">All States / Cities</option>
                      {Array.from(new Set(companyBranches.map((b) => b.address.city))).map(
                        (city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                {/* GRID VIEW: Clean, Balanced Branch Cards with One Primary Button + More Actions Menu */}
                {branchViewMode === 'grid' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filteredBranchesList.map((br) => {
                      const isPosActive = activePosBranch?.branchId === br.branchId;
                      const brStockItems = branchStock.filter((s) => s.branchId === br.branchId);
                      const totalUnits =
                        brStockItems.reduce((sum, i) => sum + i.stock, 0) ||
                        br.metrics.totalStockUnits;
                      const pinStatus = br.pinSecurity?.pinStatus || 'active';
                      const isMenuOpen = openMoreMenuBranchId === br.branchId;

                      return (
                        <div
                          key={br.branchId}
                          className={`rounded-2xl bg-white border transition p-5 flex flex-col justify-between space-y-4 relative ${
                            isPosActive
                              ? 'border-2 border-[#0984E3] shadow-sm'
                              : 'border-slate-200 shadow-2xs hover:border-slate-300'
                          }`}
                        >
                          <div className="space-y-3.5">
                            {/* Top Badges Row */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                    br.isPrimary
                                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {br.isPrimary ? 'Main Branch' : br.branchType}
                                </span>

                                {isPosActive && (
                                  <span className="px-2.5 py-0.5 rounded-md bg-[#0984E3] text-white text-[10px] font-extrabold uppercase">
                                    Active POS
                                  </span>
                                )}

                                <span
                                  className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${
                                    br.entitlement.type === 'paid_additional'
                                      ? 'bg-blue-50 text-[#0984E3]'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {br.entitlement.type === 'primary_included'
                                    ? 'Included Main'
                                    : br.entitlement.type === 'free_additional'
                                    ? 'Free Slot'
                                    : 'Paid Add-on'}
                                </span>
                              </div>

                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                  br.branchStatus === 'active'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {br.branchStatus}
                              </span>
                            </div>

                            {/* Branch Name & Code */}
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded bg-[#0984E3]/10 text-[#0984E3] font-mono text-xs font-extrabold">
                                    {br.branchCode}
                                  </span>
                                  <h3 className="text-base font-extrabold text-slate-900">
                                    {br.branchName}
                                  </h3>
                                </div>
                                <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                                  <MapPin className="w-3.5 h-3.5 text-[#0984E3]" />
                                  {br.address.city}, {br.address.state} ({br.address.stateCode}) -{' '}
                                  {br.address.pinCode}
                                </p>
                              </div>
                              <span className="px-2.5 py-1 rounded-lg bg-[#F5F6FA] border border-slate-200 font-mono text-[11px] font-bold text-slate-500 shrink-0">
                                Created: {new Date(br.createdAt).toLocaleDateString('en-IN')}
                              </span>
                            </div>

                            {/* Essential Metadata Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F5F6FA] border border-slate-200/80 text-xs">
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  Manager
                                </span>
                                <span className="font-bold text-slate-800 truncate block">
                                  {br.management.managerName}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  Assigned Staff
                                </span>
                                <span className="font-bold text-slate-800 truncate block">
                                  {Math.max(1, br.management.staffCount || br.management.assignedStaffIds?.length || 1)}{' '}
                                  Staff
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  GSTIN
                                </span>
                                <span className="font-mono font-bold text-slate-800 truncate block">
                                  {br.gstDetails.gstin || 'Unregistered'}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  Stock &amp; PIN
                                </span>
                                <span className="font-mono font-bold text-[#0984E3] block">
                                  {totalUnits.toLocaleString('en-IN')} Units •{' '}
                                  <span
                                    className={
                                      pinStatus === 'locked' ? 'text-rose-600' : 'text-emerald-600'
                                    }
                                  >
                                    PIN {pinStatus === 'locked' ? 'Locked' : 'OK'}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Card Footer: Select Branch / Open Branch (Main App) + Branch Details + More Actions Menu */}
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleSelectBranchAndOpenMainApp(br)}
                              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition whitespace-nowrap cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {isPosActive
                                  ? `Open Branch (${br.branchCode})`
                                  : `Select Branch / Open Branch`}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleInitiateOpenBranchDashboard(br)}
                              className="py-2.5 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 whitespace-nowrap cursor-pointer"
                            >
                              Branch Details
                            </button>

                            {/* More Actions (...) Dropdown */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMoreMenuBranchId(isMenuOpen ? null : br.branchId)
                                }
                                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600"
                                title="More Branch Actions"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              {isMenuOpen && (
                                <div className="absolute right-0 bottom-12 w-52 rounded-xl bg-white shadow-xl border border-slate-200 py-1.5 z-30 text-xs font-semibold">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectBranchAndOpenMainApp(br)}
                                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-[#0984E3] font-bold"
                                  >
                                    <Check className="w-3.5 h-3.5 text-[#0984E3]" />
                                    <span>Select &amp; Open VYAPARRISE</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectActivePosBranch(br)}
                                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Set as Active Branch</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMoreMenuBranchId(null);
                                      setEditingOriginalCode(br.branchCode);
                                      setAllowBranchCodeMigration(false);
                                      setEditingBranch(br);
                                    }}
                                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-[#0984E3]" />
                                    <span>Edit Branch &amp; Code</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMoreMenuBranchId(null);
                                      setSelectedStockBranchId(br.branchId);
                                      setActivePage('branch_stock');
                                    }}
                                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                  >
                                    <Package className="w-3.5 h-3.5 text-[#0984E3]" />
                                    <span>Manage Stock</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMoreMenuBranchId(null);
                                      setManagePinBranch(br);
                                      setConfirmResetPinStep(false);
                                      setCustomResetPin('');
                                    }}
                                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-amber-800"
                                  >
                                    <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Manage PIN</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMoreMenuBranchId(null);
                                      setAuditBranchFilter(br.branchId);
                                      setActivePage('activity_logs');
                                    }}
                                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                                  >
                                    <Activity className="w-3.5 h-3.5 text-teal-600" />
                                    <span>View Activity</span>
                                  </button>
                                  {!br.isPrimary && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMoreMenuBranchId(null);
                                        setRemoveModalBranch(br);
                                        setRemoveReason('');
                                      }}
                                      className="w-full px-3.5 py-2 text-left hover:bg-rose-50 flex items-center gap-2 text-rose-600 border-t border-slate-100 mt-1 pt-2"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Remove Branch</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* LIST VIEW */
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">Branch Code &amp; Name</th>
                            <th className="py-3 px-4">Type</th>
                            <th className="py-3 px-4">City / State</th>
                            <th className="py-3 px-4">Manager</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {filteredBranchesList.map((br) => (
                            <tr key={br.branchId} className="hover:bg-slate-50">
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded bg-[#0984E3]/10 font-mono text-[11px] font-extrabold text-[#0984E3]">
                                    {br.branchCode}
                                  </span>
                                  <span className="font-extrabold text-slate-900">
                                    {br.branchName}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                {br.isPrimary ? 'Main Branch' : br.branchType}
                              </td>
                              <td className="py-3 px-4">
                                {br.address.city}, {br.address.state}
                              </td>
                              <td className="py-3 px-4 font-semibold">
                                {br.management.managerName}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    br.branchStatus === 'active'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {br.branchStatus}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right space-x-2">
                                <button
                                  type="button"
                                  onClick={() => handleSelectBranchAndOpenMainApp(br)}
                                  className="px-3 py-1.5 rounded-lg bg-[#0984E3] text-white font-bold cursor-pointer"
                                >
                                  Select Branch / Open Branch
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleInitiateOpenBranchDashboard(br)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-bold cursor-pointer"
                                >
                                  Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingOriginalCode(br.branchCode);
                                    setAllowBranchCodeMigration(false);
                                    setEditingBranch(br);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-bold cursor-pointer"
                                >
                                  Edit
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* PAGE 3: ADD NEW BRANCH (PART 8 - 6-STEP WIZARD)                */}
            {/* ============================================================== */}
            {activePage === 'add_branch' && primaryCompany && (
              <AddNewBranchWizardView
                selectedCompany={primaryCompany}
                entitlementSummary={entitlementSummary}
                existingBranches={companyBranches}
                submitting={actionBusy}
                onCancel={() => setActivePage('overview')}
                onSubmitBranch={handleCreateBranchFromWizard}
              />
            )}

            {/* ============================================================== */}
            {/* PAGE 4: STOCK & INVENTORY (PART 9)                             */}
            {/* ============================================================== */}
            {activePage === 'branch_stock' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Branch-Isolated Stock &amp; Inventory Ledger
                      </h2>
                      <p className="text-xs text-slate-500">
                        Filter stock by branch, category, or low-stock status, and record permanent stock adjustments.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setStockAdjustModal({
                          branchId:
                            selectedStockBranchId === 'all'
                              ? activePosBranch?.branchId || 'br_01_main'
                              : selectedStockBranchId,
                          productId: `prod_${Date.now()}`,
                          productName: '',
                          sku: 'SKU-NEW',
                          barcode: '',
                          category: 'Groceries & Staples',
                          unit: 'PCS',
                          currentStock: 0,
                          adjustmentType: 'Opening Stock',
                          quantity: 50,
                          reason: 'New branch SKU opening stock',
                          referenceNumber: `OPEN-${Date.now().toString().slice(-4)}`,
                          staffMember: primaryCompany?.inventoryAccess.ownerName || 'Primary Owner',
                          purchasePrice: 120,
                          sellingPrice: 155,
                          minStockLevel: 10,
                          isNew: true,
                        })
                      }
                      className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Add / Adjust Branch Stock</span>
                    </button>
                  </div>

                  {/* Filters Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <select
                      value={selectedStockBranchId}
                      onChange={(e) => setSelectedStockBranchId(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-bold"
                    >
                      <option value="all">All Active Branches ({activeBranches.length})</option>
                      {activeBranches.map((b) => (
                        <option key={b.branchId} value={b.branchId}>
                          {b.branchName} ({b.branchCode})
                        </option>
                      ))}
                    </select>

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={stockSearch}
                        onChange={(e) => setStockSearch(e.target.value)}
                        placeholder="Search Product, SKU, Barcode, HSN..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200"
                      />
                    </div>

                    <select
                      value={stockCategoryFilter}
                      onChange={(e) => setStockCategoryFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-bold"
                    >
                      <option value="all">All Categories</option>
                      {stockCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      value={stockStatusFilter}
                      onChange={(e) => setStockStatusFilter(e.target.value as any)}
                      className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-bold"
                    >
                      <option value="all">All Stock Statuses</option>
                      <option value="in_stock">In Stock</option>
                      <option value="low_stock">Low Stock Alert</option>
                      <option value="out_of_stock">Out of Stock</option>
                    </select>
                  </div>

                  {/* Stock Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Branch</th>
                          <th className="py-2.5 px-3">Product &amp; SKU</th>
                          <th className="py-2.5 px-3">Category</th>
                          <th className="py-2.5 px-3 text-right">Purchase / Selling</th>
                          <th className="py-2.5 px-3 text-right">Available Stock</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Adjust</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredStockItems.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-bold text-[#0984E3]">
                              {item.branchName}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{item.productName}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                SKU: {item.sku} • HSN: {item.hsnCode}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">{item.category}</td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              {formatCurrency(item.purchasePrice)} /{' '}
                              <strong>{formatCurrency(item.sellingPrice)}</strong>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-extrabold">
                              {item.stock} {item.unit}
                            </td>
                            <td className="py-2.5 px-3">
                              {item.stock <= 0 ? (
                                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-bold uppercase">
                                  Out of Stock
                                </span>
                              ) : item.stock <= item.minStockLevel ? (
                                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold uppercase">
                                  Low Stock (&le;{item.minStockLevel})
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                                  In Stock
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setStockAdjustModal({
                                    branchId: item.branchId,
                                    productId: item.productId,
                                    productName: item.productName,
                                    sku: item.sku,
                                    barcode: item.barcode,
                                    category: item.category,
                                    unit: item.unit,
                                    currentStock: item.stock,
                                    adjustmentType: 'Stock In',
                                    quantity: 10,
                                    reason: 'Stock replenishment',
                                    referenceNumber: `ADJ-${Date.now().toString().slice(-4)}`,
                                    staffMember:
                                      primaryCompany?.inventoryAccess.ownerName || 'Primary Owner',
                                    purchasePrice: item.purchasePrice,
                                    sellingPrice: item.sellingPrice,
                                    minStockLevel: item.minStockLevel,
                                  })
                                }
                                className="px-3 py-1 rounded-lg bg-[#0984E3] text-white text-[11px] font-bold"
                              >
                                Adjust Stock
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Permanent Stock Movement History Table */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Permanent Branch Stock Movement Audit Log ({stockMovements.length})
                  </h3>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3">Date &amp; Time</th>
                          <th className="py-2 px-3">Branch</th>
                          <th className="py-2 px-3">Product</th>
                          <th className="py-2 px-3">Adjustment Type</th>
                          <th className="py-2 px-3 text-right">Prev &rarr; Change &rarr; New</th>
                          <th className="py-2 px-3">Reason &amp; Staff</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {stockMovements.slice(0, 15).map((m) => (
                          <tr key={m.movementId} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                              {new Date(m.timestamp).toLocaleString('en-IN')}
                            </td>
                            <td className="py-2 px-3 font-bold">{m.branchName}</td>
                            <td className="py-2 px-3 font-bold">
                              {m.productName} <span className="font-mono text-slate-400">({m.sku})</span>
                            </td>
                            <td className="py-2 px-3">
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0984E3] text-[10px] font-bold uppercase">
                                {m.adjustmentType}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold">
                              {m.previousStock} &rarr;{' '}
                              <span
                                className={
                                  m.quantityChanged >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }
                              >
                                {m.quantityChanged >= 0
                                  ? `+${m.quantityChanged}`
                                  : m.quantityChanged}
                              </span>{' '}
                              &rarr; <strong>{m.newStock}</strong> {m.unit}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {m.reason} • <strong>{m.staffMember}</strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* PAGE 5: STOCK TRANSFERS (PART 10 - 7-STAGE WORKFLOW)           */}
            {/* ============================================================== */}
            {activePage === 'stock_transfers' && (
              <div className="space-y-5">
                {/* Header + Toggle New Transfer Form */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Inter-Branch Stock Transfers &amp; Reconciliation
                    </h2>
                    <p className="text-xs text-slate-500">
                      7-stage lifecycle: Requested &rarr; Approved &rarr; Dispatched &rarr; In Transit &rarr; Partially Received &rarr; Received &rarr; Reconciled.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateTransferForm((v) => !v)}
                    className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{showCreateTransferForm ? 'Hide Transfer Form' : '+ Create Stock Transfer'}</span>
                  </button>
                </div>

                {showCreateTransferForm && (
                  <div className="rounded-2xl bg-white border-2 border-[#0984E3]/40 p-5 shadow-sm space-y-4">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      New Inter-Branch Stock Transfer Request
                    </h3>
                    <form
                      onSubmit={handleCreateStockTransfer}
                      className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs"
                    >
                      <div>
                        <label className="block font-bold mb-1">Source Branch (From) *</label>
                        <select
                          value={transferForm.sourceBranchId}
                          onChange={(e) =>
                            setTransferForm({ ...transferForm, sourceBranchId: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold"
                        >
                          {activeBranches.map((b) => (
                            <option key={b.branchId} value={b.branchId}>
                              {b.branchName} ({b.branchCode})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Destination Branch (To) *</label>
                        <select
                          value={transferForm.destinationBranchId}
                          onChange={(e) =>
                            setTransferForm({
                              ...transferForm,
                              destinationBranchId: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold"
                        >
                          {activeBranches.map((b) => (
                            <option key={b.branchId} value={b.branchId}>
                              {b.branchName} ({b.branchCode})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Product Name *</label>
                        <input
                          type="text"
                          required
                          value={transferForm.productName}
                          onChange={(e) =>
                            setTransferForm({ ...transferForm, productName: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">SKU &amp; Unit</label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            required
                            value={transferForm.sku}
                            onChange={(e) =>
                              setTransferForm({
                                ...transferForm,
                                sku: e.target.value.toUpperCase(),
                              })
                            }
                            className="w-2/3 px-2.5 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                          />
                          <input
                            type="text"
                            value={transferForm.unit}
                            onChange={(e) =>
                              setTransferForm({
                                ...transferForm,
                                unit: e.target.value.toUpperCase(),
                              })
                            }
                            className="w-1/3 px-2 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Transfer Quantity *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={transferForm.requestedQty}
                          onChange={(e) =>
                            setTransferForm({
                              ...transferForm,
                              requestedQty: Number(e.target.value),
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Unit Cost (₹)</label>
                        <input
                          type="number"
                          min={1}
                          value={transferForm.unitCost}
                          onChange={(e) =>
                            setTransferForm({ ...transferForm, unitCost: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">Vehicle / Transport No</label>
                        <input
                          type="text"
                          value={transferForm.vehicleDetails}
                          onChange={(e) =>
                            setTransferForm({ ...transferForm, vehicleDetails: e.target.value })
                          }
                          placeholder="MH-04-CV-9021"
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-300 font-mono"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white font-extrabold"
                        >
                          {actionBusy ? 'Creating...' : 'Submit Transfer Request'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Status Filter Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {[
                    { id: 'all', label: 'All Transfers' },
                    { id: 'requested', label: 'Requested' },
                    { id: 'approved', label: 'Approved' },
                    { id: 'dispatched', label: 'Dispatched' },
                    { id: 'in_transit', label: 'In Transit' },
                    { id: 'partially_received', label: 'Partially Received' },
                    { id: 'received', label: 'Received' },
                    { id: 'reconciled', label: 'Reconciled' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setTransferStatusFilter(st.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                        transferStatusFilter === st.id
                          ? 'bg-[#0984E3] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {/* Stock Transfers List */}
                <div className="space-y-3">
                  {stockTransfers
                    .filter((t) =>
                      transferStatusFilter === 'all' ? true : t.status === transferStatusFilter
                    )
                    .map((trf) => (
                      <div
                        key={trf.transferId}
                        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-extrabold text-sm text-[#0984E3]">
                              {trf.transferNumber}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#0984E3] text-[10px] font-extrabold uppercase">
                              {trf.status.replace('_', ' ')}
                            </span>
                            <span className="text-xs font-bold text-slate-800">
                              {trf.sourceBranchName} &rarr; {trf.destinationBranchName}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">
                            {trf.items
                              .map(
                                (i) =>
                                  `${i.productName} (Req: ${i.requestedQty}, Disp: ${i.dispatchedQty}, Rec: ${i.receivedQty} ${i.unit})`
                              )
                              .join(' • ')}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            Value: <strong>{formatCurrency(trf.totalValue)}</strong> • Requested by{' '}
                            {trf.requestedBy} on {new Date(trf.requestedAt).toLocaleDateString('en-IN')}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setDetailModalTransfer(trf)}
                            className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Open Transfer &amp; Reconcile</span>
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* PAGE 6: BRANCH ACTIVITY & AUDIT LOGS                           */}
            {/* ============================================================== */}
            {activePage === 'activity_logs' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Branch Activity &amp; Security Audit Logs
                    </h2>
                    <p className="text-xs text-slate-500">
                      Complete chronological audit trail of branch creation, PIN verification/resets, stock movements, and staff assignments.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Search action, actor, or details..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200"
                    />
                  </div>

                  <select
                    value={auditBranchFilter}
                    onChange={(e) => setAuditBranchFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-bold"
                  >
                    <option value="all">All Branches</option>
                    {companyBranches.map((b) => (
                      <option key={b.branchId} value={b.branchId}>
                        {b.branchName} ({b.branchCode})
                      </option>
                    ))}
                  </select>

                  <select
                    value={auditCategoryFilter}
                    onChange={(e) => setAuditCategoryFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#F5F6FA] border border-slate-200 font-bold"
                  >
                    <option value="all">All Audit Categories</option>
                    <option value="branch">Branch &amp; PIN Security</option>
                    <option value="inventory">Inventory &amp; Stock</option>
                    <option value="stock_transfer">Stock Transfers</option>
                    <option value="staff">Staff &amp; Permissions</option>
                    <option value="addon">Subscriptions &amp; Add-ons</option>
                  </select>
                </div>

                <div className="space-y-2">
                  {filteredActivityLogs.map((log) => (
                    <div
                      key={log.logId}
                      className="p-3.5 rounded-xl bg-[#F5F6FA] border border-slate-200/80 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-blue-100 text-[#0984E3] font-mono text-[10px] font-bold uppercase">
                            {log.category}
                          </span>
                          <span className="font-mono font-extrabold text-slate-900">
                            {log.action}
                          </span>
                          {log.branchName && (
                            <span className="text-slate-500 font-semibold">
                              • {log.branchName}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-700">{log.details}</p>
                      </div>
                      <div className="text-right font-mono text-[11px] text-slate-400 shrink-0">
                        <div>{log.actorName} ({log.actorRole})</div>
                        <div>{new Date(log.timestamp).toLocaleString('en-IN')}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* PAGE 7: BRANCH SETTINGS & MULTI-BRANCH STAFF MANAGEMENT        */}
            {/* ============================================================== */}
            {activePage === 'branch_settings' && (
              <div className="space-y-5">
                {/* Multi-Branch Staff Directory & 5-Step Assignment Trigger */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Multi-Branch Staff &amp; Role Assignments
                      </h2>
                      <p className="text-xs text-slate-500">
                        Assign employees to a single branch, multiple selected branches, or all company branches with granular permissions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStaffMember(null);
                        setStaffWizardDefaultBranchId('all');
                        setStaffWizardOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>+ Add Staff &amp; Branch Assignment</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {staffMemberships
                      .filter((m) => !primaryCompany || m.companyId === primaryCompany.companyId)
                      .map((member) => (
                        <div
                          key={member.membershipId}
                          className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm text-slate-900">
                                  {member.name}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-blue-100 text-[#0984E3] font-mono text-[10px] font-bold">
                                  {member.employeeId || 'EMP-101'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 font-mono mt-0.5">
                                {member.phone} {member.email ? `• ${member.email}` : ''}
                              </p>
                              <p className="text-xs text-slate-700 mt-1">
                                Assigned Scope:{' '}
                                <strong>{member.branchName || 'All Branches'}</strong>
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">
                              {member.role.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-xs">
                            <span className="text-[11px] text-slate-500">
                              {member.permissions.length} Action Controls
                            </span>
                            {!member.isPrimaryOwner && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStaffMember(member);
                                  setStaffWizardDefaultBranchId(member.branchId);
                                  setStaffWizardOpen(true);
                                }}
                                className="text-[#0984E3] font-bold hover:underline"
                              >
                                Edit Branch Assignment
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Branch Security PIN & Configuration Table */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Branch Security PINs, Invoice Prefixes &amp; Stock Guardrails
                    </h3>
                    <p className="text-xs text-slate-500">
                      Configure invoice numbering series, negative stock protection, and 6-digit PIN security per branch.
                    </p>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Branch</th>
                          <th className="py-2.5 px-3">Invoice Series</th>
                          <th className="py-2.5 px-3">Negative Stock Rule</th>
                          <th className="py-2.5 px-3">6-Digit PIN Status</th>
                          <th className="py-2.5 px-3 text-right">Controls</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {activeBranches.map((br) => (
                          <tr key={br.branchId} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{br.branchName}</div>
                              <div className="font-mono text-[11px] text-[#0984E3]">
                                {br.branchCode}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold">
                              {br.invoiceSettings.invoicePrefix}
                              {br.invoiceSettings.startingInvoiceNumber}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                {br.inventorySettings.preventNegativeStock
                                  ? 'Blocked (Strict)'
                                  : 'Allowed'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-bold text-emerald-700 uppercase text-[11px]">
                                {br.pinSecurity?.pinStatus || 'Active'} (SHA-256)
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right space-x-2">
                              <button
                                type="button"
                                onClick={() => setEditingBranch(br)}
                                className="px-3 py-1 rounded-lg border border-slate-200 font-bold text-slate-700"
                              >
                                Edit Settings
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setManagePinBranch(br);
                                  setConfirmResetPinStep(false);
                                  setCustomResetPin('');
                                }}
                                className="px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 font-bold text-amber-800"
                              >
                                Reset PIN
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
export default BranchManagementView;

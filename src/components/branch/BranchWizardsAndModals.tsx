import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  X,
  UserPlus,
  ShieldCheck,
  KeyRound,
  Lock,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ArrowRightLeft,
  Truck,
  Package,
  AlertTriangle,
  FileText,
  MapPin,
  Users,
  Check,
  Clock,
  Store,
  Warehouse,
  Briefcase,
} from 'lucide-react';
import {
  BranchRecord,
  CompanyPermissionAction,
  CompanyStaffMembership,
  CompanyStaffRole,
  StockTransferRecord,
  StockTransferStatus,
} from '../../types/companyBranch';

// ============================================================================
// PART 5: MODERN BRANCH OPENING CONFIRMATION & ANIMATED TRANSITION OVERLAY
// ============================================================================

interface BranchEntryModalProps {
  branch: BranchRecord | null;
  accessRole: 'owner' | 'branch_manager';
  pinInput: string;
  onPinChange: (val: string) => void;
  error: string | null;
  loading: boolean;
  isTransitioning: boolean;
  onClose: () => void;
  onConfirmEnter: () => void;
}

export const BranchEntryConfirmationModal: React.FC<BranchEntryModalProps> = ({
  branch,
  accessRole,
  pinInput,
  onPinChange,
  error,
  loading,
  isTransitioning,
  onClose,
  onConfirmEnter,
}) => {
  if (!branch) return null;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (isTransitioning) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E272E]/85 backdrop-blur-md p-4">
        <div
          className={`w-full max-w-md rounded-2xl bg-gradient-to-br from-[#0984E3] via-[#0769B5] to-[#00CEC9] p-8 text-white shadow-2xl border border-white/20 text-center ${
            prefersReducedMotion ? '' : 'animate-in fade-in zoom-in-95 duration-500'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/30 flex items-center justify-center mx-auto mb-5 shadow-lg">
            <Building2 className="w-8 h-8 text-white animate-pulse" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white/15 text-[11px] font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Opening Dedicated Branch Workspace
          </span>
          <h3 className="text-2xl font-extrabold tracking-tight">{branch.branchName}</h3>
          <p className="text-xs font-mono text-white/85 mt-1">
            {branch.branchCode} • {branch.address.city}, {branch.address.state}
          </p>
          <div className="mt-6 w-full bg-white/20 h-1.5 rounded-full overflow-hidden">
            <div className="bg-white h-full w-full origin-left animate-pulse rounded-full" />
          </div>
          <p className="text-[11px] text-white/80 mt-3 font-medium">
            Loading branch-isolated POS, inventory, invoices & staff controls...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-gradient-to-r from-[#1E272E] via-slate-800 to-[#0984E3] p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              {branch.branchType === 'Warehouse' ? (
                <Warehouse className="w-6 h-6 text-[#00CEC9]" />
              ) : branch.branchType === 'Office' ? (
                <Briefcase className="w-6 h-6 text-[#00CEC9]" />
              ) : (
                <Store className="w-6 h-6 text-[#00CEC9]" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase tracking-wider">
                  {branch.isPrimary ? 'Main Branch' : branch.branchType}
                </span>
                <span className="text-xs font-mono text-cyan-300 font-semibold">
                  {branch.branchCode}
                </span>
              </div>
              <h3 className="text-lg font-extrabold mt-1 leading-snug">{branch.branchName}</h3>
              <p className="text-xs text-slate-300 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-cyan-400" />
                {branch.address.city}, {branch.address.state}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F5F6FA] border border-slate-200/80 text-xs">
            <div>
              <span className="text-slate-400 font-semibold block">Access Role</span>
              <span className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0984E3]" />
                {accessRole === 'owner' ? 'Primary Business Owner' : 'Branch Manager'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 font-semibold block">Branch Manager</span>
              <span className="font-bold text-slate-800 block mt-0.5 truncate">
                {branch.management.managerName || 'Unassigned'}
              </span>
            </div>
          </div>

          {accessRole === 'owner' ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900">
                <p className="font-bold">Direct Owner Access Authorized</p>
                <p className="text-emerald-700 mt-0.5">
                  As the Primary Business Owner, you can enter any branch workspace directly without a Branch Manager PIN.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Enter 6-Digit Branch Security PIN
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => onPinChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onConfirmEnter();
                  }}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 font-mono text-lg tracking-[0.4em] text-center focus:border-[#0984E3] focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <Lock className="w-3 h-3 text-slate-400" />
                Salted SHA-256 PIN verification + assigned branch authorization check.
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading || (accessRole === 'branch_manager' && pinInput.length !== 6)}
              onClick={onConfirmEnter}
              className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm whitespace-nowrap transition"
            >
              <span>{loading ? 'Verifying...' : 'Enter Branch Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PART 7: 5-STEP ADD STAFF & MULTI-BRANCH ASSIGNMENT WIZARD
// ============================================================================

interface AddStaffWizardModalProps {
  isOpen: boolean;
  companyId: string;
  companyName: string;
  branches: BranchRecord[];
  defaultBranchId?: string | 'all';
  existingMember?: CompanyStaffMembership | null;
  onClose: () => void;
  onSaveStaff: (payload: {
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
    role: CompanyStaffRole;
    customRoleName?: string;
    permissions: CompanyPermissionAction[];
    modulePermissions: string[];
    status: 'active' | 'suspended' | 'invited';
  }) => Promise<void>;
}

const STAFF_ROLE_OPTIONS: {
  id: CompanyStaffRole;
  label: string;
  desc: string;
  defaultPerms: CompanyPermissionAction[];
  defaultModules: string[];
}[] = [
  {
    id: 'branch_manager',
    label: 'Branch Manager',
    desc: 'Full operational oversight of assigned branch(es), POS, inventory, staff & reports.',
    defaultPerms: ['view', 'create', 'edit', 'approve', 'print', 'export', 'manage_inventory', 'manage_staff'],
    defaultModules: ['POS Billing', 'Sales', 'Purchases', 'Inventory', 'Customers', 'Suppliers', 'Expenses', 'Reports', 'Staff Management', 'Returns', 'Branch Settings'],
  },
  {
    id: 'branch_supervisor',
    label: 'Branch Supervisor',
    desc: 'Supervises daily billing, stock checks, returns, expenses and shift handovers.',
    defaultPerms: ['view', 'create', 'edit', 'print', 'refund', 'manage_inventory'],
    defaultModules: ['POS Billing', 'Sales', 'Purchases', 'Inventory', 'Customers', 'Expenses', 'Returns'],
  },
  {
    id: 'cashier',
    label: 'Cashier',
    desc: 'Fast counter POS billing, customer receipts, and shift cash collection.',
    defaultPerms: ['view', 'create', 'print'],
    defaultModules: ['POS Billing', 'Sales', 'Customers'],
  },
  {
    id: 'sales_executive',
    label: 'Sales Executive',
    desc: 'Creates sales invoices, quotations, customer follow-ups & collections.',
    defaultPerms: ['view', 'create', 'edit', 'print'],
    defaultModules: ['POS Billing', 'Sales', 'Customers', 'Returns'],
  },
  {
    id: 'inventory_manager',
    label: 'Inventory Manager',
    desc: 'Manages stock adjustments, purchases, low-stock alerts & stock transfers.',
    defaultPerms: ['view', 'create', 'edit', 'print', 'manage_inventory'],
    defaultModules: ['Purchases', 'Inventory', 'Suppliers', 'Reports'],
  },
  {
    id: 'accountant',
    label: 'Accountant',
    desc: 'Handles GST reports, expenses, supplier bills, P&L and financial audit.',
    defaultPerms: ['view', 'create', 'edit', 'export', 'print', 'access_accounting', 'access_gst_reports'],
    defaultModules: ['Sales', 'Purchases', 'Customers', 'Suppliers', 'Expenses', 'Reports', 'Returns'],
  },
  {
    id: 'custom_staff',
    label: 'Custom Role',
    desc: 'Tailor granular module and action permissions for specialized staff.',
    defaultPerms: ['view', 'create'],
    defaultModules: ['POS Billing', 'Sales'],
  },
];

const ALL_MODULE_NAMES = [
  'POS Billing',
  'Sales',
  'Purchases',
  'Inventory',
  'Customers',
  'Suppliers',
  'Expenses',
  'Reports',
  'Staff Management',
  'Returns',
  'Branch Settings',
];

const ALL_ACTION_PERMS: { id: CompanyPermissionAction; label: string }[] = [
  { id: 'view', label: 'View Records' },
  { id: 'create', label: 'Create Entries' },
  { id: 'edit', label: 'Edit Entries' },
  { id: 'delete', label: 'Delete Records' },
  { id: 'approve', label: 'Approve Transfers' },
  { id: 'cancel', label: 'Cancel Invoices' },
  { id: 'refund', label: 'Process Returns / Refunds' },
  { id: 'print', label: 'Print Invoices / Challans' },
  { id: 'export', label: 'Export CSV / Reports' },
  { id: 'manage_inventory', label: 'Adjust Stock Levels' },
  { id: 'manage_staff', label: 'Manage Branch Staff' },
  { id: 'access_accounting', label: 'View Profit & Loss' },
  { id: 'access_gst_reports', label: 'Access GST Reports' },
];

export const AddStaffWizardModal: React.FC<AddStaffWizardModalProps> = ({
  isOpen,
  companyId,
  companyName,
  branches,
  defaultBranchId = 'all',
  existingMember,
  onClose,
  onSaveStaff,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialMode: 'single' | 'multiple' | 'all' =
    existingMember?.branchAssignmentMode ||
    (defaultBranchId === 'all' ? 'all' : 'single');

  const [name, setName] = useState(existingMember?.name || '');
  const [phone, setPhone] = useState(existingMember?.phone || '');
  const [email, setEmail] = useState(existingMember?.email || '');
  const [employeeId, setEmployeeId] = useState(
    existingMember?.employeeId || `EMP-${Math.floor(1000 + Math.random() * 9000)}`
  );

  const [assignmentMode, setAssignmentMode] = useState<'single' | 'multiple' | 'all'>(initialMode);
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>(() => {
    if (existingMember?.assignedBranchIds?.length) return existingMember.assignedBranchIds;
    if (defaultBranchId && defaultBranchId !== 'all') return [defaultBranchId];
    return branches[0] ? [branches[0].branchId] : [];
  });

  const [role, setRole] = useState<CompanyStaffRole>(existingMember?.role || 'cashier');
  const [customRoleName, setCustomRoleName] = useState(existingMember?.customRoleName || '');
  const [permissions, setPermissions] = useState<CompanyPermissionAction[]>(
    existingMember?.permissions || ['view', 'create', 'print']
  );
  const [modulePermissions, setModulePermissions] = useState<string[]>(
    existingMember?.modulePermissions || ['POS Billing', 'Sales', 'Customers']
  );

  if (!isOpen) return null;

  const handleSelectRole = (newRole: CompanyStaffRole) => {
    setRole(newRole);
    const preset = STAFF_ROLE_OPTIONS.find((r) => r.id === newRole);
    if (preset) {
      setPermissions(preset.defaultPerms);
      setModulePermissions(preset.defaultModules);
    }
  };

  const toggleBranchSelection = (branchId: string) => {
    if (assignmentMode === 'single') {
      setSelectedBranchIds([branchId]);
    } else {
      setSelectedBranchIds((prev) =>
        prev.includes(branchId) ? prev.filter((id) => id !== branchId) : [...prev, branchId]
      );
    }
  };

  const toggleActionPerm = (perm: CompanyPermissionAction) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const toggleModulePerm = (mod: string) => {
    setModulePermissions((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (!name.trim()) {
        setError('Please enter staff member full name.');
        return;
      }
      if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
    }
    if (step === 2) {
      if (assignmentMode !== 'all' && selectedBranchIds.length === 0) {
        setError('Please select at least one branch to assign this staff member.');
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1) as 1 | 2 | 3 | 4 | 5);
  };

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const finalBranchIds =
        assignmentMode === 'all' ? branches.map((b) => b.branchId) : selectedBranchIds;
      const primaryBranchId =
        assignmentMode === 'all' ? 'all' : finalBranchIds[0] || 'all';

      await onSaveStaff({
        membershipId: existingMember?.membershipId,
        companyId,
        branchId: primaryBranchId,
        branchAssignmentMode: assignmentMode,
        assignedBranchIds: finalBranchIds,
        employeeId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role,
        customRoleName: role === 'custom_staff' ? customRoleName.trim() || 'Custom Staff' : undefined,
        permissions,
        modulePermissions,
        status: 'active',
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save staff assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepsList = [
    { num: 1, title: 'Personal Details' },
    { num: 2, title: 'Branch Assignment' },
    { num: 3, title: 'Staff Role' },
    { num: 4, title: 'Permissions' },
    { num: 5, title: 'Review & Invite' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="bg-[#1E272E] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0984E3]/20 border border-[#0984E3]/40 flex items-center justify-center">
              <UserPlus className="w-5 h-5 text-[#00CEC9]" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                {existingMember ? 'Edit Staff & Branch Assignment' : 'Add Staff & Branch Assignment'}
              </h3>
              <p className="text-xs text-slate-300">
                {companyName} • Step {step} of 5
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper Bar */}
        <div className="bg-[#F5F6FA] px-6 py-3 border-b border-slate-200 grid grid-cols-5 gap-2">
          {stepsList.map((st) => {
            const isActive = step === st.num;
            const isDone = step > st.num;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => {
                  if (st.num < step) setStep(st.num as 1 | 2 | 3 | 4 | 5);
                }}
                className={`flex items-center gap-2 text-left px-2.5 py-1.5 rounded-lg transition ${
                  isActive
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : isDone
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-white text-[#0984E3]'
                      : isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isDone ? <Check className="w-3 h-3" /> : st.num}
                </span>
                <span className="text-xs font-bold truncate">{st.title}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">Step 1: Personal Details</h4>
                <p className="text-xs text-slate-500">
                  Enter the employee's identity and contact details for login and audit attribution.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Rajesh Sharma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0984E3] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g., 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:border-[#0984E3] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rajesh@company.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0984E3] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Employee ID (Auto-generated)
                  </label>
                  <input
                    type="text"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-mono font-bold text-slate-800 focus:border-[#0984E3] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">Step 2: Branch Assignment</h4>
                <p className="text-xs text-slate-500">
                  Choose whether this employee operates in a single branch, selected branches, or all company branches.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    mode: 'single' as const,
                    title: 'Option A – Single Branch',
                    desc: 'Assign to one specific store or warehouse.',
                  },
                  {
                    mode: 'multiple' as const,
                    title: 'Option B – Multiple Branches',
                    desc: 'Select 2 or more branches under this company.',
                  },
                  {
                    mode: 'all' as const,
                    title: 'Option C – All Branches',
                    desc: 'Authorized across all current & future company branches.',
                  },
                ].map((opt) => (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => {
                      setAssignmentMode(opt.mode);
                      if (opt.mode === 'single' && selectedBranchIds.length > 1) {
                        setSelectedBranchIds([selectedBranchIds[0]]);
                      }
                    }}
                    className={`p-3.5 rounded-xl border text-left transition ${
                      assignmentMode === opt.mode
                        ? 'border-[#0984E3] bg-blue-50/60 ring-2 ring-[#0984E3]/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">{opt.title}</span>
                      {assignmentMode === opt.mode && (
                        <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {assignmentMode === 'all' ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="text-xs text-emerald-900">
                    <p className="font-bold">Company-Wide Access Enabled ({branches.length} Branches)</p>
                    <p className="text-emerald-700 mt-0.5">
                      This employee will have access to all {branches.length} branches under {companyName}.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
                  {branches.map((br) => {
                    const isSelected = selectedBranchIds.includes(br.branchId);
                    return (
                      <button
                        key={br.branchId}
                        type="button"
                        onClick={() => toggleBranchSelection(br.branchId)}
                        className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 ${
                          isSelected
                            ? 'border-[#0984E3] bg-blue-50/40 ring-2 ring-[#0984E3]/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              {br.branchName}
                            </span>
                            {br.isPrimary && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-100 text-[#0984E3] text-[10px] font-bold">
                                Main
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                            {br.branchCode} • {br.address.city}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Manager: <strong className="text-slate-700">{br.management.managerName}</strong>
                          </p>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-[#0984E3] text-white'
                              : 'border border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">Step 3: Select Staff Role</h4>
                <p className="text-xs text-slate-500">
                  Selecting a role pre-populates recommended module and action permissions, which you can customize in Step 4.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STAFF_ROLE_OPTIONS.map((opt) => {
                  const isSelected = role === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectRole(opt.id)}
                      className={`p-3.5 rounded-xl border text-left transition ${
                        isSelected
                          ? 'border-[#0984E3] bg-blue-50/50 ring-2 ring-[#0984E3]/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">{opt.label}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              {role === 'custom_staff' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Custom Role Title
                  </label>
                  <input
                    type="text"
                    value={customRoleName}
                    onChange={(e) => setCustomRoleName(e.target.value)}
                    placeholder="e.g., Dispatch Coordinator"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  Step 4: Module & Action Permissions
                </h4>
                <p className="text-xs text-slate-500">
                  Configure which workspace modules and operational actions this employee is permitted to perform.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Allowed Branch Modules ({modulePermissions.length} Selected)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_MODULE_NAMES.map((mod) => {
                    const checked = modulePermissions.includes(mod);
                    return (
                      <button
                        key={mod}
                        type="button"
                        onClick={() => toggleModulePerm(mod)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition ${
                          checked
                            ? 'border-[#0984E3] bg-blue-50/60 text-[#0984E3]'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{mod}</span>
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Granular Action Controls ({permissions.length} Selected)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_ACTION_PERMS.map((act) => {
                    const checked = permissions.includes(act.id);
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => toggleActionPerm(act.id)}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition ${
                          checked
                            ? 'border-emerald-600 bg-emerald-50/70 text-emerald-900'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{act.label}</span>
                        {checked && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">Step 5: Review & Confirm Assignment</h4>
                <p className="text-xs text-slate-500">
                  Verify employee profile, assigned branch scope, and permissions before activating.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200 space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-400 font-semibold block">Employee Name</span>
                    <span className="font-bold text-slate-900">{name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block">Employee ID</span>
                    <span className="font-mono font-bold text-[#0984E3]">{employeeId}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block">Mobile Number</span>
                    <span className="font-mono font-bold text-slate-800">{phone}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block">Role</span>
                    <span className="font-bold text-slate-900 uppercase">
                      {role === 'custom_staff' ? customRoleName || 'Custom Role' : role.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="text-slate-400 font-semibold block mb-1">Assigned Branches</span>
                  <div className="flex flex-wrap gap-1.5">
                    {assignmentMode === 'all' ? (
                      <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 font-bold">
                        All Company Branches ({branches.length})
                      </span>
                    ) : (
                      selectedBranchIds.map((id) => {
                        const br = branches.find((b) => b.branchId === id);
                        return (
                          <span
                            key={id}
                            className="px-2.5 py-1 rounded-md bg-blue-100 text-[#0984E3] font-bold"
                          >
                            {br?.branchName || id} ({br?.branchCode})
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="text-slate-400 font-semibold block mb-1">
                    Permitted Modules ({modulePermissions.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {modulePermissions.map((m) => (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => (step === 1 ? onClose() : setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5))}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{step === 1 ? 'Cancel' : 'Previous Step'}</span>
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="px-5 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Saving Assignment...' : 'Confirm & Activate Staff'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PART 10: STOCK TRANSFER DETAILS & 7-STAGE RECONCILIATION MODAL
// ============================================================================

interface StockTransferDetailModalProps {
  transfer: StockTransferRecord | null;
  branches: BranchRecord[];
  onClose: () => void;
  onTransitionStatus: (payload: {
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
  }) => Promise<void>;
}

const TRANSFER_LIFECYCLE_STAGES: { status: StockTransferStatus; label: string }[] = [
  { status: 'requested', label: '1. Requested' },
  { status: 'approved', label: '2. Approved' },
  { status: 'dispatched', label: '3. Dispatched' },
  { status: 'in_transit', label: '4. In Transit' },
  { status: 'partially_received', label: '5. Partially Received' },
  { status: 'received', label: '6. Received' },
  { status: 'reconciled', label: '7. Reconciled' },
];

export const StockTransferDetailModal: React.FC<StockTransferDetailModalProps> = ({
  transfer,
  branches,
  onClose,
  onTransitionStatus,
}) => {
  const [vehicleDetails, setVehicleDetails] = useState(transfer?.vehicleDetails || '');
  const [referenceNumber, setReferenceNumber] = useState(transfer?.referenceNumber || '');
  const [reconciliationNote, setReconciliationNote] = useState(transfer?.reconciliationNote || '');
  const [receiptState, setReceiptState] = useState<
    Record<string, { receivedQty: number; damagedQty: number; missingQty: number }>
  >(() => {
    const map: Record<string, { receivedQty: number; damagedQty: number; missingQty: number }> = {};
    if (transfer) {
      for (const item of transfer.items) {
        const base = item.dispatchedQty || item.approvedQty || item.requestedQty;
        map[item.productId] = {
          receivedQty: item.receivedQty > 0 ? item.receivedQty : base,
          damagedQty: item.damagedQty || 0,
          missingQty: item.missingQty || 0,
        };
      }
    }
    return map;
  });
  const [busy, setBusy] = useState(false);

  if (!transfer) return null;

  const sourceBranch = branches.find((b) => b.branchId === transfer.sourceBranchId);
  const destBranch = branches.find((b) => b.branchId === transfer.destinationBranchId);
  const isInterState =
    sourceBranch &&
    destBranch &&
    sourceBranch.address.state.trim().toLowerCase() !==
      destBranch.address.state.trim().toLowerCase();
  const isDifferentGstin =
    sourceBranch &&
    destBranch &&
    sourceBranch.gstDetails.gstin &&
    destBranch.gstDetails.gstin &&
    sourceBranch.gstDetails.gstin !== destBranch.gstDetails.gstin;

  const handleAction = async (targetStatus: StockTransferStatus) => {
    setBusy(true);
    try {
      const itemReceipts = transfer.items.map((it) => {
        const row = receiptState[it.productId] || {
          receivedQty: it.dispatchedQty || it.approvedQty,
          damagedQty: 0,
          missingQty: 0,
        };
        return {
          productId: it.productId,
          receivedQty: row.receivedQty,
          damagedQty: row.damagedQty,
          missingQty: row.missingQty,
        };
      });
      await onTransitionStatus({
        transferId: transfer.transferId,
        targetStatus,
        vehicleDetails: vehicleDetails.trim() || undefined,
        referenceNumber: referenceNumber.trim() || undefined,
        reconciliationNote: reconciliationNote.trim() || undefined,
        itemReceipts,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="bg-[#1E272E] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0984E3]/20 border border-[#0984E3]/40 flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5 text-[#00CEC9]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold font-mono">{transfer.transferNumber}</h3>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-[11px] font-bold uppercase tracking-wider">
                  {transfer.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {transfer.sourceBranchName} → {transfer.destinationBranchName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* 7-Stage Progress Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-7 gap-1.5 bg-[#F5F6FA] p-3 rounded-xl border border-slate-200">
            {TRANSFER_LIFECYCLE_STAGES.map((st) => {
              const isCurrent = transfer.status === st.status;
              const passed = transfer.timeline.some((t) => t.status === st.status);
              return (
                <div
                  key={st.status}
                  className={`px-2.5 py-2 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
                    isCurrent
                      ? 'bg-[#0984E3] text-white shadow-xs'
                      : passed
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'text-slate-400 bg-white border border-slate-100'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{st.label}</span>
                </div>
              );
            })}
          </div>

          {/* GST Compliance Banner for Inter-Branch Transfer */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              isInterState || isDifferentGstin
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-blue-50/70 border-blue-200 text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0 mt-0.5 text-[#0984E3]" />
            <div>
              <p className="font-bold">
                {isInterState || isDifferentGstin
                  ? 'Inter-State / Distinct Person Supply (Section 25(4) CGST Act)'
                  : 'Intra-State Same-GSTIN Stock Transfer'}
              </p>
              <p className="mt-0.5 text-slate-600">
                {isInterState || isDifferentGstin
                  ? 'Branches in different states or under separate GSTINs are treated as distinct persons. A GST Tax Invoice + E-Way Bill (if consignment value > threshold) is required upon dispatch.'
                  : 'Branches share the same state GSTIN. Stock movement is documented via a Delivery Challan without charging output GST.'}
              </p>
            </div>
          </div>

          {/* Dispatch & Transport Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Vehicle / Courier Details
              </label>
              <input
                type="text"
                value={vehicleDetails}
                onChange={(e) => setVehicleDetails(e.target.value)}
                placeholder="e.g., MH-01-AB-1234 / BlueDart"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Challan / E-Way Bill Ref No.
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g., DC-2026-089"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Reconciliation / Receipt Note
              </label>
              <input
                type="text"
                value={reconciliationNote}
                onChange={(e) => setReconciliationNote(e.target.value)}
                placeholder="Notes on damaged or short items"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          {/* Line Items & Reconciliation Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3 text-right">Requested</th>
                  <th className="py-2.5 px-3 text-right">Dispatched</th>
                  <th className="py-2.5 px-3 text-right">Received Qty</th>
                  <th className="py-2.5 px-3 text-right">Damaged</th>
                  <th className="py-2.5 px-3 text-right">Missing</th>
                  <th className="py-2.5 px-3 text-right">Value (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {transfer.items.map((item) => {
                  const row = receiptState[item.productId] || {
                    receivedQty: item.approvedQty,
                    damagedQty: 0,
                    missingQty: 0,
                  };
                  return (
                    <tr key={item.productId} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{item.productName}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {item.sku} • {item.unit}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {item.requestedQty}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0984E3]">
                        {item.dispatchedQty || item.approvedQty}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={item.dispatchedQty || item.approvedQty}
                          value={row.receivedQty}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            setReceiptState((prev) => ({
                              ...prev,
                              [item.productId]: { ...row, receivedQty: val },
                            }));
                          }}
                          className="w-16 px-2 py-1 rounded border border-slate-300 text-right font-mono font-bold"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.damagedQty}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            setReceiptState((prev) => ({
                              ...prev,
                              [item.productId]: { ...row, damagedQty: val },
                            }));
                          }}
                          className="w-14 px-2 py-1 rounded border border-slate-300 text-right font-mono text-amber-700"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.missingQty}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            setReceiptState((prev) => ({
                              ...prev,
                              [item.productId]: { ...row, missingQty: val },
                            }));
                          }}
                          className="w-14 px-2 py-1 rounded border border-slate-300 text-right font-mono text-rose-700"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        ₹{(item.requestedQty * item.unitCost).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Audit Timeline */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Transfer Audit Trail
            </h4>
            <div className="space-y-1.5">
              {transfer.timeline.map((ev, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span className="font-bold uppercase text-slate-800">
                      {ev.status.replace('_', ' ')}
                    </span>
                    <span className="text-slate-600">— {ev.note}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {ev.actor} • {new Date(ev.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            Close
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {transfer.status === 'requested' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('approved')}
                  className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold whitespace-nowrap"
                >
                  Approve Request
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('rejected')}
                  className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold whitespace-nowrap"
                >
                  Reject
                </button>
              </>
            )}

            {(transfer.status === 'requested' || transfer.status === 'approved') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('dispatched')}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Dispatch Stock (Deduct Source)</span>
              </button>
            )}

            {transfer.status === 'dispatched' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction('in_transit')}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap"
              >
                Mark In Transit
              </button>
            )}

            {(transfer.status === 'dispatched' ||
              transfer.status === 'in_transit' ||
              transfer.status === 'partially_received') && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('partially_received')}
                  className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold whitespace-nowrap"
                >
                  Record Partial Receipt
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('received')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
                >
                  Confirm Full Receipt (Add to Destination)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('reconciled')}
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold whitespace-nowrap"
                >
                  Complete & Reconcile Discrepancies
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

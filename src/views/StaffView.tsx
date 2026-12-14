import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldCheck,
  Plus,
  KeyRound,
  Check,
  X,
  Lock,
  Edit2,
  Trash2,
  Users,
  Crown,
  Sliders,
  Search,
  Eye,
  EyeOff,
  LogOut,
  Power,
  AlertTriangle,
  CheckCircle2,
  Phone,
  Mail,
  Clock,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  Staff,
  StaffRole,
  GranularModuleId,
  GranularActionType,
} from '../types';
import {
  ROLE_DEFINITIONS,
  ASSIGNABLE_STAFF_ROLES,
  PERMISSION_MODULES,
  ACTION_LABELS,
  calculateEffectivePermissions,
  getCombinedRoleDefaults,
  getRoleDefaultMatrix,
  computeOverridesFromDesiredMatrix,
  normalizeStaffRoles,
  EffectivePermissionMatrix,
} from '../shared/staffPermissions';
import { formatDate } from '../utils/formatters';
import { playClickSound } from '../utils/motion';

type StaffTab = 'directory' | 'permissions' | 'roles' | 'audit';

const ROLE_BADGE_STYLES: Record<StaffRole, string> = {
  owner:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  manager:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  accountant:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  inventory_manager:
    'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
  cashier:
    'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
};

const SHORT_ROLE_DESCRIPTIONS: Record<Exclude<StaffRole, 'owner'>, string> = {
  manager: 'Daily POS, sales, purchases, customers, inventory & operational reports.',
  accountant: 'Invoices, purchases, khata, expenses, GST reports & financial exports.',
  inventory_manager: 'Products, stock levels, low-stock alerts, purchases & suppliers.',
  cashier: 'Fast POS billing, customer selection, invoice creation & receipt printing.',
};

export const StaffView: React.FC = () => {
  const {
    staff,
    currentStaff,
    setCurrentStaff,
    isCurrentStaffOwner,
    hasPermission,
    staffAuditLogs,
    business,
    setActiveView,
    createStaffWithCredentials,
    updateStaffRolesAndPermissions,
    toggleStaffActiveStatus,
    resetStaffPasswordByOwner,
    revokeStaffActiveSessions,
    removeStaffMemberAccess,
    transferBusinessOwnership,
    tenantRoleTemplates,
    updateTenantRoleTemplate,
    resetTenantRoleTemplate,
    branches,
    activeBranch,
  } = useShop();

  const canManageStaff = isCurrentStaffOwner || hasPermission('staff', 'manage');

  // Navigation Tab
  const [activeTab, setActiveTab] = useState<StaffTab>('directory');

  // Directory Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');

  // Compact Row Action Dropdown State
  const [openMenuStaffId, setOpenMenuStaffId] = useState<string | null>(null);

  // Selected Staff for Permission Management
  const [selectedPermStaffId, setSelectedPermStaffId] = useState<string>(
    () => staff.find((s) => !s.isOwner)?.id || staff[0]?.id || ''
  );
  const selectedPermStaff = useMemo(
    () => staff.find((s) => s.id === selectedPermStaffId) || staff[0],
    [staff, selectedPermStaffId]
  );

  // Working state inside Granular Permission Management
  const [workingRoles, setWorkingRoles] = useState<StaffRole[]>(['cashier']);
  const [workingMatrix, setWorkingMatrix] = useState<EffectivePermissionMatrix>(() =>
    calculateEffectivePermissions(['cashier'], {}, false, tenantRoleTemplates)
  );
  const [hasUnsavedMatrixChanges, setHasUnsavedMatrixChanges] = useState(false);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [matrixCategoryFilter, setMatrixCategoryFilter] = useState<string>('all');
  const [selectedTemplateRole, setSelectedTemplateRole] = useState<StaffRole>('manager');
  const [editableRoleMatrix, setEditableRoleMatrix] = useState<EffectivePermissionMatrix>(() =>
    getRoleDefaultMatrix('manager', tenantRoleTemplates)
  );
  const [hasUnsavedRoleTemplateChanges, setHasUnsavedRoleTemplateChanges] = useState(false);
  const [savingRoleTemplate, setSavingRoleTemplate] = useState(false);
  const [roleTemplateSavedBanner, setRoleTemplateSavedBanner] = useState<string | null>(null);
  const [roleTemplateModuleFilter, setRoleTemplateModuleFilter] = useState<
    'all' | 'sales' | 'inventory' | 'gst_finance' | 'admin'
  >('all');

  useEffect(() => {
    setEditableRoleMatrix(getRoleDefaultMatrix(selectedTemplateRole, tenantRoleTemplates));
    setHasUnsavedRoleTemplateChanges(false);
  }, [selectedTemplateRole, tenantRoleTemplates]);

  useEffect(() => {
    if (!selectedPermStaff) return;
    const roles = normalizeStaffRoles(
      selectedPermStaff.role,
      selectedPermStaff.roles,
      selectedPermStaff.isOwner
    );
    setWorkingRoles(roles);
    setWorkingMatrix(
      calculateEffectivePermissions(
        roles,
        selectedPermStaff.permissionOverrides,
        selectedPermStaff.isOwner,
        tenantRoleTemplates
      )
    );
    setHasUnsavedMatrixChanges(false);
  }, [selectedPermStaff, tenantRoleTemplates]);

  // =========================================================================
  // ADD STAFF — SIMPLE SINGLE-FORM MODAL STATE
  // =========================================================================
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCountryCode, setNewCountryCode] = useState('+91');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newConfirmPassword, setNewConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRoles, setNewRoles] = useState<StaffRole[]>(['cashier']);
  const [newBranchAssignmentMode, setNewBranchAssignmentMode] = useState<'single' | 'multiple' | 'all'>('single');
  const [newAssignedBranchIds, setNewAssignedBranchIds] = useState<string[]>([
    activeBranch?.branchId || 'br_01_main',
  ]);
  const [newMustChangePassword, setNewMustChangePassword] = useState(true);
  const [showCreatePermissionsReview, setShowCreatePermissionsReview] = useState(false);
  const [newCustomMatrix, setNewCustomMatrix] = useState<EffectivePermissionMatrix>(() =>
    calculateEffectivePermissions(['cashier'], {}, false)
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createdStaffSuccess, setCreatedStaffSuccess] = useState<Staff | null>(null);

  // =========================================================================
  // OWNER ACTION MODALS (View/Edit Profile, Reset Password, Remove, Ownership)
  // =========================================================================
  const [viewingProfileStaff, setViewingProfileStaff] = useState<Staff | null>(null);
  const [editingStaffModal, setEditingStaffModal] = useState<Staff | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editRoles, setEditRoles] = useState<StaffRole[]>(['cashier']);
  const [editBranchAssignmentMode, setEditBranchAssignmentMode] = useState<'single' | 'multiple' | 'all'>('single');
  const [editAssignedBranchIds, setEditAssignedBranchIds] = useState<string[]>(['br_01_main']);
  const [editModalError, setEditModalError] = useState<string | null>(null);

  const [resetPasswordTarget, setResetPasswordTarget] = useState<Staff | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');
  const [resetRequireChange, setResetRequireChange] = useState(true);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);

  const [removeStaffTarget, setRemoveStaffTarget] = useState<Staff | null>(null);
  const [ownershipTransferTarget, setOwnershipTransferTarget] = useState<Staff | null>(null);
  const [ownershipConfirmPhrase, setOwnershipConfirmPhrase] = useState('');
  const [ownershipError, setOwnershipError] = useState<string | null>(null);

  // Audit Log Filter
  const [auditSearch, setAuditSearch] = useState('');

  // =========================================================================
  // COMPUTED METRICS (TOP SECTION — STAFF OVERVIEW)
  // =========================================================================
  const activeDirectoryMembers = useMemo(
    () => staff.filter((s) => !s.removedAt),
    [staff]
  );

  const staffOverviewMetrics = useMemo(() => {
    const nonOwnerMembers = activeDirectoryMembers.filter(
      (s) => !s.isOwner && s.role !== 'owner'
    );
    const totalStaff = nonOwnerMembers.length;
    const activeStaffCount = nonOwnerMembers.filter((s) => s.active).length;
    const inactiveStaffCount = nonOwnerMembers.filter((s) => !s.active).length;

    const planId = String(business.plan || 'starter');
    const includedStaffLimit =
      planId === 'business' || planId === 'enterprise'
        ? 9
        : planId === 'professional' || planId === 'pro'
        ? 2
        : 0;
    const addOnStaffSlots =
      business.additionalStaffSeats ?? business.additionalPaidStaffCount ?? 0;
    const totalAllowedSlots = includedStaffLimit + addOnStaffSlots;
    const availableStaffSlots = Math.max(0, totalAllowedSlots - totalStaff);

    return {
      totalStaff,
      activeStaffCount,
      inactiveStaffCount,
      includedStaffLimit,
      addOnStaffSlots,
      totalAllowedSlots,
      availableStaffSlots,
    };
  }, [activeDirectoryMembers, business]);

  const filteredStaff = useMemo(() => {
    return activeDirectoryMembers.filter((member) => {
      const roles = normalizeStaffRoles(member.role, member.roles, member.isOwner);
      if (roleFilter !== 'all' && !roles.includes(roleFilter)) return false;
      if (statusFilter === 'active' && !member.active) return false;
      if (statusFilter === 'inactive' && member.active) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          member.name.toLowerCase().includes(q) ||
          member.phone.toLowerCase().includes(q) ||
          (member.email || '').toLowerCase().includes(q) ||
          (member.designation || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeDirectoryMembers, roleFilter, statusFilter, searchQuery]);

  const filteredAuditLogs = useMemo(() => {
    if (!auditSearch.trim()) return staffAuditLogs;
    const q = auditSearch.toLowerCase();
    return staffAuditLogs.filter(
      (entry) =>
        entry.action.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        (entry.targetStaffName || '').toLowerCase().includes(q)
    );
  }, [staffAuditLogs, auditSearch]);

  // =========================================================================
  // ADD STAFF HANDLERS
  // =========================================================================
  const handleOpenAddStaff = () => {
    playClickSound();
    setNewName('');
    setNewCountryCode('+91');
    setNewPhone('');
    setNewEmail('');
    setNewDesignation('');
    setNewPassword('');
    setNewConfirmPassword('');
    setNewRoles(['cashier']);
    setNewBranchAssignmentMode('single');
    setNewAssignedBranchIds([activeBranch?.branchId || branches[0]?.branchId || 'br_01_main']);
    setNewMustChangePassword(true);
    setShowCreatePermissionsReview(false);
    setNewCustomMatrix(calculateEffectivePermissions(['cashier'], {}, false, tenantRoleTemplates));
    setCreateError(null);
    setCreatedStaffSuccess(null);
    setIsAddStaffOpen(true);
  };

  const toggleCreateRole = (r: StaffRole) => {
    if (r === 'owner') return; // Never allow assigning Owner during normal staff creation
    setNewRoles((prev) => {
      const exists = prev.includes(r);
      const next = exists ? prev.filter((item) => item !== r) : [...prev, r];
      const safeNext: StaffRole[] = next.length > 0 ? next : ['cashier'];
      setNewCustomMatrix(calculateEffectivePermissions(safeNext, {}, false, tenantRoleTemplates));
      return safeNext;
    });
  };

  const toggleCreatePermissionCell = (modId: GranularModuleId, action: GranularActionType) => {
    setNewCustomMatrix((prev: EffectivePermissionMatrix) => {
      const nextMod = { ...prev[modId], [action]: !prev[modId]?.[action] };
      if (action !== 'view' && nextMod[action]) {
        nextMod.view = true;
      }
      if (action === 'view' && !nextMod.view) {
        Object.keys(nextMod).forEach((k) => {
          nextMod[k as GranularActionType] = false;
        });
      }
      return { ...prev, [modId]: nextMod };
    });
  };

  const handleCreateStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!newName.trim()) {
      setCreateError('Please enter staff member’s full name.');
      return;
    }
    const digits = newPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setCreateError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (
      activeDirectoryMembers.some(
        (s) => s.phone.replace(/\D/g, '').slice(-10) === digits.slice(-10)
      )
    ) {
      setCreateError('This phone number is already registered to another team member.');
      return;
    }
    if (newPassword.length < 6) {
      setCreateError('Temporary password must be at least 6 characters.');
      return;
    }
    if (newPassword !== newConfirmPassword) {
      setCreateError('Temporary password and confirm password do not match.');
      return;
    }
    if (newRoles.length === 0) {
      setCreateError('Select at least one role.');
      return;
    }

    const effectiveBranchIds =
      newBranchAssignmentMode === 'all'
        ? branches.map((b) => b.branchId)
        : newAssignedBranchIds.filter((id) => branches.some((b) => b.branchId === id));

    if (effectiveBranchIds.length === 0) {
      setCreateError(
        'Mandatory Branch Assignment: Please select at least one branch in "In Which Branch Will This Staff Member Work?".'
      );
      return;
    }

    const assignedBranchObjs = branches.filter((b) => effectiveBranchIds.includes(b.branchId));

    setCreateSubmitting(true);
    try {
      const computedOverrides = computeOverridesFromDesiredMatrix(
        newRoles,
        newCustomMatrix,
        tenantRoleTemplates
      );
      const res = await createStaffWithCredentials({
        name: newName.trim(),
        phone: digits.slice(-10),
        countryCode: newCountryCode,
        email: newEmail.trim() || undefined,
        password: newPassword,
        roles: newRoles,
        designation:
          newDesignation.trim() ||
          newRoles.map((r) => ROLE_DEFINITIONS[r].name).join(' & '),
        permissionOverrides: computedOverrides,
        mustChangePassword: newMustChangePassword,
        assignedBranchIds: assignedBranchObjs.map((b) => b.branchId),
        assignedBranchCodes: assignedBranchObjs.map((b) => b.branchCode),
        assignedBranchNames: assignedBranchObjs.map((b) => b.branchName),
        branchAssignmentMode: newBranchAssignmentMode,
      });

      if (!res.success || !res.staff) {
        setCreateError(res.error || 'Failed to create staff member.');
        return;
      }

      setNewPassword('');
      setNewConfirmPassword('');
      setCreatedStaffSuccess(res.staff);
    } finally {
      setCreateSubmitting(false);
    }
  };

  // =========================================================================
  // PERMISSION MANAGEMENT HANDLERS
  // =========================================================================
  const handleToggleWorkingRole = (roleId: StaffRole) => {
    if (!selectedPermStaff || selectedPermStaff.isOwner || roleId === 'owner') return;
    setWorkingRoles((prev) => {
      const exists = prev.includes(roleId);
      const next = exists ? prev.filter((r) => r !== roleId) : [...prev, roleId];
      const safeNext: StaffRole[] = next.length > 0 ? next : ['cashier'];
      setWorkingMatrix(
        calculateEffectivePermissions(
          safeNext,
          selectedPermStaff.permissionOverrides,
          false,
          tenantRoleTemplates
        )
      );
      setHasUnsavedMatrixChanges(true);
      return safeNext;
    });
  };

  const handleToggleMatrixCell = (
    moduleId: GranularModuleId,
    action: GranularActionType
  ) => {
    if (!selectedPermStaff || selectedPermStaff.isOwner || !canManageStaff) return;
    setWorkingMatrix((prev: EffectivePermissionMatrix) => {
      const nextMod = { ...prev[moduleId], [action]: !prev[moduleId]?.[action] };
      if (action !== 'view' && nextMod[action]) {
        nextMod.view = true;
      }
      if (action === 'view' && !nextMod.view) {
        Object.keys(nextMod).forEach((k) => {
          nextMod[k as GranularActionType] = false;
        });
      }
      return { ...prev, [moduleId]: nextMod };
    });
    setHasUnsavedMatrixChanges(true);
  };

  const handleSaveMatrixChanges = async () => {
    if (!selectedPermStaff || selectedPermStaff.isOwner || !canManageStaff) return;
    setSavingMatrix(true);
    try {
      const newOverrides = computeOverridesFromDesiredMatrix(
        workingRoles,
        workingMatrix,
        tenantRoleTemplates
      );
      await updateStaffRolesAndPermissions(selectedPermStaff.id, {
        roles: workingRoles,
        permissionOverrides: newOverrides,
      });
      setHasUnsavedMatrixChanges(false);
    } finally {
      setSavingMatrix(false);
    }
  };

  const handleResetToRoleDefaults = () => {
    if (!selectedPermStaff || selectedPermStaff.isOwner) return;
    setWorkingMatrix(calculateEffectivePermissions(workingRoles, {}, false, tenantRoleTemplates));
    setHasUnsavedMatrixChanges(true);
  };

  // =========================================================================
  // TENANT ROLE TEMPLATE CUSTOMIZATION HANDLERS (TAB 3)
  // =========================================================================
  const handleToggleRoleTemplateAction = (
    moduleId: GranularModuleId,
    action: GranularActionType
  ) => {
    if (!isCurrentStaffOwner || selectedTemplateRole === 'owner') return;
    playClickSound();
    setEditableRoleMatrix((prev: EffectivePermissionMatrix) => {
      const nextMod = { ...prev[moduleId], [action]: !prev[moduleId]?.[action] };
      if (action !== 'view' && nextMod[action]) {
        nextMod.view = true;
      }
      if (action === 'view' && !nextMod.view) {
        Object.keys(nextMod).forEach((k) => {
          nextMod[k as GranularActionType] = false;
        });
      }
      return { ...prev, [moduleId]: nextMod };
    });
    setHasUnsavedRoleTemplateChanges(true);
    setRoleTemplateSavedBanner(null);
  };

  const handleSaveTenantRoleTemplate = async () => {
    if (!isCurrentStaffOwner || selectedTemplateRole === 'owner') return;
    setSavingRoleTemplate(true);
    try {
      const res = await updateTenantRoleTemplate(selectedTemplateRole, editableRoleMatrix);
      if (res.success) {
        setHasUnsavedRoleTemplateChanges(false);
        setRoleTemplateSavedBanner(
          `Saved tenant role permissions for ${ROLE_DEFINITIONS[selectedTemplateRole]?.name} in ${business.name}.`
        );
        setTimeout(() => setRoleTemplateSavedBanner(null), 5000);
      }
    } finally {
      setSavingRoleTemplate(false);
    }
  };

  const handleResetTenantRoleTemplate = async (resetAll = false) => {
    if (!isCurrentStaffOwner) return;
    setSavingRoleTemplate(true);
    try {
      const res = await resetTenantRoleTemplate(resetAll ? undefined : selectedTemplateRole);
      if (res.success) {
        setHasUnsavedRoleTemplateChanges(false);
        setRoleTemplateSavedBanner(
          resetAll
            ? 'Restored all tenant role templates (Manager, Cashier, Inventory Manager, Accountant) to factory defaults.'
            : `Restored ${ROLE_DEFINITIONS[selectedTemplateRole]?.name} role template to factory defaults.`
        );
        setTimeout(() => setRoleTemplateSavedBanner(null), 5000);
      }
    } finally {
      setSavingRoleTemplate(false);
    }
  };

  // =========================================================================
  // EDIT / RESET PASSWORD / OWNERSHIP HANDLERS
  // =========================================================================
  const handleOpenEditStaff = (member: Staff) => {
    setOpenMenuStaffId(null);
    setEditingStaffModal(member);
    setEditName(member.name);
    setEditPhone(member.phone);
    setEditEmail(member.email || '');
    setEditDesignation(member.designation || '');
    setEditNotes(member.notes || '');
    setEditRoles(
      normalizeStaffRoles(member.role, member.roles, member.isOwner).filter(
        (r) => r !== 'owner'
      )
    );
    const existingBranchIds =
      Array.isArray(member.assignedBranchIds) && member.assignedBranchIds.length > 0
        ? member.assignedBranchIds
        : [activeBranch?.branchId || branches[0]?.branchId || 'br_01_main'];
    setEditBranchAssignmentMode(
      member.isOwner
        ? 'all'
        : member.branchAssignmentMode ||
            (existingBranchIds.length > 1 ? 'multiple' : 'single')
    );
    setEditAssignedBranchIds(existingBranchIds);
    setEditModalError(null);
  };

  const handleSaveEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaffModal) return;
    setEditModalError(null);
    if (!editName.trim()) {
      setEditModalError('Name is required.');
      return;
    }
    const digits = editPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setEditModalError('Valid 10-digit mobile number is required.');
      return;
    }

    const effectiveBranchIds =
      editingStaffModal.isOwner || editBranchAssignmentMode === 'all'
        ? branches.map((b) => b.branchId)
        : editAssignedBranchIds.filter((id) => branches.some((b) => b.branchId === id));

    if (effectiveBranchIds.length === 0) {
      setEditModalError(
        'Mandatory Branch Assignment: Please select at least one branch in "In Which Branch Will This Staff Member Work?".'
      );
      return;
    }

    const assignedBranchObjs = branches.filter((b) => effectiveBranchIds.includes(b.branchId));

    const rolesToSave: StaffRole[] = editingStaffModal.isOwner
      ? ['owner']
      : editRoles.length > 0
      ? editRoles
      : ['cashier'];

    const res = await updateStaffRolesAndPermissions(editingStaffModal.id, {
      name: editName.trim(),
      phone: digits.slice(-10),
      email: editEmail.trim() || undefined,
      designation: editDesignation.trim() || undefined,
      notes: editNotes.trim() || undefined,
      roles: rolesToSave,
      permissionOverrides: editingStaffModal.permissionOverrides || {},
      assignedBranchIds: assignedBranchObjs.map((b) => b.branchId),
      assignedBranchCodes: assignedBranchObjs.map((b) => b.branchCode),
      assignedBranchNames: assignedBranchObjs.map((b) => b.branchName),
      branchAssignmentMode: editingStaffModal.isOwner ? 'all' : editBranchAssignmentMode,
    });

    if (!res.success) {
      setEditModalError(res.error || 'Could not update staff details.');
      return;
    }
    setEditingStaffModal(null);
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordTarget) return;
    setResetPasswordError(null);
    if (resetPasswordVal.length < 6) {
      setResetPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (resetPasswordVal !== resetPasswordConfirm) {
      setResetPasswordError('Passwords do not match.');
      return;
    }
    const res = await resetStaffPasswordByOwner(
      resetPasswordTarget.id,
      resetPasswordVal,
      resetRequireChange
    );
    if (!res.success) {
      setResetPasswordError(res.error || 'Failed to reset password.');
      return;
    }
    setResetPasswordVal('');
    setResetPasswordConfirm('');
    setResetPasswordTarget(null);
  };

  const handleConfirmOwnershipTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownershipTransferTarget) return;
    setOwnershipError(null);
    const res = await transferBusinessOwnership(
      ownershipTransferTarget.id,
      ownershipConfirmPhrase
    );
    if (!res.success) {
      setOwnershipError(res.error || 'Ownership transfer failed.');
      return;
    }
    setOwnershipConfirmPhrase('');
    setOwnershipTransferTarget(null);
  };

  const combinedRoleDefaultsForSelected = useMemo(
    () => getCombinedRoleDefaults(workingRoles, tenantRoleTemplates),
    [workingRoles, tenantRoleTemplates]
  );

  // Compute override summary counts for selected staff
  const overrideStatsForSelected = useMemo(() => {
    if (!selectedPermStaff || selectedPermStaff.isOwner) {
      return { defaultCount: 74, extraGranted: 0, restricted: 0, effectiveCount: 74 };
    }
    let defaultCount = 0;
    let extraGranted = 0;
    let restricted = 0;
    let effectiveCount = 0;

    PERMISSION_MODULES.forEach((mod) => {
      mod.applicableActions.forEach((act) => {
        const defVal = !!combinedRoleDefaultsForSelected[mod.id]?.[act];
        const effVal = !!workingMatrix[mod.id]?.[act];
        if (defVal) defaultCount++;
        if (effVal) effectiveCount++;
        if (!defVal && effVal) extraGranted++;
        if (defVal && !effVal) restricted++;
      });
    });

    return { defaultCount, extraGranted, restricted, effectiveCount };
  }, [selectedPermStaff, combinedRoleDefaultsForSelected, workingMatrix]);

  const handleSimulateRoleQuickSwitch = (roleId: StaffRole) => {
    playClickSound();
    const matchingStaff = activeDirectoryMembers.find(
      (s) =>
        s.active &&
        (roleId === 'owner'
          ? s.isOwner || s.role === 'owner'
          : s.role === roleId || (Array.isArray(s.roles) && s.roles.includes(roleId)))
    );
    if (matchingStaff) {
      setCurrentStaff(matchingStaff);
      return;
    }
    // Create a synthetic preview profile for that role if no staff member currently holds it
    const simMatrix = calculateEffectivePermissions([roleId], {}, roleId === 'owner', tenantRoleTemplates);
    setCurrentStaff({
      id: `sim_${roleId}`,
      businessId: business.id,
      name: `Demo ${ROLE_DEFINITIONS[roleId]?.name || roleId}`,
      email: `${roleId}@vyaparrise.demo`,
      phone: '9800000000',
      role: roleId,
      roles: [roleId],
      isOwner: roleId === 'owner',
      pin: '****',
      active: true,
      permissionOverrides: {},
      permissions: {
        viewSales: simMatrix.dashboard.view || simMatrix.billing.view,
        createInvoice: simMatrix.billing.create,
        editInvoice: simMatrix.invoices.edit,
        cancelInvoice: simMatrix.invoices.cancel,
        viewProfit: simMatrix.reports.view,
        viewGst: simMatrix.gst.view,
        manageInventory: simMatrix.inventory.edit || simMatrix.inventory.create,
        manageCustomers: simMatrix.customers.view,
        manageSuppliers: simMatrix.suppliers.view,
        manageExpenses: simMatrix.expenses.view,
        manageSettings: simMatrix.settings.edit,
        applyDiscount: simMatrix.billing.create,
        maxDiscountPercent: simMatrix.billing.approve ? 50 : 15,
        maxDiscountFixed: simMatrix.billing.approve ? 10000 : 1000,
        requireDiscountApproval: !simMatrix.billing.approve,
      },
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="vy-view-container space-y-4">
      {/* ===================================================================== */}
      {/* HEADER: STAFF & ROLES                                                 */}
      {/* ===================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
              Role-Based Access Control (RBAC) &amp; Team Management
            </h1>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] dark:text-[#74B9FF] border border-blue-200 dark:border-blue-800">
              <ShieldCheck className="w-3 h-3" />
              {currentStaff.isOwner ? 'Owner Access' : ROLE_DEFINITIONS[currentStaff.role]?.name}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              Tenant ID: {business.id}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configure tenant-scoped roles (Owner, Manager, Cashier, Inventory Manager, Accountant) and granular permissions for Sales, Inventory, and GST Reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Role Preview Switcher for Testing / Verification */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs">
            <span className="text-[11px] font-semibold text-slate-500">Active Session:</span>
            <select
              value={currentStaff.id}
              onChange={(e) => {
                const found = activeDirectoryMembers.find((s) => s.id === e.target.value);
                if (found) setCurrentStaff(found);
              }}
              className="bg-transparent font-bold text-slate-800 dark:text-white outline-none cursor-pointer text-xs"
            >
              {activeDirectoryMembers
                .filter((s) => s.active)
                .map((s) => (
                  <option key={s.id} value={s.id} className="bg-white dark:bg-slate-900">
                    {s.name} ({s.isOwner ? 'Owner' : ROLE_DEFINITIONS[s.role]?.name})
                  </option>
                ))}
            </select>
          </div>

          {canManageStaff && (
            <button
              type="button"
              onClick={handleOpenAddStaff}
              className="h-8 px-3.5 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Staff</span>
            </button>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* INTERACTIVE ROLE SIMULATOR & LIVE MODULE ACCESS VERIFIER BAR          */}
      {/* ===================================================================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0984E3]" />
            Test Role Access as:
          </span>
          {(['owner', 'manager', 'cashier', 'accountant', 'inventory_manager'] as StaffRole[]).map(
            (r) => {
              const isCurrentRole =
                (r === 'owner' && isCurrentStaffOwner) ||
                (!isCurrentStaffOwner &&
                  (currentStaff.role === r ||
                    (Array.isArray(currentStaff.roles) && currentStaff.roles.includes(r))));
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleSimulateRoleQuickSwitch(r)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                    isCurrentRole
                      ? 'bg-[#0984E3] text-white border-[#0984E3] shadow-2xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {r === 'owner' && <Crown className="w-3 h-3 text-amber-300" />}
                  <span>{ROLE_DEFINITIONS[r]?.name}</span>
                </button>
              );
            }
          )}
        </div>

        {/* Live Module Access Pills for Current Active Role */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-bold text-slate-500 mr-1">Active Module Permissions:</span>
          {[
            { label: 'Sales & POS', allowed: hasPermission('billing', 'view') || hasPermission('invoices', 'view') },
            { label: 'Inventory & Stock', allowed: hasPermission('inventory', 'view') },
            { label: 'GST Reports', allowed: hasPermission('gst', 'view') },
            { label: 'P&L Reports', allowed: hasPermission('reports', 'view') },
            { label: 'Settings', allowed: hasPermission('settings', 'edit') },
          ].map((pill) => (
            <span
              key={pill.label}
              className={`px-2 py-0.5 rounded-md font-bold border inline-flex items-center gap-1 ${
                pill.allowed
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
              }`}
            >
              {pill.allowed ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              <span>{pill.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TOP SECTION — COMPACT STAFF OVERVIEW CARDS                            */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Total Staff
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
              {staffOverviewMetrics.totalStaff}
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">+ 1 Owner</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Active Staff
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
              {staffOverviewMetrics.activeStaffCount}
            </span>
            <span className="text-[10px] text-emerald-600 font-semibold">Can Login</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Inactive Staff
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-extrabold font-mono text-slate-700 dark:text-slate-300">
              {staffOverviewMetrics.inactiveStaffCount}
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">Paused</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Available Staff Slots
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span
              className={`text-lg font-extrabold font-mono ${
                staffOverviewMetrics.availableStaffSlots > 0
                  ? 'text-[#0984E3]'
                  : 'text-amber-600'
              }`}
            >
              {staffOverviewMetrics.availableStaffSlots}
            </span>
            {staffOverviewMetrics.availableStaffSlots === 0 && (
              <button
                type="button"
                onClick={() => setActiveView('addons')}
                className="text-[10px] font-bold text-[#0984E3] hover:underline cursor-pointer"
              >
                + Buy Slot
              </button>
            )}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Plan Included Staff Limit
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
              {staffOverviewMetrics.includedStaffLimit}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {staffOverviewMetrics.addOnStaffSlots > 0
                ? `+${staffOverviewMetrics.addOnStaffSlots} Add-on`
                : 'Base Plan'}
            </span>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* COMPACT TABS: STAFF DIRECTORY | PERMISSION MANAGEMENT | AUDIT LOG     */}
      {/* ===================================================================== */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1">
          {[
            { id: 'directory', label: 'Staff List', icon: Users },
            { id: 'permissions', label: 'Permission Management', icon: Sliders },
            { id: 'roles', label: 'Default Roles & RBAC Matrix', icon: Crown },
            { id: 'audit', label: `Security Audit (${staffAuditLogs.length})`, icon: ShieldCheck },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  setActiveTab(t.id as StaffTab);
                }}
                className={`px-3.5 py-2 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'border-[#0984E3] text-[#0984E3] dark:text-[#74B9FF]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: COMPACT STAFF TABLE / LIST                                     */}
      {/* ===================================================================== */}
      {activeTab === 'directory' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden">
          {/* Search & Status / Role Filter Bar */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by staff name or phone number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'active', 'inactive'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-bold capitalize transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#0984E3] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | StaffRole)}
                className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value="all">All Roles</option>
                <option value="owner">Owner</option>
                <option value="manager">Manager</option>
                <option value="accountant">Accountant</option>
                <option value="inventory_manager">Inventory Manager</option>
                <option value="cashier">Cashier</option>
              </select>
            </div>
          </div>

          {/* Compact Staff Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                  <th className="py-2.5 px-3.5">Staff Name</th>
                  <th className="py-2.5 px-3.5">Phone Number</th>
                  <th className="py-2.5 px-3.5">Assigned Branch(es)</th>
                  <th className="py-2.5 px-3.5">Assigned Roles</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5">Last Login</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredStaff.map((member) => {
                  const memberRoles = normalizeStaffRoles(
                    member.role,
                    member.roles,
                    member.isOwner
                  );
                  const hasOverrides =
                    !member.isOwner &&
                    member.permissionOverrides &&
                    Object.keys(member.permissionOverrides).length > 0;

                  return (
                    <tr
                      key={member.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                              member.isOwner
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-blue-50 text-[#0984E3] dark:bg-blue-950/50 dark:text-[#74B9FF]'
                            }`}
                          >
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span>{member.name}</span>
                              {member.isOwner && (
                                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {member.designation || ROLE_DEFINITIONS[member.role]?.name}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-3.5 font-mono text-slate-700 dark:text-slate-300">
                        <div>
                          {member.countryCode || '+91'} {member.phone}
                        </div>
                        {member.email && (
                          <div className="text-[10px] text-slate-400 font-sans truncate max-w-[160px]">
                            {member.email}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3.5">
                        {member.isOwner || member.branchAssignmentMode === 'all' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-[10px] font-bold">
                            All Company Branches ({branches.length})
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1">
                            {(member.assignedBranchIds && member.assignedBranchIds.length > 0
                              ? member.assignedBranchIds
                              : ['br_01_main']
                            ).map((bId, idx) => {
                              const bObj = branches.find((b) => b.branchId === bId);
                              const code =
                                bObj?.branchCode ||
                                member.assignedBranchCodes?.[idx] ||
                                'KAN-001';
                              const name =
                                bObj?.branchName ||
                                member.assignedBranchNames?.[idx] ||
                                'Kanpur Main';
                              return (
                                <span
                                  key={bId}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[10px] font-bold"
                                >
                                  <span className="font-mono">{code}</span>
                                  <span>– {name}</span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {memberRoles.map((r) => (
                            <span
                              key={r}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${ROLE_BADGE_STYLES[r]}`}
                            >
                              {ROLE_DEFINITIONS[r]?.name || r}
                            </span>
                          ))}
                          {hasOverrides && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                              Custom Overrides
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3.5">
                        {member.active ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            Inactive
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3.5 text-[11px] text-slate-500">
                        {member.lastLoginAt ? formatDate(member.lastLoginAt) : 'Never logged in'}
                      </td>

                      <td className="py-2.5 px-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1 relative">
                          {/* Quick Direct Buttons */}
                          {!member.isOwner && canManageStaff && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPermStaffId(member.id);
                                setActiveTab('permissions');
                              }}
                              className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#0984E3] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:text-[#0984E3] transition cursor-pointer"
                              title="Manage Permissions"
                            >
                              Permissions
                            </button>
                          )}

                          {/* Compact Action Menu Trigger */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuStaffId(
                                  openMenuStaffId === member.id ? null : member.id
                                )
                              }
                              className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                              title="More Actions"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openMenuStaffId === member.id && (
                              <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1 z-30 text-left text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuStaffId(null);
                                    setViewingProfileStaff(member);
                                  }}
                                  className="w-full px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                                  <span>View Profile</span>
                                </button>

                                {canManageStaff && (!member.isOwner || isCurrentStaffOwner) && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditStaff(member)}
                                    className="w-full px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Edit Details &amp; Roles</span>
                                  </button>
                                )}

                                {!member.isOwner && canManageStaff && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuStaffId(null);
                                        setSelectedPermStaffId(member.id);
                                        setActiveTab('permissions');
                                      }}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                                    >
                                      <Sliders className="w-3.5 h-3.5 text-[#0984E3]" />
                                      <span>Manage Permissions</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuStaffId(null);
                                        setResetPasswordTarget(member);
                                        setResetPasswordVal('');
                                        setResetPasswordConfirm('');
                                        setResetPasswordError(null);
                                      }}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                                    >
                                      <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                                      <span>Reset Password</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuStaffId(null);
                                        toggleStaffActiveStatus(member.id, !member.active);
                                      }}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                                    >
                                      <Power className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>
                                        {member.active ? 'Deactivate Staff' : 'Activate Staff'}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuStaffId(null);
                                        revokeStaffActiveSessions(member.id);
                                      }}
                                      className="w-full px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                                    >
                                      <LogOut className="w-3.5 h-3.5 text-slate-400" />
                                      <span>Force Logout</span>
                                    </button>

                                    {isCurrentStaffOwner && member.active && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenMenuStaffId(null);
                                          setOwnershipTransferTarget(member);
                                          setOwnershipConfirmPhrase('');
                                          setOwnershipError(null);
                                        }}
                                        className="w-full px-3 py-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-2 text-amber-700 dark:text-amber-300 cursor-pointer"
                                      >
                                        <Crown className="w-3.5 h-3.5" />
                                        <span>Transfer Ownership</span>
                                      </button>
                                    )}

                                    <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuStaffId(null);
                                        setRemoveStaffTarget(member);
                                      }}
                                      className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Remove Access</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredStaff.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                      No staff members match your search or filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: COMPACT GRANULAR PERMISSION MANAGEMENT                         */}
      {/* ===================================================================== */}
      {activeTab === 'permissions' && selectedPermStaff && (
        <div className="space-y-3">
          {/* Top Staff Selector + Role & Override Summary Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Select Staff Member */}
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Staff Member:
                </span>
                <select
                  value={selectedPermStaff.id}
                  onChange={(e) => setSelectedPermStaffId(e.target.value)}
                  className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white outline-none"
                >
                  {activeDirectoryMembers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.isOwner ? 'Owner — Full Access' : s.phone})
                    </option>
                  ))}
                </select>

                {/* Assigned Roles Selector (Multi-role support) */}
                {!selectedPermStaff.isOwner && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-slate-400 mr-1">Roles:</span>
                    {ASSIGNABLE_STAFF_ROLES.map((roleDef) => {
                      const r = roleDef.id;
                      const active = workingRoles.includes(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          disabled={!canManageStaff}
                          onClick={() => handleToggleWorkingRole(r)}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-[#0984E3] text-white border-[#0984E3]'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {roleDef.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Save / Reset Controls */}
              {!selectedPermStaff.isOwner && canManageStaff && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetToRoleDefaults}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to Role Defaults</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasUnsavedMatrixChanges || savingMatrix}
                    onClick={handleSaveMatrixChanges}
                    className="h-8 px-3.5 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingMatrix ? 'Saving...' : 'Save Permissions'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Clear Breakdown: Default Role vs Owner Custom Overrides vs Final Effective */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">
                  1. Default Role Permissions:
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {overrideStatsForSelected.defaultCount} Actions
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <span className="text-amber-800 dark:text-amber-300 font-semibold">
                  2. Owner Custom Overrides:
                </span>
                <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                  +{overrideStatsForSelected.extraGranted} Granted / -{overrideStatsForSelected.restricted} Restricted
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                <span className="text-emerald-800 dark:text-emerald-300 font-semibold">
                  3. Final Effective Permissions:
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                  {overrideStatsForSelected.effectiveCount} Active
                </span>
              </div>
            </div>
          </div>

          {selectedPermStaff.isOwner ? (
            <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
              <Lock className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="font-bold">
                  Business Owner Account — Unrestricted Full Access
                </p>
                <p className="text-[11px] opacity-85 mt-0.5">
                  The Owner account permanently retains all 16 modules and 10 action permissions. Staff members cannot modify Owner permissions.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
              {/* Category Filter Bar */}
              <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1">
                  {['all', 'Core Operations', 'Parties & Ledgers', 'Finance & Compliance', 'Tools & Administration'].map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setMatrixCategoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          matrixCategoryFilter === cat
                            ? 'bg-[#0984E3] text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                        }`}
                      >
                        {cat === 'all' ? 'All Modules' : cat}
                      </button>
                    )
                  )}
                </div>
                <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-[#0984E3]" /> Role Default
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-emerald-600" /> +Custom Grant
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-rose-500" /> -Custom Restricted
                  </span>
                </div>
              </div>

              {/* Compact Permission Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                      <th className="py-2 px-3.5 w-52">Module</th>
                      <th className="py-2 px-3.5">
                        Granular Permissions (View, Create, Edit, Delete, Approve, Cancel, Refund, Export, Print, Manage)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {PERMISSION_MODULES.filter(
                      (m) =>
                        matrixCategoryFilter === 'all' || m.category === matrixCategoryFilter
                    ).map((mod) => (
                      <tr
                        key={mod.id}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-2.5 px-3.5 align-top">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {mod.name}
                          </div>
                          <div className="text-[10px] text-slate-400">{mod.category}</div>
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {mod.applicableActions.map((act) => {
                              const isRoleDefault =
                                !!combinedRoleDefaultsForSelected[mod.id]?.[act];
                              const isEffective = !!workingMatrix[mod.id]?.[act];
                              const isCustomGrant = !isRoleDefault && isEffective;
                              const isCustomRevoke = isRoleDefault && !isEffective;

                              let pillStyle =
                                'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700';
                              if (isEffective && isRoleDefault) {
                                pillStyle =
                                  'bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] dark:text-[#74B9FF] border-blue-200 dark:border-blue-800';
                              } else if (isCustomGrant) {
                                pillStyle =
                                  'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
                              } else if (isCustomRevoke) {
                                pillStyle =
                                  'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800 line-through';
                              }

                              return (
                                <button
                                  key={act}
                                  type="button"
                                  disabled={!canManageStaff}
                                  onClick={() => handleToggleMatrixCell(mod.id, act)}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 transition cursor-pointer ${pillStyle}`}
                                >
                                  {isEffective ? (
                                    <Check className="w-3 h-3 shrink-0" />
                                  ) : (
                                    <X className="w-3 h-3 shrink-0 opacity-60" />
                                  )}
                                  <span>{ACTION_LABELS[act]}</span>
                                </button>
                              );
                            })}
                          </div>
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

      {/* ===================================================================== */}
      {/* TAB 3: DEFAULT ROLES & GRANULAR RBAC MATRIX TEMPLATES                 */}
      {/* ===================================================================== */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          {/* Top RBAC Architecture Summary Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] dark:text-[#74B9FF] text-[10px] font-black uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Role-Based Access Control (RBAC) Architecture
                </span>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                  Default Predefined Roles &amp; Granular Permissions
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-3xl">
                  Each role specifies a standard permission blueprint across core store operations. The <strong>Owner</strong> role retains full administrative privileges across all modules and settings. Staff members assigned to roles inherit these defaults, with sensitive profit margins and GST reports strictly guarded.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold text-slate-500">Inspect Role:</span>
                <div className="flex flex-wrap items-center gap-1">
                  {(['owner', 'manager', 'cashier', 'inventory_manager', 'accountant'] as StaffRole[]).map((r) => {
                    const active = selectedTemplateRole === r;
                    const def = ROLE_DEFINITIONS[r];
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setSelectedTemplateRole(r);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          active
                            ? 'bg-[#0984E3] text-white shadow-2xs'
                            : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {def?.name || r}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick 5 Role Specification Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              {/* Owner */}
              <div
                onClick={() => setSelectedTemplateRole('owner')}
                className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2 ${
                  selectedTemplateRole === 'owner'
                    ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-950/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      Super Admin
                    </span>
                    <Crown className="w-4 h-4 text-amber-500" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1.5">
                    Owner
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Unrestricted 100% full administrative privileges across all 18 modules.
                  </p>
                </div>
                <div className="space-y-1 text-[10px] border-t border-amber-200/50 dark:border-amber-800/40 pt-1.5">
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Profit Margins Full Access</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ GST &amp; Statutory Returns</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Settings, Staff &amp; Billing</div>
                </div>
              </div>

              {/* Manager */}
              <div
                onClick={() => setSelectedTemplateRole('manager')}
                className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2 ${
                  selectedTemplateRole === 'manager'
                    ? 'border-blue-400 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                      Operations
                    </span>
                    <Sliders className="w-4 h-4 text-[#0984E3]" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1.5">
                    Manager
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Daily store operations, sales billing, customer ledgers &amp; stock.
                  </p>
                </div>
                <div className="space-y-1 text-[10px] border-t border-slate-200 dark:border-slate-700 pt-1.5">
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Sales, Purchases &amp; Invoices</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Profit &amp; Operational Reports</div>
                  <div className="text-slate-500 dark:text-slate-400">✗ Settings &amp; GST Admin Restricted</div>
                </div>
              </div>

              {/* Cashier */}
              <div
                onClick={() => setSelectedTemplateRole('cashier')}
                className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2 ${
                  selectedTemplateRole === 'cashier'
                    ? 'border-cyan-400 bg-cyan-50/40 dark:bg-cyan-950/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                      Counter POS
                    </span>
                    <Users className="w-4 h-4 text-cyan-600" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1.5">
                    Cashier
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Fast counter billing, invoice creation, barcode scan &amp; customer receipts.
                  </p>
                </div>
                <div className="space-y-1 text-[10px] border-t border-slate-200 dark:border-slate-700 pt-1.5">
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ POS Billing &amp; Sales Invoices</div>
                  <div className="text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Profit Margins Blocked
                  </div>
                  <div className="text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" /> GST Reports &amp; Settings Blocked
                  </div>
                </div>
              </div>

              {/* Inventory Manager */}
              <div
                onClick={() => setSelectedTemplateRole('inventory_manager')}
                className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2 ${
                  selectedTemplateRole === 'inventory_manager'
                    ? 'border-purple-400 bg-purple-50/40 dark:bg-purple-950/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                      Stock Admin
                    </span>
                    <ShieldCheck className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1.5">
                    Inventory Manager
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Product catalog, stock adjustments, barcode printing &amp; purchase bills.
                  </p>
                </div>
                <div className="space-y-1 text-[10px] border-t border-slate-200 dark:border-slate-700 pt-1.5">
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Inventory &amp; Stock Adjustments</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Purchases &amp; Suppliers</div>
                  <div className="text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Profit Margins &amp; POS Blocked
                  </div>
                </div>
              </div>

              {/* Accountant */}
              <div
                onClick={() => setSelectedTemplateRole('accountant')}
                className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2 ${
                  selectedTemplateRole === 'accountant'
                    ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      Finance &amp; Tax
                    </span>
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white mt-1.5">
                    Accountant
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Ledgers, Khata, expenses, P&amp;L financial reports &amp; statutory GST filings.
                  </p>
                </div>
                <div className="space-y-1 text-[10px] border-t border-slate-200 dark:border-slate-700 pt-1.5">
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ P&amp;L Profit Margins Allowed</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Full GST Returns (1, 3B, ITC)</div>
                  <div className="text-slate-500 dark:text-slate-400">✗ Bill Cancellation &amp; Staff Blocked</div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Configurable Granular Permission Matrix for Selected Role */}
          {(() => {
            const roleDef = ROLE_DEFINITIONS[selectedTemplateRole];
            const isRoleEditable = isCurrentStaffOwner && selectedTemplateRole !== 'owner';
            const filteredModules = PERMISSION_MODULES.filter((mod) => {
              if (roleTemplateModuleFilter === 'sales') {
                return ['dashboard', 'billing', 'invoices', 'quotations', 'returns', 'orders', 'customers'].includes(mod.id);
              }
              if (roleTemplateModuleFilter === 'inventory') {
                return ['inventory', 'purchases', 'suppliers'].includes(mod.id);
              }
              if (roleTemplateModuleFilter === 'gst_finance') {
                return ['gst', 'reports', 'khata', 'expenses'].includes(mod.id);
              }
              if (roleTemplateModuleFilter === 'admin') {
                return ['staff', 'settings'].includes(mod.id);
              }
              return true;
            });

            return (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
                {roleTemplateSavedBanner && (
                  <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{roleTemplateSavedBanner}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRoleTemplateSavedBanner(null)}
                      className="text-emerald-600 hover:underline cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                      Configurable Tenant Permission Blueprint for Role:
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-[#0984E3] text-white">
                      {roleDef?.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      • {isRoleEditable ? 'Click any action chip below to toggle permission for this tenant' : 'System Owner role (Always 100% Allowed)'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Module Domain Filter Pills (Sales, Inventory, GST Reports, Admin) */}
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5">
                      {[
                        { id: 'all', label: 'All Modules (14)' },
                        { id: 'sales', label: 'Sales & POS' },
                        { id: 'inventory', label: 'Inventory & Stock' },
                        { id: 'gst_finance', label: 'GST & Financial Reports' },
                        { id: 'admin', label: 'Staff & Settings' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setRoleTemplateModuleFilter(f.id as any)}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                            roleTemplateModuleFilter === f.id
                              ? 'bg-[#0984E3] text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {isRoleEditable && (
                      <>
                        <button
                          type="button"
                          disabled={savingRoleTemplate}
                          onClick={() => handleResetTenantRoleTemplate(false)}
                          className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Role Defaults</span>
                        </button>
                        <button
                          type="button"
                          disabled={!hasUnsavedRoleTemplateChanges || savingRoleTemplate}
                          onClick={handleSaveTenantRoleTemplate}
                          className={`h-7 px-3 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                            hasUnsavedRoleTemplateChanges
                              ? 'bg-[#0984E3] hover:bg-[#0770C2] text-white shadow-2xs'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {savingRoleTemplate
                              ? 'Saving...'
                              : `Save ${roleDef?.name} Permissions`}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                        <th className="py-2.5 px-4 w-60">Module Name</th>
                        <th className="py-2.5 px-4 w-44">Domain Category</th>
                        <th className="py-2.5 px-4">
                          Configurable Granular Actions ({isRoleEditable ? 'Click to Toggle' : 'Read-Only'})
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredModules.map((mod) => {
                        const isModuleActive = editableRoleMatrix[mod.id]?.view;
                        const isSensitive =
                          mod.id === 'reports' || mod.id === 'gst' || mod.id === 'settings';

                        return (
                          <tr
                            key={mod.id}
                            className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/30 ${
                              !isModuleActive ? 'opacity-75 bg-slate-50/30 dark:bg-slate-800/10' : ''
                            }`}
                          >
                            <td className="py-2.5 px-4 align-top">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {mod.name}
                                </span>
                                {isSensitive && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                                    Sensitive
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 leading-snug mt-0.5">
                                {mod.description}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 align-top text-[11px] text-slate-500 font-medium">
                              {mod.category}
                            </td>
                            <td className="py-2.5 px-4 align-top">
                              <div className="flex flex-wrap gap-1.5">
                                {mod.applicableActions.map((act) => {
                                  const granted = Boolean(editableRoleMatrix[mod.id]?.[act]);
                                  return (
                                    <button
                                      key={act}
                                      type="button"
                                      disabled={!isRoleEditable}
                                      onClick={() => handleToggleRoleTemplateAction(mod.id, act)}
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 transition ${
                                        isRoleEditable ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
                                      } ${
                                        granted
                                          ? 'bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] dark:text-[#74B9FF] border-blue-200 dark:border-blue-800'
                                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700'
                                      }`}
                                    >
                                      {granted ? (
                                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                      ) : (
                                        <X className="w-3 h-3 text-rose-500" />
                                      )}
                                      <span>{ACTION_LABELS[act]}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* Tenant-Scoped Database Role Assignments & Firestore Schema Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0984E3]" />
                  Tenant-Scoped Database Role Assignments ({business.name} • {business.id})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Synced with Firestore &amp; Realtime DB collections: <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">/merchants/{business.id}/roleDefinitions</code> and <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">/merchants/{business.id}/roleAssignments</code>
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3 h-3" />
                Multi-Tenant Isolated
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 border-y border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                    <th className="py-2 px-3">Assignment ID</th>
                    <th className="py-2 px-3">Tenant ID</th>
                    <th className="py-2 px-3">Staff Member</th>
                    <th className="py-2 px-3">Assigned Roles</th>
                    <th className="py-2 px-3">Sales Access</th>
                    <th className="py-2 px-3">Inventory Access</th>
                    <th className="py-2 px-3">GST Reports Access</th>
                    <th className="py-2 px-3 text-right">Custom Overrides</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeDirectoryMembers.map((member) => {
                    const roles = normalizeStaffRoles(member.role, member.roles, member.isOwner);
                    const eff = calculateEffectivePermissions(
                      roles,
                      member.permissionOverrides,
                      member.isOwner,
                      tenantRoleTemplates
                    );
                    const overrideCount = member.permissionOverrides
                      ? Object.values(member.permissionOverrides).reduce(
                          (acc, modObj) => acc + Object.keys(modObj || {}).length,
                          0
                        )
                      : 0;
                    return (
                      <tr key={member.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                          {business.id}_assign_{member.id}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {business.id}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                          {member.name}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex flex-wrap gap-1">
                            {roles.map((r) => (
                              <span
                                key={r}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${ROLE_BADGE_STYLES[r]}`}
                              >
                                {ROLE_DEFINITIONS[r]?.name || r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          {eff.billing.view || eff.invoices.view ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              Allowed ({eff.billing.create ? 'Create/Edit' : 'View'})
                            </span>
                          ) : (
                            <span className="text-rose-500 font-bold">Restricted</span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          {eff.inventory.view ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              Allowed ({eff.inventory.edit ? 'Manage Stock' : 'View Only'})
                            </span>
                          ) : (
                            <span className="text-rose-500 font-bold">Restricted</span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          {eff.gst.view ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              Allowed ({eff.gst.export ? 'File & Export' : 'View'})
                            </span>
                          ) : (
                            <span className="text-rose-500 font-bold">Restricted</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[11px]">
                          {member.isOwner ? 'System Owner' : `${overrideCount} cell(s)`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: COMPACT SECURITY AUDIT LOG                                     */}
      {/* ===================================================================== */}
      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Staff &amp; Permission Activity Log ({filteredAuditLogs.length})
            </span>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search audit events..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="w-full h-7 pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[420px] overflow-y-auto text-xs">
            {filteredAuditLogs.map((log) => (
              <div
                key={log.id}
                className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
              >
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {log.summary}
                  </span>
                  <div className="text-[11px] text-slate-500">
                    By <strong>{log.actorName}</strong> ({log.actorRole})
                    {log.targetStaffName ? ` • Target: ${log.targetStaffName}` : ''}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  {formatDate(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ADD STAFF — SIMPLE SINGLE-FORM MODAL                                  */}
      {/* ===================================================================== */}
      {isAddStaffOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Add New Staff Member
                </h2>
                <p className="text-[11px] text-slate-500">
                  Set login credentials, assign one or multiple roles, and customize access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddStaffOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdStaffSuccess ? (
              <div className="p-5 space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
                      Staff Account Created Successfully!
                    </h3>
                    <p className="text-emerald-700 dark:text-emerald-300 mt-0.5">
                      <strong>{createdStaffSuccess.name}</strong> ({createdStaffSuccess.countryCode}{' '}
                      {createdStaffSuccess.phone}) can now sign in using the Staff Login tab.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddStaffOpen(false);
                      setCreatedStaffSuccess(null);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0984E3] text-white font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleCreateStaffSubmit}
                className="p-4 overflow-y-auto space-y-3.5 text-xs"
              >
                {createError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{createError}</span>
                  </div>
                )}

                {/* 1. Name & Phone Number */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      1. Staff Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rohit Verma"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Mobile Number (Login ID) *
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={newCountryCode}
                        onChange={(e) => setNewCountryCode(e.target.value)}
                        className="w-12 h-8 px-1.5 text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                      />
                      <input
                        type="tel"
                        required
                        placeholder="10-digit mobile"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        className="flex-1 h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Optional Email & Designation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      2. Email (Optional)
                    </label>
                    <input
                      type="email"
                      placeholder="staff@shop.com"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Designation / Title (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Senior Cashier"
                      value={newDesignation}
                      onChange={(e) => setNewDesignation(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* 3. Temporary Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      3. Temporary Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        placeholder="Min 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full h-8 pl-2.5 pr-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      placeholder="Re-enter password"
                      value={newConfirmPassword}
                      onChange={(e) => setNewConfirmPassword(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                </div>

                {/* 4. Select One or Multiple Roles (Never Owner) */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    4. Select One or Multiple Roles *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ASSIGNABLE_STAFF_ROLES.map((roleDef) => {
                      const roleId = roleDef.id as Exclude<StaffRole, 'owner'>;
                      const isSelected = newRoles.includes(roleId);
                      return (
                        <button
                          key={roleId}
                          type="button"
                          onClick={() => toggleCreateRole(roleId)}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                            isSelected
                              ? 'border-[#0984E3] bg-blue-50/70 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {roleDef.name}
                            </span>
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${
                                isSelected
                                  ? 'bg-[#0984E3] text-white'
                                  : 'border border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {isSelected ? '✓' : ''}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {SHORT_ROLE_DESCRIPTIONS[roleId]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Mandatory Branch Assignment: "In Which Branch Will This Staff Member Work?" */}
                <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border-2 border-blue-500/40 dark:border-blue-700/50 space-y-2.5">
                  <div>
                    <label className="block font-black text-slate-900 dark:text-white">
                      5. In Which Branch Will This Staff Member Work? (Mandatory Branch Assignment) *
                    </label>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Staff members can only open, view stock, or record purchases for their assigned branch(es).
                    </p>
                  </div>

                  {/* Branch Assignment Mode */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'single', label: 'Single Branch' },
                      { id: 'multiple', label: 'Multiple Branches' },
                      { id: 'all', label: 'All Company Branches' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          const mode = m.id as 'single' | 'multiple' | 'all';
                          setNewBranchAssignmentMode(mode);
                          if (mode === 'single') {
                            setNewAssignedBranchIds([
                              newAssignedBranchIds[0] || activeBranch?.branchId || 'br_01_main',
                            ]);
                          } else if (mode === 'all') {
                            setNewAssignedBranchIds(branches.map((b) => b.branchId));
                          }
                        }}
                        className={`py-1.5 px-2 rounded-lg font-bold text-[11px] border cursor-pointer transition ${
                          newBranchAssignmentMode === m.id
                            ? 'bg-[#0984E3] text-white border-[#0984E3]'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Branch Checkboxes / Radio Selection */}
                  {newBranchAssignmentMode !== 'all' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      {branches.map((b) => {
                        const checked = newAssignedBranchIds.includes(b.branchId);
                        return (
                          <button
                            key={b.branchId}
                            type="button"
                            onClick={() => {
                              if (newBranchAssignmentMode === 'single') {
                                setNewAssignedBranchIds([b.branchId]);
                              } else {
                                setNewAssignedBranchIds((prev) =>
                                  prev.includes(b.branchId)
                                    ? prev.filter((id) => id !== b.branchId)
                                    : [...prev, b.branchId]
                                );
                              }
                            }}
                            className={`p-2 rounded-lg border text-left flex items-center justify-between cursor-pointer ${
                              checked
                                ? 'bg-white dark:bg-slate-900 border-blue-600 ring-1 ring-blue-600'
                                : 'bg-white/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div>
                              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                {b.branchCode}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white ml-1">
                                – {b.branchName}
                              </span>
                              <span className="block text-[10px] text-slate-400">{b.address.city}</span>
                            </div>
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${
                                checked
                                  ? 'bg-blue-600 text-white'
                                  : 'border border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {checked ? '✓' : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                      ✓ Authorized for all {branches.length} branches ({branches.map((b) => b.branchCode).join(', ')})
                    </div>
                  )}
                </div>

                {/* 6. Review or Customize Permissions (Expandable) */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowCreatePermissionsReview(!showCreatePermissionsReview)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-left font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <span>6. Review or Customize Module Permissions (Optional)</span>
                    {showCreatePermissionsReview ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {showCreatePermissionsReview && (
                    <div className="p-2.5 max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 space-y-1.5">
                      {PERMISSION_MODULES.map((mod) => (
                        <div key={mod.id} className="pt-1.5 first:pt-0">
                          <span className="font-bold text-[11px] text-slate-800 dark:text-slate-200 block mb-1">
                            {mod.name}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {mod.applicableActions.map((act) => {
                              const active = !!newCustomMatrix[mod.id]?.[act];
                              return (
                                <button
                                  key={act}
                                  type="button"
                                  onClick={() => toggleCreatePermissionCell(mod.id, act)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                    active
                                      ? 'bg-[#0984E3] text-white border-[#0984E3]'
                                      : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {ACTION_LABELS[act]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 7. Create Staff Button */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsAddStaffOpen(false)}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createSubmitting}
                    className="px-4 py-1.5 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold shadow-xs cursor-pointer"
                  >
                    {createSubmitting ? 'Creating...' : 'Create Staff'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW STAFF PROFILE MODAL                                              */}
      {/* ===================================================================== */}
      {viewingProfileStaff && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Staff Profile — {viewingProfileStaff.name}
              </h3>
              <button
                type="button"
                onClick={() => setViewingProfileStaff(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Phone:</span>
                <span className="font-mono font-bold">
                  {viewingProfileStaff.countryCode || '+91'} {viewingProfileStaff.phone}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Email:</span>
                <span>{viewingProfileStaff.email || 'Not set'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Designation:</span>
                <span>{viewingProfileStaff.designation || 'Staff'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status:</span>
                <span className="font-bold">
                  {viewingProfileStaff.active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Last Login:</span>
                <span>
                  {viewingProfileStaff.lastLoginAt
                    ? formatDate(viewingProfileStaff.lastLoginAt)
                    : 'Never'}
                </span>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewingProfileStaff(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* EDIT STAFF DETAILS & ROLES MODAL                                      */}
      {/* ===================================================================== */}
      {editingStaffModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Edit Staff — {editingStaffModal.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStaffModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editModalError && (
              <div className="p-2 rounded-lg bg-rose-50 text-rose-700 font-semibold">
                {editModalError}
              </div>
            )}

            <form onSubmit={handleSaveEditStaff} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Mobile *</label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Designation</label>
                  <input
                    type="text"
                    value={editDesignation}
                    onChange={(e) => setEditDesignation(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {!editingStaffModal.isOwner && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Assigned Roles
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ASSIGNABLE_STAFF_ROLES.map((roleDef) => {
                        const r = roleDef.id;
                        const active = editRoles.includes(r);
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() =>
                              setEditRoles((prev) => {
                                const next = prev.includes(r)
                                  ? prev.filter((item) => item !== r)
                                  : [...prev, r];
                                return next.length > 0 ? next : ['cashier'];
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                              active
                                ? 'bg-[#0984E3] text-white border-[#0984E3]'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {roleDef.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mandatory Branch Assignment in Edit Staff Modal */}
                  <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-300 dark:border-blue-800 space-y-2">
                    <label className="block font-bold text-slate-900 dark:text-white">
                      In Which Branch Will This Staff Member Work? *
                    </label>

                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'single', label: 'Single Branch' },
                        { id: 'multiple', label: 'Multiple Branches' },
                        { id: 'all', label: 'All Branches' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            const mode = m.id as 'single' | 'multiple' | 'all';
                            setEditBranchAssignmentMode(mode);
                            if (mode === 'single') {
                              setEditAssignedBranchIds([
                                editAssignedBranchIds[0] || activeBranch?.branchId || 'br_01_main',
                              ]);
                            } else if (mode === 'all') {
                              setEditAssignedBranchIds(branches.map((b) => b.branchId));
                            }
                          }}
                          className={`py-1 px-2 rounded-lg font-bold text-[11px] border cursor-pointer ${
                            editBranchAssignmentMode === m.id
                              ? 'bg-[#0984E3] text-white border-[#0984E3]'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {editBranchAssignmentMode !== 'all' ? (
                      <div className="grid grid-cols-1 gap-1.5 pt-1">
                        {branches.map((b) => {
                          const checked = editAssignedBranchIds.includes(b.branchId);
                          return (
                            <button
                              key={b.branchId}
                              type="button"
                              onClick={() => {
                                if (editBranchAssignmentMode === 'single') {
                                  setEditAssignedBranchIds([b.branchId]);
                                } else {
                                  setEditAssignedBranchIds((prev) =>
                                    prev.includes(b.branchId)
                                      ? prev.filter((id) => id !== b.branchId)
                                      : [...prev, b.branchId]
                                  );
                                }
                              }}
                              className={`p-2 rounded-lg border text-left flex items-center justify-between cursor-pointer ${
                                checked
                                  ? 'bg-white dark:bg-slate-900 border-blue-600 ring-1 ring-blue-600'
                                  : 'bg-white/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <div>
                                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                  {b.branchCode}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-white ml-1">
                                  – {b.branchName} ({b.address.city})
                                </span>
                              </div>
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${
                                  checked
                                    ? 'bg-blue-600 text-white'
                                    : 'border border-slate-300 dark:border-slate-600'
                                }`}
                              >
                                {checked ? '✓' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                        ✓ Authorized for all {branches.length} branches ({branches.map((b) => b.branchCode).join(', ')})
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingStaffModal(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#0984E3] text-white font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RESET STAFF PASSWORD MODAL                                            */}
      {/* ===================================================================== */}
      {resetPasswordTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-4 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Reset Password — {resetPasswordTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setResetPasswordTarget(null)}
                className="p-1 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {resetPasswordError && (
              <div className="p-2 rounded-lg bg-rose-50 text-rose-700 font-semibold">
                {resetPasswordError}
              </div>
            )}

            <form onSubmit={handleSaveResetPassword} className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">New Temporary Password *</label>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    className="w-full h-8 pl-2.5 pr-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showResetPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Confirm Password *</label>
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  value={resetPasswordConfirm}
                  onChange={(e) => setResetPasswordConfirm(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetPasswordTarget(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#0984E3] text-white font-bold cursor-pointer"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* REMOVE STAFF CONFIRMATION MODAL                                       */}
      {/* ===================================================================== */}
      {removeStaffTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-4 shadow-2xl space-y-3 text-xs">
            <h3 className="font-bold text-sm text-rose-600">
              Remove Staff Access — {removeStaffTarget.name}?
            </h3>
            <p className="text-slate-600 dark:text-slate-400">
              This immediately revokes their login access while preserving historical invoices and audit records.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRemoveStaffTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await removeStaffMemberAccess(removeStaffTarget.id);
                  setRemoveStaffTarget(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                Remove Access
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* OWNERSHIP TRANSFER MODAL                                              */}
      {/* ===================================================================== */}
      {ownershipTransferTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 shadow-2xl space-y-3 text-xs">
            <h3 className="font-bold text-sm text-amber-600 flex items-center gap-1.5">
              <Crown className="w-4 h-4" />
              <span>Transfer Business Ownership to {ownershipTransferTarget.name}</span>
            </h3>
            {ownershipError && (
              <div className="p-2 rounded bg-rose-50 text-rose-700 font-semibold">
                {ownershipError}
              </div>
            )}
            <form onSubmit={handleConfirmOwnershipTransfer} className="space-y-3">
              <p className="text-slate-600 dark:text-slate-400">
                Type <strong>TRANSFER OWNERSHIP</strong> below to confirm promoting{' '}
                <strong>{ownershipTransferTarget.name}</strong> to Business Owner.
              </p>
              <input
                type="text"
                required
                placeholder="TRANSFER OWNERSHIP"
                value={ownershipConfirmPhrase}
                onChange={(e) => setOwnershipConfirmPhrase(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-slate-300 font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOwnershipTransferTarget(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
                >
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

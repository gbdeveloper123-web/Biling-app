import React, { useState } from 'react';
import {
  Building2,
  MapPin,
  FileText,
  Users,
  Settings,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  Check,
  CreditCard,
  Store,
  Warehouse,
  Briefcase,
} from 'lucide-react';
import {
  AccountEntitlementSummary,
  BranchRecord,
  BranchType,
  CompanyRecord,
} from '../../types/companyBranch';
import { useShop } from '../../context/ShopContext';

const INDIAN_STATES_MAP: { name: string; code: string }[] = [
  { name: 'Maharashtra', code: '27' },
  { name: 'Delhi', code: '07' },
  { name: 'Karnataka', code: '29' },
  { name: 'Gujarat', code: '24' },
  { name: 'Tamil Nadu', code: '33' },
  { name: 'Uttar Pradesh', code: '09' },
  { name: 'Rajasthan', code: '08' },
  { name: 'West Bengal', code: '19' },
  { name: 'Telangana', code: '36' },
  { name: 'Haryana', code: '06' },
  { name: 'Madhya Pradesh', code: '23' },
  { name: 'Punjab', code: '03' },
  { name: 'Bihar', code: '10' },
  { name: 'Kerala', code: '32' },
  { name: 'Odisha', code: '21' },
  { name: 'Assam', code: '18' },
];

interface AddNewBranchWizardViewProps {
  selectedCompany: CompanyRecord;
  entitlementSummary: AccountEntitlementSummary | null;
  existingBranches?: BranchRecord[];
  submitting: boolean;
  onCancel: () => void;
  onSubmitBranch: (payload: {
    branchName: string;
    branchCode: string;
    branchType: BranchType;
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
  }) => Promise<void>;
}

export const AddNewBranchWizardView: React.FC<AddNewBranchWizardViewProps> = ({
  selectedCompany,
  entitlementSummary,
  existingBranches = [],
  submitting,
  onCancel,
  onSubmitBranch,
}) => {
  const {
    branches: contextBranches,
    suggestBranchCode,
    generateBranchCodeSuggestions,
    normalizeBranchCodeInput,
  } = useShop();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [error, setError] = useState<string | null>(null);
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);

  const allCompanyBranches =
    existingBranches.length > 0 ? existingBranches : contextBranches;

  // Step 1
  const [branchName, setBranchName] = useState('');
  const [branchType, setBranchType] = useState<BranchType>('Store');
  const [branchCode, setBranchCode] = useState(() =>
    suggestBranchCode(selectedCompany.contact.city || 'Main', selectedCompany.contact.city)
  );
  const [description, setDescription] = useState('');

  // Step 2
  const [street, setStreet] = useState('');
  const [city, setCity] = useState(selectedCompany.contact.city || 'Kanpur');
  const [state, setState] = useState(selectedCompany.contact.state || 'Uttar Pradesh');
  const [stateCode, setStateCode] = useState(selectedCompany.gstDetails.stateCode || '09');
  const [pinCode, setPinCode] = useState(selectedCompany.contact.pinCode || '208001');
  const [contactMobile, setContactMobile] = useState(selectedCompany.contact.mobile || '');
  const [email, setEmail] = useState(selectedCompany.contact.email || '');

  // Step 3
  const [gstStatus, setGstStatus] = useState<
    'same_as_company' | 'separate_state_gstin' | 'unregistered'
  >(selectedCompany.gstDetails.gstRegistered ? 'same_as_company' : 'unregistered');
  const [gstin, setGstin] = useState(selectedCompany.gstDetails.gstin || '');

  // Step 4
  const [managerName, setManagerName] = useState('');
  const [managerPhone, setManagerPhone] = useState('');
  const [openingCash, setOpeningCash] = useState(25000);
  const [openingBankBalance, setOpeningBankBalance] = useState(100000);

  // Step 5
  const [invoicePrefix, setInvoicePrefix] = useState(`${branchCode}-INV-`);
  const [startingInvoiceNumber, setStartingInvoiceNumber] = useState(1001);
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  const [preventNegativeStock, setPreventNegativeStock] = useState(true);

  // Step 6
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');

  const remainingFreeSlots = entitlementSummary?.remainingFreeAdditionalBranchSlots ?? 0;
  const hasFreeSlot = remainingFreeSlots > 0;
  const addonBase = entitlementSummary?.branchAddonMonthlyBase ?? 159;
  const addonGst = entitlementSummary?.branchAddonMonthlyGst ?? 28.62;
  const addonTotal = entitlementSummary?.branchAddonMonthlyTotal ?? 187.62;

  const handleBranchNameChange = (val: string) => {
    setBranchName(val);
    if (!codeManuallyEdited && val.trim().length >= 2) {
      const suggested = suggestBranchCode(val, city);
      setBranchCode(suggested);
      setInvoicePrefix(`${suggested}-INV-`);
    }
  };

  const handleRegenerateSuggestedCode = () => {
    const suggested = suggestBranchCode(branchName || city || 'MAIN', city);
    setBranchCode(suggested);
    setInvoicePrefix(`${suggested}-INV-`);
    setCodeManuallyEdited(false);
  };

  const handleStateChange = (newState: string) => {
    setState(newState);
    const found = INDIAN_STATES_MAP.find((s) => s.name === newState);
    if (found) {
      setStateCode(found.code);
    }
    if (
      selectedCompany.gstDetails.gstRegistered &&
      newState.trim().toLowerCase() !== selectedCompany.contact.state.trim().toLowerCase() &&
      gstStatus === 'same_as_company'
    ) {
      setGstStatus('separate_state_gstin');
    }
  };

  const validateCurrentStep = (): boolean => {
    setError(null);
    if (step === 1) {
      if (!branchName.trim()) {
        setError('Branch Name is mandatory. Please enter a valid Branch Name.');
        return false;
      }
      const normalizedCode = normalizeBranchCodeInput(branchCode);
      if (!normalizedCode || normalizedCode.length < 3) {
        setError('Branch Code is mandatory (e.g., KAN-001, LKO-002).');
        return false;
      }
      const duplicate = allCompanyBranches.find(
        (b) =>
          b.companyId === selectedCompany.companyId &&
          b.branchStatus !== 'inactive' &&
          normalizeBranchCodeInput(b.branchCode) === normalizedCode
      );
      if (duplicate) {
        setError(
          `Duplicate Branch Code: "${normalizedCode}" is already used by "${duplicate.branchName}". Branch Code must be unique within the company.`
        );
        return false;
      }
      setBranchCode(normalizedCode);
    }
    if (step === 2) {
      if (!city.trim() || !state.trim()) {
        setError('Please enter City and State for the branch.');
        return false;
      }
      if (!/^\d{6}$/.test(pinCode.trim())) {
        setError('Please enter a valid 6-digit PIN Code.');
        return false;
      }
    }
    if (step === 3) {
      if (gstStatus === 'separate_state_gstin' && gstin.trim().length < 15) {
        setError('Please enter a valid 15-character State GSTIN for separate state registration.');
        return false;
      }
    }
    if (step === 4) {
      if (!managerName.trim()) {
        setError('Please assign a Branch Manager name.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (step === 1) {
      const normalized = normalizeBranchCodeInput(branchCode);
      setBranchCode(normalized);
      setInvoicePrefix(`${normalized}-INV-`);
    }
    setStep((s) => Math.min(6, s + 1) as 1 | 2 | 3 | 4 | 5 | 6);
  };

  const handleConfirmCreate = async () => {
    if (!validateCurrentStep()) return;
    try {
      await onSubmitBranch({
        branchName: branchName.trim(),
        branchCode: branchCode.trim().toUpperCase(),
        branchType,
        description: description.trim(),
        street: street.trim(),
        city: city.trim(),
        state: state.trim(),
        stateCode,
        pinCode: pinCode.trim(),
        contactMobile: contactMobile.trim(),
        email: email.trim(),
        gstRegistrationStatus: gstStatus,
        gstin:
          gstStatus === 'same_as_company'
            ? selectedCompany.gstDetails.gstin
            : gstStatus === 'separate_state_gstin'
            ? gstin.trim().toUpperCase()
            : '',
        managerName: managerName.trim(),
        managerPhone: managerPhone.trim(),
        openingCash: Number(openingCash) || 0,
        openingBankBalance: Number(openingBankBalance) || 0,
        invoicePrefix: invoicePrefix.trim().toUpperCase(),
        startingInvoiceNumber: Number(startingInvoiceNumber) || 1001,
        preventNegativeStock,
        lowStockAlertThreshold: Number(lowStockThreshold) || 10,
        paymentMethod,
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to create branch');
    }
  };

  const wizardSteps = [
    { num: 1, title: 'Branch Details', icon: Building2 },
    { num: 2, title: 'Address & Contact', icon: MapPin },
    { num: 3, title: 'GST Configuration', icon: FileText },
    { num: 4, title: 'Manager & Balances', icon: Users },
    { num: 5, title: 'Invoice & Inventory', icon: Settings },
    { num: 6, title: 'Review & Activate', icon: CheckCircle2 },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Top Wizard Banner */}
      <div className="bg-gradient-to-r from-[#1E272E] via-slate-800 to-[#0984E3] px-6 py-5 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white/15 text-[11px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#00CEC9]" /> Multi-Store Provisioning Wizard
          </span>
          <h2 className="text-xl font-extrabold mt-1">
            Add New Branch under {selectedCompany.tradeName}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Automatically inherits {selectedCompany.subscription.planName} features & generates a salted 6-digit Branch PIN.
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs">
            <span className="text-slate-200 font-semibold">Entitlement Status:</span>
            {hasFreeSlot ? (
              <span className="font-extrabold text-emerald-300">
                Free Slot Available ({remainingFreeSlots} left • ₹0/mo)
              </span>
            ) : (
              <span className="font-extrabold text-amber-300">
                Paid Add-on (₹{addonBase} + GST = ₹{addonTotal}/mo)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 6-Step Progress Strip */}
      <div className="bg-[#F5F6FA] px-6 py-3.5 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-6 gap-2">
        {wizardSteps.map((st) => {
          const isCurrent = step === st.num;
          const isDone = step > st.num;
          return (
            <button
              key={st.num}
              type="button"
              onClick={() => {
                if (st.num < step) setStep(st.num as 1 | 2 | 3 | 4 | 5 | 6);
              }}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-left transition ${
                isCurrent
                  ? 'bg-[#0984E3] text-white shadow-xs'
                  : isDone
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-white text-slate-500 border border-slate-200/70'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                  isCurrent
                    ? 'bg-white text-[#0984E3]'
                    : isDone
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isDone ? <Check className="w-3 h-3" /> : st.num}
              </span>
              <span className="text-xs font-bold truncate">{st.title}</span>
            </button>
          );
        })}
      </div>

      {/* Form Body */}
      <div className="p-6 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Step 1: Branch Details</h3>
              <p className="text-xs text-slate-500">
                Define the operational identity, type, and unique branch code for this location.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {(['Store', 'Warehouse', 'Office', 'Other'] as BranchType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBranchType(t)}
                  className={`p-3.5 rounded-xl border text-left transition flex items-center justify-between ${
                    branchType === t
                      ? 'border-[#0984E3] bg-blue-50/50 ring-2 ring-[#0984E3]/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {t === 'Warehouse' ? (
                      <Warehouse className="w-4 h-4 text-[#0984E3]" />
                    ) : t === 'Office' ? (
                      <Briefcase className="w-4 h-4 text-[#0984E3]" />
                    ) : (
                      <Store className="w-4 h-4 text-[#0984E3]" />
                    )}
                    <span className="text-xs font-extrabold text-slate-900">{t}</span>
                  </div>
                  {branchType === t && <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Branch Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => handleBranchNameChange(e.target.value)}
                  placeholder="e.g., Kanpur Main / Lucknow Branch / Delhi Branch"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0984E3] focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Unique Branch Code <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleRegenerateSuggestedCode}
                    className="text-[11px] font-bold text-[#0984E3] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Auto-Suggest Code</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={branchCode}
                  onChange={(e) => {
                    setCodeManuallyEdited(true);
                    const nextCode = e.target.value.toUpperCase();
                    setBranchCode(nextCode);
                    setInvoicePrefix(`${normalizeBranchCodeInput(nextCode) || 'BRN'}-INV-`);
                  }}
                  placeholder="e.g., KAN-001, LKO-002, DEL-003"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold uppercase focus:border-[#0984E3] focus:outline-none"
                />
                <div className="flex items-center justify-between mt-1">
                  <p className="text-[11px] text-slate-500">
                    Normalized Code:{' '}
                    <strong className="font-mono text-[#0984E3]">
                      {normalizeBranchCodeInput(branchCode) || '—'}
                    </strong>
                  </p>
                  {(() => {
                    const norm = normalizeBranchCodeInput(branchCode);
                    const dup = allCompanyBranches.find(
                      (b) =>
                        b.companyId === selectedCompany.companyId &&
                        b.branchStatus !== 'inactive' &&
                        normalizeBranchCodeInput(b.branchCode) === norm
                    );
                    if (!norm) return null;
                    return dup ? (
                      <span className="text-[10px] font-extrabold text-rose-600">
                        ✕ Already used by {dup.branchName}
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold text-emerald-600">
                        ✓ Unique &amp; Available
                      </span>
                    );
                  })()}
                </div>
              </div>

              {/* Smart Branch Code Format Presets */}
              <div className="sm:col-span-2 p-3.5 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span>Smart Branch Code Format Options (One-Click Decide)</span>
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500">
                    All suggested codes are pre-verified unique for {selectedCompany.tradeName}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {generateBranchCodeSuggestions({
                    branchName: branchName || city || 'Main',
                    city,
                    state,
                    stateCode,
                    branchType,
                    pinCode,
                    companyId: selectedCompany.companyId,
                  }).map((item) => {
                    const isSelected =
                      normalizeBranchCodeInput(branchCode) ===
                      normalizeBranchCodeInput(item.code);
                    return (
                      <button
                        key={item.category}
                        type="button"
                        onClick={() => {
                          setBranchCode(item.code);
                          setInvoicePrefix(`${item.code}-INV-`);
                          setCodeManuallyEdited(true);
                        }}
                        className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#0984E3] text-white border-[#0984E3] shadow-2xs'
                            : 'bg-white hover:bg-blue-50 text-slate-800 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono font-black text-xs">{item.code}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                        <div
                          className={`text-[10px] font-bold mt-0.5 truncate ${
                            isSelected ? 'text-blue-100' : 'text-slate-600'
                          }`}
                        >
                          {item.label}
                        </div>
                        <div
                          className={`text-[9px] truncate ${
                            isSelected ? 'text-blue-200' : 'text-slate-400'
                          }`}
                        >
                          {item.formatDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Operational Description (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Retail counter + regional dispatch hub for Western suburbs"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0984E3] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Step 2: Address & Contact</h3>
              <p className="text-xs text-slate-500">
                Used on branch invoices, delivery challans, and place-of-supply GST determination.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Complete Street Address
                </label>
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Shop / Plot No., Building, Landmark, Area"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  City <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  State <span className="text-rose-500">*</span>
                </label>
                <select
                  value={state}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {INDIAN_STATES_MAP.map((st) => (
                    <option key={st.code} value={st.name}>
                      {st.name} ({st.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  State Code & PIN Code <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={stateCode}
                    className="w-16 px-2.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-center font-mono text-sm font-bold text-slate-700"
                  />
                  <input
                    type="text"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="400001"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Branch Contact Mobile
                </label>
                <input
                  type="tel"
                  value={contactMobile}
                  onChange={(e) => setContactMobile(e.target.value)}
                  placeholder="9876543210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Branch Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="branch@company.in"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Step 3: GST Configuration & Place of Supply Rules
              </h3>
              <p className="text-xs text-slate-500">
                GST tax calculation (CGST+SGST vs. IGST) is determined by Supplier Location and Place of Supply under Indian GST Law.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: 'same_as_company' as const,
                  title: 'Same Company GSTIN',
                  desc: `Uses parent company GSTIN (${selectedCompany.gstDetails.gstin || 'Same State'}) as an Additional Place of Business.`,
                },
                {
                  id: 'separate_state_gstin' as const,
                  title: 'Separate State GSTIN',
                  desc: 'Distinct GSTIN registration for a branch in another state or vertical.',
                },
                {
                  id: 'unregistered' as const,
                  title: 'Unregistered / Non-GST Branch',
                  desc: 'Issues Commercial Invoices / Bills of Supply without collecting GST.',
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGstStatus(opt.id)}
                  className={`p-4 rounded-xl border text-left transition ${
                    gstStatus === opt.id
                      ? 'border-[#0984E3] bg-blue-50/50 ring-2 ring-[#0984E3]/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900">{opt.title}</span>
                    {gstStatus === opt.id && <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">{opt.desc}</p>
                </button>
              ))}
            </div>

            {gstStatus === 'separate_state_gstin' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Branch State GSTIN (15 Characters) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder={`${stateCode}AABCU9603R1ZM`}
                  className="w-full max-w-md px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold uppercase"
                />
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200 text-xs text-slate-700 space-y-1">
              <p className="font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0984E3]" /> Automated GST Compliance Rule
              </p>
              <p>
                • Intra-State Supply (Branch State <strong>{state} [{stateCode}]</strong> = Place of Supply): <strong>CGST + SGST</strong>
              </p>
              <p>
                • Inter-State Supply (Branch State <strong>{state} [{stateCode}]</strong> ≠ Place of Supply): <strong>IGST</strong>
              </p>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Step 4: Branch Manager & Opening Balances
              </h3>
              <p className="text-xs text-slate-500">
                Assign the responsible Branch Manager and initialize the branch cash drawer & bank ledger.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Branch Manager Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="e.g., Vikram Deshmukh"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Manager Mobile Number
                </label>
                <input
                  type="tel"
                  value={managerPhone}
                  onChange={(e) => setManagerPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Opening Cash Balance (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={openingCash}
                  onChange={(e) => setOpeningCash(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Opening Bank Balance (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={openingBankBalance}
                  onChange={(e) => setOpeningBankBalance(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                />
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Step 5: Invoice Series & Inventory Controls
              </h3>
              <p className="text-xs text-slate-500">
                Each branch maintains its own independent GST-compliant invoice numbering sequence and stock guardrails.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Branch Invoice Prefix
                </label>
                <input
                  type="text"
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Starting Invoice Number
                </label>
                <input
                  type="number"
                  min={1}
                  value={startingInvoiceNumber}
                  onChange={(e) => setStartingInvoiceNumber(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Low-Stock Alert Threshold (Units)
                </label>
                <input
                  type="number"
                  min={1}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  Prevent Negative Stock on POS & Stock Transfers
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Blocks billing or outward dispatch when requested quantity exceeds available branch stock.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreventNegativeStock((v) => !v)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  preventNegativeStock
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {preventNegativeStock ? 'Enabled (Strict)' : 'Disabled'}
              </button>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Step 6: Review & Activate Branch
              </h3>
              <p className="text-xs text-slate-500">
                Confirm branch details and entitlement allocation before provisioning.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F5F6FA] border border-slate-200 space-y-2.5 text-xs">
                <h4 className="font-extrabold text-slate-900 uppercase tracking-wider text-[11px]">
                  Branch Configuration Summary
                </h4>
                <div className="flex justify-between">
                  <span className="text-slate-500">Branch Name & Type:</span>
                  <span className="font-bold text-slate-900">
                    {branchName} ({branchType})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Branch Code:</span>
                  <span className="font-mono font-bold text-[#0984E3]">{branchCode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Location:</span>
                  <span className="font-semibold text-slate-800">
                    {city}, {state} ({stateCode}) - {pinCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Branch Manager:</span>
                  <span className="font-semibold text-slate-800">{managerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice Series:</span>
                  <span className="font-mono font-bold text-slate-800">
                    {invoicePrefix}
                    {startingInvoiceNumber}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                    Branch Entitlement & Billing
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold">
                    Inherits {selectedCompany.subscription.planName}
                  </span>
                </div>

                {hasFreeSlot ? (
                  <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 space-y-1">
                    <p className="font-extrabold text-emerald-300 text-sm">
                      Covered by Account-Level Free Branch Slot (₹0)
                    </p>
                    <p className="text-slate-300 text-[11px]">
                      You have {remainingFreeSlots} free additional branch slot(s) available. This branch activates immediately with zero monthly add-on charge.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex justify-between text-slate-300">
                      <span>Additional Branch Add-on (Monthly):</span>
                      <span className="font-mono font-bold">₹{addonBase.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>GST (18%):</span>
                      <span className="font-mono font-bold">₹{addonGst.toFixed(2)}</span>
                    </div>
                    <div className="pt-2 border-t border-white/15 flex justify-between text-sm font-extrabold text-cyan-300">
                      <span>Total Payable via Cashfree:</span>
                      <span className="font-mono">₹{addonTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex gap-2 pt-1">
                      {(['upi', 'card', 'netbanking'] as const).map((pm) => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => setPaymentMethod(pm)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase border ${
                            paymentMethod === pm
                              ? 'border-cyan-400 bg-cyan-400/20 text-white'
                              : 'border-white/15 text-slate-400'
                          }`}
                        >
                          {pm}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between">
        <button
          type="button"
          onClick={() => (step === 1 ? onCancel() : setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5 | 6))}
          className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 flex items-center gap-1.5 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{step === 1 ? 'Back to Overview' : 'Previous Step'}</span>
        </button>

        {step < 6 ? (
          <button
            type="button"
            onClick={handleNext}
            className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <span>Continue to Step {step + 1}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmCreate}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm whitespace-nowrap"
          >
            {hasFreeSlot ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Activating Branch...' : 'Activate Branch with Free Slot (₹0)'}</span>
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Verifying Payment...'
                    : `Pay ₹${addonTotal.toFixed(2)} & Activate Branch`}
                </span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};

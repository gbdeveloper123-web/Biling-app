import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Building,
  FileText,
  ShieldCheck,
  Check,
  Upload,
  Database,
  Scale,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { AuthUser, OnboardingPayload } from '../../types/auth';
import { INDIAN_STATES } from '../../utils/formatters';
import {
  GstRegistrationType,
  TaxFilingFrequency,
  GST_STATUTORY_RULES_CONFIG,
  validateIndianGstin,
} from '../../shared/gstComplianceEngine';

interface BusinessOnboardingViewProps {
  user: AuthUser;
  onComplete: (data: OnboardingPayload) => void;
}

export const BusinessOnboardingView: React.FC<BusinessOnboardingViewProps> = ({
  user,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [migrationPreference, setMigrationPreference] = useState<
    'import_data' | 'opening_balances' | 'start_fresh' | 'skipped'
  >('import_data');

  // Step 1: Business Details
  const [businessName, setBusinessName] = useState(user.businessName || 'My Vyapar Store');
  const [businessType, setBusinessType] = useState('Retail & Wholesale');
  const [ownerName, setOwnerName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [email, setEmail] = useState(user.email || '');
  const [address, setAddress] = useState('Main Market Road');
  const [city, setCity] = useState('Mumbai');
  const [stateCode, setStateCode] = useState('27');
  const [pinCode, setPinCode] = useState('400001');

  // Step 2: Set Up Your Business Tax Profile (3 Options: Regular GST, Composition, Unregistered)
  const [gstRegistrationType, setGstRegistrationType] =
    useState<GstRegistrationType>('regular');
  const [gstin, setGstin] = useState('');
  const [legalName, setLegalName] = useState(user.businessName || 'My Vyapar Store');
  const [tradeName, setTradeName] = useState(user.businessName || 'My Vyapar Store');
  const [pan, setPan] = useState('');
  const [principalPlace, setPrincipalPlace] = useState('Mumbai');
  const [registrationDate, setRegistrationDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [taxFilingFrequency, setTaxFilingFrequency] =
    useState<TaxFilingFrequency>('monthly');
  const [compositionRate, setCompositionRate] = useState<number>(1);
  const [gstCertificateUrl, setGstCertificateUrl] = useState<string>('');
  const [compositionDeclarationAccepted, setCompositionDeclarationAccepted] =
    useState<boolean>(true);
  const [unregisteredDeclarationAccepted, setUnregisteredDeclarationAccepted] =
    useState<boolean>(true);

  // Step 3: Invoice Settings
  const [invoicePrefix, setInvoicePrefix] = useState('VY-2026-');
  const [startingInvoiceNo, setStartingInvoiceNo] = useState<number>(101);
  const [defaultTaxMode, setDefaultTaxMode] = useState<'exclusive' | 'inclusive'>('inclusive');
  const [defaultPaymentMethods] = useState<string[]>(['upi', 'cash', 'card']);

  // Live GSTIN validation
  const gstinValidation = useMemo(() => {
    if (gstRegistrationType === 'unregistered') {
      return {
        isValidFormat: true,
        matchesSelectedState: true,
        verificationNotice: 'GSTIN is not mandatory for Unregistered / Non-GST businesses.',
      };
    }
    return validateIndianGstin(gstin, stateCode);
  }, [gstRegistrationType, gstin, stateCode]);

  const handleGstinInput = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    setGstin(clean);
    if (clean.length >= 2) {
      const st = clean.slice(0, 2);
      if (INDIAN_STATES.some((s) => s.code === st)) {
        setStateCode(st);
      }
    }
    if (clean.length >= 12) {
      setPan(clean.slice(2, 12));
    }
  };

  const handleCertificateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setGstCertificateUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectGstOption = (type: GstRegistrationType) => {
    setGstRegistrationType(type);
    setValidationError(null);
    if (type === 'regular') {
      setInvoicePrefix('GST-26-');
    } else if (type === 'composition') {
      setInvoicePrefix('BOS-26-');
    } else {
      setInvoicePrefix('COM-26-');
    }
  };

  const handleNext = () => {
    setValidationError(null);
    if (step === 1) {
      if (!businessName.trim()) {
        setValidationError('Please enter your business name.');
        return;
      }
      if (!legalName.trim()) setLegalName(businessName.trim());
      if (!tradeName.trim()) setTradeName(businessName.trim());
      setStep(2);
    } else if (step === 2) {
      if (gstRegistrationType === 'regular' || gstRegistrationType === 'composition') {
        if (!gstinValidation.isValidFormat || !gstinValidation.matchesSelectedState) {
          setValidationError(
            gstinValidation.error ||
              'Please enter a valid 15-digit GSTIN matching your selected Business State.'
          );
          return;
        }
        if (!legalName.trim()) {
          setValidationError('Please enter your Legal Business Name.');
          return;
        }
        if (gstRegistrationType === 'composition' && !compositionDeclarationAccepted) {
          setValidationError('Please accept the Composition Scheme statutory declaration.');
          return;
        }
      } else if (gstRegistrationType === 'unregistered') {
        if (!unregisteredDeclarationAccepted) {
          setValidationError(
            'Please confirm the Unregistered / Non-GST declaration to proceed.'
          );
          return;
        }
      }
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      setStep(5);
    } else if (step === 5) {
      finishOnboarding(migrationPreference);
    }
  };

  const finishOnboarding = (
    prefOverride?: 'import_data' | 'opening_balances' | 'start_fresh' | 'skipped'
  ) => {
    const stateObj = INDIAN_STATES.find((s) => s.code === stateCode);
    const isRegistered = gstRegistrationType !== 'unregistered';
    onComplete({
      businessName: businessName.trim(),
      businessType,
      ownerName: ownerName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      city: city.trim(),
      state: stateObj?.name || 'Maharashtra',
      stateCode,
      pinCode: pinCode.trim(),
      isGstRegistered: isRegistered,
      gstRegistrationType,
      gstin: isRegistered ? gstin.trim().toUpperCase() : undefined,
      legalName: legalName.trim() || businessName.trim(),
      tradeName: tradeName.trim() || businessName.trim(),
      pan: pan.trim().toUpperCase() || undefined,
      principalPlaceOfBusiness: principalPlace.trim() || city.trim(),
      registrationEffectiveDate: registrationDate,
      gstCertificateUrl: gstCertificateUrl || undefined,
      taxFilingFrequency:
        gstRegistrationType === 'regular'
          ? taxFilingFrequency
          : gstRegistrationType === 'composition'
          ? 'cmp08_quarterly'
          : 'not_applicable',
      compositionRate:
        gstRegistrationType === 'composition' ? compositionRate : undefined,
      compositionDeclarationAccepted:
        gstRegistrationType === 'composition' ? compositionDeclarationAccepted : undefined,
      unregisteredDeclarationAccepted:
        gstRegistrationType === 'unregistered'
          ? unregisteredDeclarationAccepted
          : undefined,
      invoicePrefix: invoicePrefix.trim(),
      startingInvoiceNo,
      defaultTaxMode,
      defaultPaymentMethods,
      migrationPreference: prefOverride || migrationPreference,
    });
  };

  const stepsConfig = [
    { num: 1, label: 'Business Details', icon: Building },
    { num: 2, label: 'Tax Profile', icon: ShieldCheck },
    { num: 3, label: 'Invoice Setup', icon: FileText },
    { num: 4, label: 'Previous Data', icon: Database },
    { num: 5, label: 'Ready', icon: CheckCircle2 },
  ];

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-6 bg-[#F8FAFC] dark:bg-[#12181F] text-[#2D3436] dark:text-[#F5F6FA] font-sans">
      <div className="w-full max-w-4xl bg-white dark:bg-[#1E272E] rounded-3xl border border-slate-200 dark:border-[#2A3642] shadow-xl p-6 sm:p-8 space-y-6">
        {/* Top Header & Brand */}
        <div className="text-center space-y-1.5 flex flex-col items-center">
          <div className="h-12 rounded-2xl bg-white p-1 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
            <img
              src="/vyaparise-logo.jpg"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src =
                  '/assets/aistudio/Screenshot_2026-10-21-21-53-26-20_96b26121e545231a3c569311a54cda96_8be828af.jpg';
              }}
              alt="VYAPARRISE Logo"
              className="h-full w-auto object-contain rounded-xl"
            />
          </div>
          <p className="text-xs font-bold text-[#0984E3] dark:text-[#00CEC9]">
            VYAPARRISE · Har Business Ki Udaan
          </p>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {step === 2
              ? 'Set Up Your Business Tax Profile'
              : step === 4
              ? 'Previous Business Data'
              : `Welcome to VYAPARRISE, ${user.name}!`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {step === 2
              ? "Select your business's current GST registration status to configure billing and compliance correctly."
              : step === 4
              ? 'Do you already have business records that you want to transfer to VYAPARRISE?'
              : "Let's configure your business workspace in 5 structured steps."}
          </p>
        </div>

        {/* Stepper Progress Bar */}
        <div className="py-1">
          <div className="grid grid-cols-5 items-center relative">
            <div className="absolute left-[10%] right-[10%] top-1/2 -translate-y-1/2 h-1 bg-slate-200 dark:bg-[#2A3642] -z-0" />
            <div
              className="absolute left-[10%] top-1/2 -translate-y-1/2 h-1 bg-[#0984E3] transition-all duration-300 -z-0"
              style={{
                width:
                  step === 1
                    ? '0%'
                    : step === 2
                    ? '20%'
                    : step === 3
                    ? '40%'
                    : step === 4
                    ? '60%'
                    : '80%',
              }}
            />

            {stepsConfig.map((s) => {
              const isCompleted = step > s.num;
              const isCurrent = step === s.num;
              const Icon = s.icon;
              return (
                <div key={s.num} className="flex flex-col items-center relative z-10">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs transition-all duration-300 ${
                      isCompleted
                        ? 'bg-[#00B894] text-white'
                        : isCurrent
                        ? 'bg-[#0984E3] text-white ring-4 ring-[#0984E3]/20'
                        : 'bg-slate-100 dark:bg-[#2A3642] text-slate-500 border border-slate-200 dark:border-[#2A3642]'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-bold mt-1.5 text-center ${
                      isCurrent
                        ? 'text-[#0984E3] dark:text-[#00CEC9]'
                        : isCompleted
                        ? 'text-[#00B894]'
                        : 'text-slate-500'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {validationError && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold">
            {validationError}
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 1: BUSINESS DETAILS                                            */}
        {/* =================================================================== */}
        {step === 1 && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Business / Trade Name *
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => {
                    setBusinessName(e.target.value);
                    setTradeName(e.target.value);
                  }}
                  placeholder="e.g. Balaji Enterprises"
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Business Category
                </label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                >
                  <option value="retailer">Retail Shop / Kirana</option>
                  <option value="restaurant">Restaurant / Cafe / Food POS</option>
                  <option value="wholesaler">Wholesale &amp; Distribution</option>
                  <option value="Retail & Wholesale">Retail &amp; Wholesale</option>
                  <option value="Pharmacy">Pharmacy / Medical</option>
                  <option value="Electronics">Electronics &amp; Hardware</option>
                  <option value="Apparel">Textiles &amp; Garments</option>
                  <option value="service">Services &amp; Consultancy</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Owner / Proprietor Name *
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Mobile Number (OTP Verified) *
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Complete Business Address *
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Shop No., Street, Landmark"
                className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  City / Principal Place
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setPrincipalPlace(e.target.value);
                  }}
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Business State *
                </label>
                <select
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  PIN Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full h-10 px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                />
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 2: SET UP YOUR BUSINESS TAX PROFILE (3 LARGE CARDS)            */}
        {/* =================================================================== */}
        {step === 2 && (
          <div className="space-y-5 pt-1">
            {/* Three Large Selection Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* OPTION A: Regular GST Registered */}
              <button
                type="button"
                onClick={() => handleSelectGstOption('regular')}
                className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                  gstRegistrationType === 'regular'
                    ? 'border-[#0984E3] bg-[#0984E3]/10 ring-2 ring-[#0984E3]/20'
                    : 'border-slate-200 dark:border-[#2A3642] hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#0984E3] dark:text-[#00CEC9]">
                      Option A
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        gstRegistrationType === 'regular'
                          ? 'bg-[#0984E3] border-[#0984E3] text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {gstRegistrationType === 'regular' && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Regular GST Registered
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    For businesses registered under the regular GST scheme.
                  </p>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
                    <li>• GST Tax Invoice (CGST/SGST &amp; IGST)</li>
                    <li>• GSTR-1, GSTR-3B, GSTR-2B &amp; ITC</li>
                    <li>• Interstate &amp; Intrastate supplies</li>
                  </ul>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[10px] font-bold text-[#0984E3]">
                  Issues: TAX INVOICE
                </div>
              </button>

              {/* OPTION B: Composition Scheme */}
              <button
                type="button"
                onClick={() => handleSelectGstOption('composition')}
                className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                  gstRegistrationType === 'composition'
                    ? 'border-[#0984E3] bg-[#0984E3]/10 ring-2 ring-[#0984E3]/20'
                    : 'border-slate-200 dark:border-[#2A3642] hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      Option B
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        gstRegistrationType === 'composition'
                          ? 'bg-[#0984E3] border-[#0984E3] text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {gstRegistrationType === 'composition' && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Composition Scheme
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    For businesses registered under the GST Composition Scheme.
                  </p>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
                    <li>• Issues Bill of Supply (0% tax charged)</li>
                    <li>• Composition turnover return reports</li>
                    <li>• Blocks interstate outward goods sales</li>
                  </ul>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[10px] font-bold text-amber-600">
                  Issues: BILL OF SUPPLY
                </div>
              </button>

              {/* OPTION C: Unregistered / Non-GST Business */}
              <button
                type="button"
                onClick={() => handleSelectGstOption('unregistered')}
                className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                  gstRegistrationType === 'unregistered'
                    ? 'border-[#0984E3] bg-[#0984E3]/10 ring-2 ring-[#0984E3]/20'
                    : 'border-slate-200 dark:border-[#2A3642] hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      Option C
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        gstRegistrationType === 'unregistered'
                          ? 'bg-[#0984E3] border-[#0984E3] text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {gstRegistrationType === 'unregistered' && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Unregistered / Non-GST
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    For businesses that currently do not have GST registration.
                  </p>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
                    <li>• Normal Commercial Invoice (No GST)</li>
                    <li>• POS, Stock, Khata &amp; P&amp;L Reports</li>
                    <li>• Rule engine guards interstate supply</li>
                  </ul>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[10px] font-bold text-emerald-600">
                  Issues: COMMERCIAL INVOICE
                </div>
              </button>
            </div>

            {/* Dynamic Fields Based on Selected Option */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] space-y-4">
              {gstRegistrationType !== 'unregistered' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        15-Digit GSTIN *
                      </label>
                      <input
                        type="text"
                        maxLength={15}
                        value={gstin}
                        onChange={(e) => handleGstinInput(e.target.value)}
                        placeholder="e.g. 27AABCU9603R1ZM"
                        className="w-full h-10 px-3 text-sm font-mono uppercase rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                      <p
                        className={`text-[11px] mt-1 font-medium ${
                          gstinValidation.isValidFormat && gstinValidation.matchesSelectedState
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {gstinValidation.error || gstinValidation.verificationNotice}
                      </p>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Registration Date *
                      </label>
                      <input
                        type="date"
                        value={registrationDate}
                        onChange={(e) => setRegistrationDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Legal Business Name *
                      </label>
                      <input
                        type="text"
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                        placeholder="As on GST Registration Certificate"
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Trade Name *
                      </label>
                      <input
                        type="text"
                        value={tradeName}
                        onChange={(e) => setTradeName(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Business PAN *
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        value={pan}
                        onChange={(e) => setPan(e.target.value.toUpperCase())}
                        placeholder="AABCU9603R"
                        className="w-full h-10 px-3 font-mono uppercase rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Principal Place of Business
                      </label>
                      <input
                        type="text"
                        value={principalPlace}
                        onChange={(e) => setPrincipalPlace(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                    </div>

                    {gstRegistrationType === 'regular' ? (
                      <div>
                        <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                          Tax Filing Frequency
                        </label>
                        <select
                          value={taxFilingFrequency}
                          onChange={(e) =>
                            setTaxFilingFrequency(e.target.value as TaxFilingFrequency)
                          }
                          className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                        >
                          <option value="monthly">Monthly (Regular GSTR-1 &amp; 3B)</option>
                          <option value="quarterly_qrmp">Quarterly (QRMP Scheme)</option>
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                          Composition Tax Rate
                        </label>
                        <select
                          value={compositionRate}
                          onChange={(e) => setCompositionRate(Number(e.target.value))}
                          className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                        >
                          <option value={1}>Trader / Manufacturer (1%)</option>
                          <option value={5}>Restaurant Service (5%)</option>
                          <option value={6}>Service Provider u/s 10(2A) (6%)</option>
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        GST Registration Certificate (Optional)
                      </label>
                      <label className="w-full h-10 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E272E] flex items-center justify-between cursor-pointer">
                        <span className="truncate text-slate-500">
                          {gstCertificateUrl ? 'Certificate Attached ✓' : 'Upload REG-06 PDF/Image'}
                        </span>
                        <Upload className="w-4 h-4 text-[#0984E3]" />
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={handleCertificateUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {gstRegistrationType === 'composition' && (
                    <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={compositionDeclarationAccepted}
                        onChange={(e) => setCompositionDeclarationAccepted(e.target.checked)}
                        className="mt-0.5 rounded"
                      />
                      <span className="text-slate-800 dark:text-slate-200">
                        <strong>Composition Scheme Declaration:</strong> I confirm that my business
                        is registered under the GST Composition Scheme and will issue Bills of
                        Supply without collecting GST separately from customers or making prohibited
                        interstate outward goods supplies.
                      </span>
                    </label>
                  )}
                </>
              ) : (
                <div className="space-y-3.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        PAN (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={10}
                        value={pan}
                        onChange={(e) => setPan(e.target.value.toUpperCase())}
                        placeholder="Optional 10-char PAN"
                        className="w-full h-10 px-3 font-mono uppercase rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Business Start Date (Optional)
                      </label>
                      <input
                        type="date"
                        value={registrationDate}
                        onChange={(e) => setRegistrationDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#1E272E] text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unregisteredDeclarationAccepted}
                      onChange={(e) => setUnregisteredDeclarationAccepted(e.target.checked)}
                      className="mt-0.5 rounded"
                    />
                    <span className="text-slate-800 dark:text-slate-200 leading-relaxed">
                      <strong>Mandatory Non-GST Declaration:</strong> &ldquo;
                      {GST_STATUTORY_RULES_CONFIG.unregistered.mandatoryDeclaration}&rdquo;
                    </span>
                  </label>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 3: INVOICE SETTINGS                                            */}
        {/* =================================================================== */}
        {step === 3 && (
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Default Invoice Series Prefix
                </label>
                <input
                  type="text"
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                  placeholder="e.g. VY-2026-"
                  className="w-full h-10 px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Starting Invoice Number
                </label>
                <input
                  type="number"
                  value={startingInvoiceNo}
                  onChange={(e) => setStartingInvoiceNo(Number(e.target.value) || 1)}
                  className="w-full h-10 px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-[#2A3642] bg-white dark:bg-[#182026] text-slate-900 dark:text-white outline-none focus:border-[#0984E3]"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0984E3]/10 border border-[#0984E3]/20 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Configured Document Format &amp; First Number:
              </span>
              <span className="font-mono font-bold text-[#0984E3] dark:text-[#00CEC9]">
                {gstRegistrationType === 'regular'
                  ? 'TAX INVOICE'
                  : gstRegistrationType === 'composition'
                  ? 'BILL OF SUPPLY'
                  : 'COMMERCIAL INVOICE'}{' '}
                · {invoicePrefix}
                {String(startingInvoiceNo).padStart(4, '0')}
              </span>
            </div>

            {gstRegistrationType === 'regular' && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Default GST Pricing Mode
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDefaultTaxMode('inclusive')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      defaultTaxMode === 'inclusive'
                        ? 'border-[#0984E3] bg-[#0984E3]/10 font-bold text-[#0984E3]'
                        : 'border-slate-200 dark:border-[#2A3642] text-slate-500'
                    }`}
                  >
                    <p className="text-xs">MRP / GST Inclusive</p>
                    <p className="text-[10px] opacity-75">Selling price includes GST</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultTaxMode('exclusive')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      defaultTaxMode === 'exclusive'
                        ? 'border-[#0984E3] bg-[#0984E3]/10 font-bold text-[#0984E3]'
                        : 'border-slate-200 dark:border-[#2A3642] text-slate-500'
                    }`}
                  >
                    <p className="text-xs">GST Exclusive</p>
                    <p className="text-[10px] opacity-75">GST calculated on top of base price</p>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 4: PREVIOUS BUSINESS DATA (DATA MIGRATION CHOICE)              */}
        {/* =================================================================== */}
        {step === 4 && (
          <div className="space-y-4 pt-1">
            <div className="p-4 rounded-2xl bg-[#F5F6FA] dark:bg-[#182026] border border-[#E2E8F0] dark:border-[#2A3642]">
              <p className="text-sm font-bold text-[#1E272E] dark:text-white">
                Do you already have business records that you want to transfer to VYAPARRISE?
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Migration is completely optional during onboarding. You can always import records or enter opening balances later from Settings → Business Settings → Business Data Migration &amp; Opening Balances.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Option A – Import Previous Business Data */}
              <button
                type="button"
                onClick={() => setMigrationPreference('import_data')}
                className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                  migrationPreference === 'import_data'
                    ? 'border-[#0984E3] bg-[#0984E3]/10 ring-2 ring-[#0984E3]/20'
                    : 'border-slate-200 dark:border-[#2A3642] hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0984E3]">
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Option A
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        migrationPreference === 'import_data'
                          ? 'bg-[#0984E3] border-[#0984E3] text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {migrationPreference === 'import_data' && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Import Previous Business Data
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    For businesses that already maintain records in Excel, CSV or supported accounting software exports.
                  </p>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
                    <li>• Ready Excel templates (.xlsx &amp; .csv)</li>
                    <li>• Customers, Suppliers, Products &amp; Stock</li>
                    <li>• Previous Sales &amp; Purchase Bills</li>
                  </ul>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[10px] font-bold text-[#0984E3]">
                  Opens Business Data Migration Workspace
                </div>
              </button>

              {/* Option B – Enter Opening Balances */}
              <button
                type="button"
                onClick={() => setMigrationPreference('opening_balances')}
                className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                  migrationPreference === 'opening_balances'
                    ? 'border-[#0984E3] bg-[#0984E3]/10 ring-2 ring-[#0984E3]/20'
                    : 'border-slate-200 dark:border-[#2A3642] hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#00CEC9]">
                      <Scale className="w-3.5 h-3.5" /> Option B
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        migrationPreference === 'opening_balances'
                          ? 'bg-[#0984E3] border-[#0984E3] text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {migrationPreference === 'opening_balances' && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Enter Opening Balances
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    For businesses that only want to enter their starting financial and stock balances.
                  </p>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
                    <li>• Cash, Bank &amp; Ledger Opening Balances</li>
                    <li>• Branch-Wise Opening Stock</li>
                    <li>• Customer &amp; Supplier Outstandings</li>
                  </ul>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[10px] font-bold text-[#0984E3]">
                  Opens Opening Balances Setup
                </div>
              </button>

              {/* Option C – Start Fresh */}
              <button
                type="button"
                onClick={() => setMigrationPreference('start_fresh')}
                className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                  migrationPreference === 'start_fresh'
                    ? 'border-[#0984E3] bg-[#0984E3]/10 ring-2 ring-[#0984E3]/20'
                    : 'border-slate-200 dark:border-[#2A3642] hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      <Sparkles className="w-3.5 h-3.5" /> Option C
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        migrationPreference === 'start_fresh'
                          ? 'bg-[#0984E3] border-[#0984E3] text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {migrationPreference === 'start_fresh' && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Start Fresh
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    For new businesses or businesses that do not want to transfer previous records yet.
                  </p>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
                    <li>• Zero fake opening balances created</li>
                    <li>• Go directly to billing &amp; dashboard</li>
                    <li>• Migrate anytime later from Settings</li>
                  </ul>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[10px] font-bold text-emerald-600">
                  Launches Clean Dashboard
                </div>
              </button>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setMigrationPreference('skipped');
                  setStep(5);
                }}
                className="text-xs font-bold text-slate-500 hover:text-[#0984E3] underline underline-offset-4 cursor-pointer"
              >
                Skip for Now — I&apos;ll configure previous records later in Settings
              </button>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 5: BUSINESS READY                                              */}
        {/* =================================================================== */}
        {step === 5 && (
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#16A34A]/15 text-[#16A34A] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                Your Tax Profile &amp; Workspace Are Ready!
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                <span className="font-bold text-slate-900 dark:text-white">{businessName}</span> is
                configured with automated GST &amp; interstate transaction compliance.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] max-w-md mx-auto text-left text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Business Name:</span>
                <span className="font-bold">{businessName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Origin State:</span>
                <span className="font-bold">
                  {city}, {INDIAN_STATES.find((s) => s.code === stateCode)?.name} ({stateCode})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tax Registration Profile:</span>
                <span className="font-bold text-[#0984E3]">
                  {gstRegistrationType === 'regular'
                    ? `Regular GST (${gstin})`
                    : gstRegistrationType === 'composition'
                    ? `Composition Scheme (${gstin})`
                    : 'Unregistered / Non-GST'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Default Invoice Format:</span>
                <span className="font-mono font-bold">
                  {gstRegistrationType === 'regular'
                    ? 'TAX INVOICE'
                    : gstRegistrationType === 'composition'
                    ? 'BILL OF SUPPLY'
                    : 'COMMERCIAL INVOICE'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Previous Business Data:</span>
                <span className="font-bold text-[#0984E3]">
                  {migrationPreference === 'import_data'
                    ? 'Import Previous Data (Excel/CSV)'
                    : migrationPreference === 'opening_balances'
                    ? 'Enter Opening Balances'
                    : migrationPreference === 'skipped'
                    ? 'Skipped for Now'
                    : 'Start Fresh'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Actions Bar */}
        <div className="pt-4 border-t border-slate-200 dark:border-[#2A3642] flex items-center justify-between gap-2">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev - 1) as any)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#2A3642] text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {step === 4 && (
              <button
                type="button"
                onClick={() => {
                  setMigrationPreference('skipped');
                  setStep(5);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#2A3642] text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Skip for Now
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold text-xs sm:text-sm shadow-sm transition cursor-pointer"
            >
              <span>
                {step === 5
                  ? migrationPreference === 'import_data'
                    ? 'Create Account & Open Data Migration'
                    : migrationPreference === 'opening_balances'
                    ? 'Create Account & Enter Opening Balances'
                    : 'Launch VYAPARRISE Workspace'
                  : 'Continue'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

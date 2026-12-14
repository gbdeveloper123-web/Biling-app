import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Lock,
  Mail,
  Phone,
  User,
  Building,
  KeyRound,
  X,
  RefreshCw,
  ArrowLeft,
  LogIn,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import { VyaprixBrandingGraphic } from '../../components/VyaprixBrandingGraphic';
import { VyapariseText, LOGO_FALLBACK_PATH, usePlatformBranding } from '../../components/VyapariseLogo';
import {
  safeApiJsonFetch,
  clientAuthenticateUser,
  clientRegisterUser,
  clientVerifyOtp,
  clientForgotPassword,
  clientResetPassword,
} from '../../utils/clientAuthEngine';
import { LegalPoliciesView } from '../LegalPoliciesView';
import {
  CURRENT_LEGAL_POLICY_VERSION,
  LegalPolicyId,
} from '../../data/legalPoliciesData';
import {
  isEmailIdentifier,
  loginWithFirebaseEmail,
  loginWithGoogleFirebase,
  registerWithFirebaseEmail,
  sendFirebasePasswordReset,
  syncFirebaseUserMembership,
} from '../../services/firebaseAuthService';

type AuthMode =
  | 'login'
  | 'signup'
  | 'otp_verify'
  | 'forgot_password'
  | 'reset_password'
  | 'signup_success';

interface AuthViewProps {
  onSuccess: (user: AuthUser, token: string) => void;
  onSuperAdminRoute?: () => void;
  initialMode?: AuthMode;
  onBackToLanding?: () => void;
}

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export const AuthView: React.FC<AuthViewProps> = ({
  onSuccess,
  onSuperAdminRoute,
  initialMode = 'login',
  onBackToLanding,
}) => {
  const branding = usePlatformBranding();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [animating, setAnimating] = useState(false);

  // Form Fields - Login
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Form Fields - Signup
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [optionalUpdatesConsent, setOptionalUpdatesConsent] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [referralValidation, setReferralValidation] = useState<{
    status: 'idle' | 'checking' | 'valid' | 'invalid';
    message?: string;
    referrerName?: string;
  }>({ status: 'idle' });

  // Form Fields - OTP Verification
  const [otpValues, setOtpValues] = useState<string[]>(['', '', '', '', '', '']);
  const [activeIdentifier, setActiveIdentifier] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(30);
  const [canResendOtp, setCanResendOtp] = useState(false);

  // Form Fields - Forgot & Reset Password
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // UI / Async State
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [legalReaderPolicyId] = useState<LegalPolicyId>('terms_and_conditions');
  const [, setLastRegisteredUser] = useState<AuthUser | null>(null);

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if ((mode === 'otp_verify' || mode === 'reset_password') && otpCooldown > 0) {
      timer = setInterval(() => {
        setOtpCooldown((prev) => {
          if (prev <= 1) {
            setCanResendOtp(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [mode, otpCooldown]);

  // Capture ?ref=CODE from referral links on mount and validate against backend
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRef = params.get('ref')?.trim().toUpperCase();
      if (urlRef) {
        setReferralCodeInput(urlRef);
        setMode('signup');
      }
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  useEffect(() => {
    const trimmed = referralCodeInput.trim().toUpperCase();
    if (!trimmed) {
      setReferralValidation({ status: 'idle' });
      return;
    }
    const handle = setTimeout(async () => {
      setReferralValidation({ status: 'checking' });
      try {
        const res = await fetch(`/api/referrals/code/validate?code=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (res.ok && data.valid) {
          setReferralValidation({
            status: 'valid',
            referrerName: data.referrerName || data.referrerBusinessName,
            message: `Verified referral code from ${data.referrerName || data.referrerBusinessName}. Locked permanently on signup.`,
          });
        } else {
          setReferralValidation({
            status: 'invalid',
            message: data.error || 'Referral code not found or inactive.',
          });
        }
      } catch {
        setReferralValidation({ status: 'idle' });
      }
    }, 350);
    return () => clearTimeout(handle);
  }, [referralCodeInput]);

  const switchMode = (newMode: AuthMode) => {
    if (newMode === mode) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setAnimating(true);
    setTimeout(() => {
      setMode(newMode);
      setAnimating(false);
    }, 180);
  };

  // Password validation rules
  const hasMinLength = signupPassword.length >= 8;
  const hasUpperCase = /[A-Z]/.test(signupPassword);
  const hasLowerCase = /[a-z]/.test(signupPassword);
  const hasNumber = /[0-9]/.test(signupPassword);
  const isPasswordValid = hasMinLength && hasUpperCase && hasLowerCase && hasNumber;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const idVal = loginIdentifier.trim();
    const passVal = loginPassword.trim();

    if (!idVal) {
      setErrorMsg('Please enter your mobile number or email address.');
      return;
    }
    if (!passVal) {
      setErrorMsg('Please enter your account password.');
      return;
    }

    setLoading(true);

    try {
      const apiRes = await safeApiJsonFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: idVal, password: passVal, rememberMe }),
      });

      let authData: { success: boolean; user: AuthUser; token: string; error?: string };

      if (apiRes.fallbackToLocal) {
        try {
          authData = clientAuthenticateUser(idVal, passVal);
        } catch (localErr) {
          // Allow existing biliing-app Firebase Auth email users to sign in directly
          if (isEmailIdentifier(idVal)) {
            const fbLogin = await loginWithFirebaseEmail({ email: idVal, password: passVal });
            if (fbLogin.synced && fbLogin.uid) {
              const fbUser: AuthUser = {
                id: fbLogin.uid,
                name: fbLogin.displayName || idVal.split('@')[0],
                email: fbLogin.email || idVal,
                phone: '',
                role: 'owner',
                roles: ['owner'],
                isOwner: true,
                businessId: `biz_${fbLogin.uid.slice(0, 10)}`,
                businessName: `${fbLogin.displayName || 'My'} Business`,
                isVerified: Boolean(fbLogin.emailVerified),
                onboardingComplete: true,
              };
              authData = { success: true, user: fbUser, token: `fb_${fbLogin.uid}` };
            } else {
              throw localErr;
            }
          } else {
            throw localErr;
          }
        }
      } else if (!apiRes.ok || !apiRes.data?.success) {
        try {
          authData = clientAuthenticateUser(idVal, passVal);
        } catch {
          if (isEmailIdentifier(idVal)) {
            const fbLogin = await loginWithFirebaseEmail({ email: idVal, password: passVal });
            if (fbLogin.synced && fbLogin.uid) {
              const fbUser: AuthUser = {
                id: fbLogin.uid,
                name: fbLogin.displayName || idVal.split('@')[0],
                email: fbLogin.email || idVal,
                phone: '',
                role: 'owner',
                roles: ['owner'],
                isOwner: true,
                businessId: `biz_${fbLogin.uid.slice(0, 10)}`,
                businessName: `${fbLogin.displayName || 'My'} Business`,
                isVerified: Boolean(fbLogin.emailVerified),
                onboardingComplete: true,
              };
              authData = { success: true, user: fbUser, token: `fb_${fbLogin.uid}` };
            } else {
              throw new Error(apiRes.data?.error || fbLogin.error || 'Invalid credentials. Please verify and try again.');
            }
          } else {
            throw new Error(apiRes.data?.error || 'Invalid credentials. Please verify and try again.');
          }
        }
      } else {
        authData = apiRes.data;
      }

      // Synchronize Firebase Auth session on biliing-app whenever user has an email address
      const authEmail = isEmailIdentifier(idVal) ? idVal : authData.user.email;
      if (authEmail && isEmailIdentifier(authEmail)) {
        void loginWithFirebaseEmail({
          email: authEmail,
          password: passVal,
          companyId: authData.user.businessId,
          fullName: authData.user.name,
          phone: authData.user.phone,
          businessName: authData.user.businessName,
        });
      }

      setSuccessMsg('Login successful! Redirecting to workspace...');

      if (rememberMe) {
        localStorage.setItem('vyaprix_auth_token', authData.token);
        localStorage.setItem('vyaprix_auth_user', JSON.stringify(authData.user));
      } else {
        sessionStorage.setItem('vyaprix_auth_token', authData.token);
        sessionStorage.setItem('vyaprix_auth_user', JSON.stringify(authData.user));
      }

      setTimeout(() => {
        if (authData.user.role === 'super_admin' && onSuperAdminRoute) {
          onSuperAdminRoute();
        } else {
          onSuccess(authData.user, authData.token);
        }
      }, 450);
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to login. Please verify your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!businessName.trim()) {
      setErrorMsg('Please enter your business or shop name.');
      return;
    }
    const cleanPhone = signupPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isPasswordValid) {
      setErrorMsg('Please fulfill all password security requirements.');
      return;
    }
    if (signupPassword !== confirmPassword) {
      setErrorMsg('Password confirmation does not match.');
      return;
    }
    if (!agreeTerms) {
      setErrorMsg(
        'Please agree to the Terms & Conditions and acknowledge the Privacy Policy to create your account.'
      );
      return;
    }

    if (referralCodeInput.trim() && referralValidation.status === 'invalid') {
      setErrorMsg(referralValidation.message || 'Please enter a valid referral code or leave it blank.');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        fullName: fullName.trim(),
        businessName: businessName.trim(),
        phone: signupPhone.trim(),
        email: signupEmail.trim() || undefined,
        password: signupPassword,
        referralCode: referralCodeInput.trim().toUpperCase() || undefined,
      };

      const apiRes = await safeApiJsonFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let data: { success: boolean; user: AuthUser; otp?: string; error?: string };

      if (apiRes.fallbackToLocal) {
        data = clientRegisterUser(payload);
      } else if (!apiRes.ok || !apiRes.data?.success) {
        throw new Error(apiRes.data?.error || 'Failed to create your account.');
      } else {
        data = apiRes.data;
        try {
          clientRegisterUser(payload);
        } catch {}
      }

      // Register in biliing-app Firebase Authentication when email is supplied (sends email verification, never duplicates)
      if (signupEmail.trim() && isEmailIdentifier(signupEmail.trim())) {
        await registerWithFirebaseEmail({
          email: signupEmail.trim(),
          password: signupPassword,
          fullName: fullName.trim(),
          phone: signupPhone.trim(),
          companyId: data.user?.businessId || 'biz_01',
          businessName: businessName.trim(),
        }).catch(() => {});
      }

      const consentPayload = {
        userId: data.user?.id || `usr_${Date.now()}`,
        identifier: signupEmail.trim() || signupPhone.trim(),
        userName: fullName.trim(),
        policyVersion: CURRENT_LEGAL_POLICY_VERSION,
        acceptedTermsAndPrivacy: true,
        confirmedMinimumAge18: true,
        optionalAnalyticsAndUpdatesConsent: optionalUpdatesConsent,
        optionalStoragePreferencesConsent: true,
        acceptedAt: new Date().toISOString(),
        source: 'signup' as const,
      };
      try {
        localStorage.setItem('vyaparrise_legal_consent_v2', JSON.stringify(consentPayload));
        fetch('/api/compliance/consents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(consentPayload),
        }).catch(() => {});
      } catch {}

      setLastRegisteredUser(data.user);
      setActiveIdentifier(signupPhone.trim());
      setOtpCooldown(30);
      setCanResendOtp(false);

      if (data.otp) {
        const digits = data.otp.slice(0, 6).split('');
        setOtpValues(digits.concat(Array(6 - digits.length).fill('')));
      }

      switchMode('otp_verify');
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const newOtp = [...otpValues];
    newOtp[index] = digit;
    setOtpValues(newOtp);

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpValues[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;

    const newOtp = [...otpValues];
    for (let i = 0; i < 6; i++) {
      newOtp[i] = pasted[i] || '';
    }
    setOtpValues(newOtp);
    const nextIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[nextIdx]?.focus();
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const fullCode = otpValues.join('');
    if (fullCode.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit verification code.');
      return;
    }

    setLoading(true);

    try {
      const apiRes = await safeApiJsonFetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: activeIdentifier, otp: fullCode }),
      });

      let data: { success: boolean; user: AuthUser; token: string; error?: string };

      if (apiRes.fallbackToLocal) {
        data = clientVerifyOtp(activeIdentifier, fullCode);
      } else if (!apiRes.ok || !apiRes.data?.success) {
        try {
          data = clientVerifyOtp(activeIdentifier, fullCode);
        } catch {
          throw new Error(apiRes.data?.error || 'Invalid code. Please try again.');
        }
      } else {
        data = apiRes.data;
      }

      localStorage.setItem('vyaprix_auth_token', data.token);
      localStorage.setItem('vyaprix_auth_user', JSON.stringify(data.user));

      setSuccessMsg('Mobile verified successfully! Preparing business setup...');
      setTimeout(() => {
        onSuccess(data.user, data.token);
      }, 650);
    } catch (err: any) {
      setErrorMsg(err.message || 'Verification failed. Try entering 123456.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResendOtp || loading) return;
    setErrorMsg(null);
    setLoading(true);

    try {
      const apiRes = await safeApiJsonFetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: activeIdentifier }),
      });

      const otpCode = apiRes.fallbackToLocal ? '123456' : apiRes.data?.otp || '123456';
      if (!apiRes.fallbackToLocal && (!apiRes.ok || !apiRes.data?.success)) {
        throw new Error(apiRes.data?.error || 'Failed to resend code');
      }

      setOtpCooldown(30);
      setCanResendOtp(false);
      setSuccessMsg(apiRes.data?.message || 'New verification code sent!');
      if (otpCode) {
        const digits = otpCode.slice(0, 6).split('');
        setOtpValues(digits.concat(Array(6 - digits.length).fill('')));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to resend code.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!forgotIdentifier.trim()) {
      setErrorMsg('Please enter your registered mobile number or email.');
      return;
    }

    setLoading(true);
    try {
      const apiRes = await safeApiJsonFetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: forgotIdentifier.trim() }),
      });

      let data: { success: boolean; otp?: string; error?: string };
      if (apiRes.fallbackToLocal) {
        data = clientForgotPassword(forgotIdentifier.trim());
      } else if (!apiRes.ok || !apiRes.data?.success) {
        try {
          data = clientForgotPassword(forgotIdentifier.trim());
        } catch {
          throw new Error(apiRes.data?.error || 'Account not found with this identifier.');
        }
      } else {
        data = apiRes.data;
      }

      let fbResetSent = false;
      if (isEmailIdentifier(forgotIdentifier.trim())) {
        const fbReset = await sendFirebasePasswordReset(forgotIdentifier.trim());
        fbResetSent = fbReset.sent;
      }

      setActiveIdentifier(forgotIdentifier.trim());
      setSuccessMsg(
        fbResetSent
          ? 'Password reset email sent via Firebase (biliing-app) & reset code generated!'
          : 'Reset code sent! Please check your SMS / email.'
      );
      if (data.otp) {
        setResetOtp(data.otp);
      }
      switchMode('reset_password');
    } catch (err: any) {
      setErrorMsg(err.message || 'Password reset request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!resetOtp.trim()) {
      setErrorMsg('Please enter the 6-digit reset code.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      const apiRes = await safeApiJsonFetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: activeIdentifier,
          otp: resetOtp.trim(),
          newPassword,
        }),
      });

      if (apiRes.fallbackToLocal) {
        clientResetPassword(activeIdentifier, resetOtp.trim(), newPassword);
      } else if (!apiRes.ok || !apiRes.data?.success) {
        try {
          clientResetPassword(activeIdentifier, resetOtp.trim(), newPassword);
        } catch {
          throw new Error(apiRes.data?.error || 'Failed to reset password.');
        }
      } else {
        try {
          clientResetPassword(activeIdentifier, resetOtp.trim(), newPassword);
        } catch {}
      }

      setSuccessMsg('Password reset successfully! Please login with your new password.');
      setTimeout(() => {
        setLoginIdentifier(activeIdentifier);
        setLoginPassword(newPassword);
        switchMode('login');
      }, 1100);
    } catch (err: any) {
      setErrorMsg(err.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  // Quick Demo Autofills
  const fillDemoMerchant = () => {
    setLoginIdentifier('9820123456');
    setLoginPassword('Vyaprix@2026');
    setErrorMsg(null);
  };

  const fillDemoStaffManager = () => {
    setLoginIdentifier('9820556677');
    setLoginPassword('Staff@123');
    setErrorMsg(null);
  };

  const fillDemoStaffCashier = () => {
    setLoginIdentifier('9820778899');
    setLoginPassword('Staff@123');
    setErrorMsg(null);
  };

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const fbRes = await loginWithGoogleFirebase();
      if (!fbRes.synced || !fbRes.uid) {
        setErrorMsg(
          fbRes.error ||
            'Google Sign-In could not complete. Ensure Google provider & this domain are enabled in biliing-app Firebase Console.'
        );
        return;
      }

      const companyId = `biz_${fbRes.uid.slice(0, 10)}`;
      const isPlatformSuperAdmin =
        fbRes.email?.toLowerCase() === 'gbdeveloper123@gmail.com' && Boolean(fbRes.emailVerified);

      const googleAuthUser: AuthUser = {
        id: fbRes.uid,
        name: fbRes.displayName || fbRes.email?.split('@')[0] || 'Google User',
        email: fbRes.email || '',
        phone: '',
        role: isPlatformSuperAdmin ? 'super_admin' : 'owner',
        roles: [isPlatformSuperAdmin ? 'owner' : 'owner'],
        isOwner: true,
        businessId: companyId,
        businessName: `${fbRes.displayName || 'My'} Business`,
        isVerified: Boolean(fbRes.emailVerified),
        onboardingComplete: true,
      };

      await syncFirebaseUserMembership({
        uid: fbRes.uid,
        companyId,
        name: googleAuthUser.name,
        email: googleAuthUser.email,
        role: googleAuthUser.role,
        businessName: googleAuthUser.businessName,
      });

      const sessionToken = `fb_google_${fbRes.uid}`;
      localStorage.setItem('vyaprix_auth_token', sessionToken);
      localStorage.setItem('vyaprix_auth_user', JSON.stringify(googleAuthUser));

      setSuccessMsg(`Signed in via Firebase Auth (${googleAuthUser.email})! Loading workspace...`);
      setTimeout(() => {
        if (isPlatformSuperAdmin && onSuperAdminRoute) {
          onSuperAdminRoute();
        } else {
          onSuccess(googleAuthUser, sessionToken);
        }
      }, 350);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const openLegalPath = (path: string) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white dark:bg-[#141B20] text-[#1E272E] dark:text-[#F5F6FA] font-sans selection:bg-[#0984E3] selection:text-white relative overflow-x-hidden">
      {/* Optional Back to Home Floating Button */}
      {onBackToLanding && (
        <button
          type="button"
          onClick={onBackToLanding}
          className="fixed lg:absolute top-3.5 right-4 lg:left-auto lg:right-6 z-40 px-3 py-1.5 rounded-lg bg-white/95 dark:bg-slate-800/95 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-xs hover:border-[#0984E3] hover:text-[#0984E3] transition flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>
      )}

      {/* LEFT PANEL: Vibrant Blue SaaS Hero & 3D Workspace Illustration (~64% Desktop) */}
      <div className="hidden lg:block lg:w-[58%] xl:w-[64%] min-h-screen shrink-0 relative">
        <VyaprixBrandingGraphic mode={mode} />
      </div>

      {/* MOBILE TOP BRAND STRIP (Shown only on < lg screens) */}
      <div className="lg:hidden w-full px-5 py-4 bg-gradient-to-r from-[#0052CC] via-[#0074E8] to-[#00AEF2] text-white flex items-center gap-3 shrink-0">
        <div className="w-10 h-10 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
          <img
            src={branding.logoIconUrl}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
            }}
            alt={`${branding.appName} Logo`}
            className="w-full h-full object-contain rounded"
          />
        </div>
        <div>
          <VyapariseText size="sm" theme="on-dark" />
          <p className="text-[11px] text-white/85 mt-1">Run Your Business Smarter</p>
        </div>
      </div>

      {/* RIGHT PANEL: Clean Crisp White Auth Panel (~36% Desktop) */}
      <div className="w-full lg:w-[42%] xl:w-[36%] min-h-[calc(100vh-68px)] lg:min-h-screen flex flex-col justify-center px-6 py-8 sm:px-10 lg:px-10 xl:px-12 bg-white dark:bg-[#141B20] overflow-y-auto">
        <div className="w-full max-w-[380px] mx-auto my-auto">
          {/* Mode Switcher Segmented Tabs (Login / Sign Up) */}
          {(mode === 'login' || mode === 'signup') && (
            <div className="mb-7">
              <div className="bg-[#F1F5F9] dark:bg-slate-800/90 p-1 rounded-xl grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2.5 px-4 text-xs sm:text-[13px] font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-[#0984E3] text-white shadow-sm'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E272E] dark:hover:text-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-2.5 px-4 text-xs sm:text-[13px] font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-[#0984E3] text-white shadow-sm'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E272E] dark:hover:text-white'
                  }`}
                >
                  <span>Sign Up</span>
                </button>
              </div>
            </div>
          )}

          {/* Animated Inner Form Container */}
          <div
            className={`w-full transition-all duration-200 ${
              animating ? 'opacity-0 translate-y-1' : 'opacity-100 translate-y-0'
            }`}
          >
            {/* Global Error Alert */}
            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-[#DC2626] text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="flex-1 leading-snug">{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="text-red-400 hover:text-red-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Global Success Alert */}
            {successMsg && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[#16A34A] text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="flex-1 leading-snug">{successMsg}</span>
              </div>
            )}

            {/* =============================================================== */}
            {/* STATE 1: LOGIN FORM                                             */}
            {/* =============================================================== */}
            {mode === 'login' && (
              <div>
                <div className="text-left mb-6">
                  <h1 className="text-[26px] font-extrabold text-[#1E272E] dark:text-white tracking-tight leading-tight flex items-center gap-2">
                    <span>Welcome Back</span>
                    <span aria-hidden="true">👋</span>
                  </h1>
                  <p className="text-[13px] text-[#64748B] dark:text-slate-400 mt-1.5">
                    Login to your VYAPARRISE account to continue.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4 text-left">
                  {/* Mobile Number or Email */}
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1.5">
                      Mobile Number or Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="Enter mobile number or email"
                        autoComplete="username"
                        className="w-full h-11 pl-10 pr-3.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="w-full h-11 pl-10 pr-10 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E272E] dark:hover:text-white p-1 cursor-pointer"
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Remember Me & Forgot Password */}
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none text-[#475569] dark:text-slate-300 font-medium">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-[#CBD5E1] accent-[#0984E3] cursor-pointer"
                      />
                      <span>Remember me</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot_password')}
                      className="font-semibold text-[#0984E3] dark:text-[#00CEC9] hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  {/* Primary Login CTA */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 bg-[#0984E3] hover:bg-[#0073D1] disabled:opacity-60 text-white font-semibold text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Logging in...</span>
                      </>
                    ) : (
                      <>
                        <span>Login to VYAPARRISE</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* OR Divider */}
                <div className="relative flex items-center justify-center my-5">
                  <div className="border-t border-[#E2E8F0] dark:border-slate-800 w-full" />
                  <span className="bg-white dark:bg-[#141B20] px-3 text-[11px] font-medium text-[#94A3B8] uppercase absolute">
                    OR
                  </span>
                </div>

                {/* Continue with Google */}
                <button
                  type="button"
                  onClick={handleGoogleContinue}
                  className="w-full h-11 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#334155] dark:text-slate-200 font-semibold text-sm rounded-lg transition flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <GoogleIcon className="w-4 h-4" />
                  <span>Continue with Google</span>
                </button>

                {/* Switch to Create Account */}
                <div className="mt-5 text-center text-xs text-[#64748B] dark:text-slate-400">
                  <span>Don't have an account? </span>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-[#0984E3] dark:text-[#00CEC9] hover:underline cursor-pointer"
                  >
                    Create Account
                  </button>
                </div>

                {/* Subtle Quick Demo Credentials & Legal Links */}
                <div className="mt-6 pt-4 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-[#64748B] dark:text-slate-400">
                    <span>Demo fill:</span>
                    <button
                      type="button"
                      onClick={fillDemoMerchant}
                      className="font-semibold text-[#0984E3] hover:underline cursor-pointer"
                    >
                      Owner
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={fillDemoStaffManager}
                      className="font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0984E3] hover:underline cursor-pointer"
                    >
                      Manager
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={fillDemoStaffCashier}
                      className="font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0984E3] hover:underline cursor-pointer"
                    >
                      Cashier
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-x-2 text-[11px] text-[#94A3B8]">
                    <a
                      href="/legal/terms-and-conditions"
                      onClick={(e) => {
                        e.preventDefault();
                        openLegalPath('/legal/terms-and-conditions');
                      }}
                      className="hover:text-[#0984E3] hover:underline"
                    >
                      Terms &amp; Conditions
                    </a>
                    <span aria-hidden="true">·</span>
                    <a
                      href="/legal/privacy-policy"
                      onClick={(e) => {
                        e.preventDefault();
                        openLegalPath('/legal/privacy-policy');
                      }}
                      className="hover:text-[#0984E3] hover:underline"
                    >
                      Privacy Policy
                    </a>
                    <span aria-hidden="true">·</span>
                    <a
                      href="/legal"
                      onClick={(e) => {
                        e.preventDefault();
                        openLegalPath('/legal');
                      }}
                      className="hover:text-[#0984E3] hover:underline"
                    >
                      Legal
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STATE 2: SIGN UP FORM                                           */}
            {/* =============================================================== */}
            {mode === 'signup' && (
              <div>
                <div className="text-left mb-5">
                  <h1 className="text-[24px] font-extrabold text-[#1E272E] dark:text-white tracking-tight leading-tight">
                    Create Account
                  </h1>
                  <p className="text-[13px] text-[#64748B] dark:text-slate-400 mt-1">
                    Set up your VYAPARRISE workspace in minutes.
                  </p>
                </div>

                <form onSubmit={handleSignupSubmit} className="space-y-3 text-left">
                  {/* Name & Business Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your name"
                          className="w-full h-10 pl-9 pr-3 text-xs sm:text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                        Business Name *
                      </label>
                      <div className="relative">
                        <Building className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder="Shop / store name"
                          className="w-full h-10 pl-9 pr-3 text-xs sm:text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Mobile & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                        Mobile Number *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="tel"
                          value={signupPhone}
                          onChange={(e) => setSignupPhone(e.target.value)}
                          placeholder="10-digit mobile"
                          className="w-full h-10 pl-9 pr-3 text-xs sm:text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                        Email <span className="text-[#94A3B8] font-normal">(optional)</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          value={signupEmail}
                          onChange={(e) => setSignupEmail(e.target.value)}
                          placeholder="name@business.com"
                          className="w-full h-10 pl-9 pr-3 text-xs sm:text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional Referral Code (Auto-filled from ?ref= link and locked upon signup) */}
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                      Referral Code <span className="text-[#94A3B8] font-normal">(optional — locked after signup)</span>
                    </label>
                    <input
                      type="text"
                      value={referralCodeInput}
                      onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                      placeholder="e.g. VR-GOLD-4821"
                      className="w-full h-10 px-3 text-xs sm:text-[13px] font-mono uppercase rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                    />
                    {referralValidation.status === 'valid' && (
                      <p className="mt-1 text-[11px] font-semibold text-[#16A34A] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{referralValidation.message}</span>
                      </p>
                    )}
                    {referralValidation.status === 'invalid' && (
                      <p className="mt-1 text-[11px] font-semibold text-[#DC2626] flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{referralValidation.message}</span>
                      </p>
                    )}
                  </div>

                  {/* Password & Confirm */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                        Password *
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showSignupPassword ? 'text' : 'password'}
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          placeholder="Min 8 chars"
                          className="w-full h-10 pl-9 pr-9 text-xs sm:text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword(!showSignupPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E272E] p-1 cursor-pointer"
                          aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                        >
                          {showSignupPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                        Confirm Password *
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full h-10 pl-9 pr-9 text-xs sm:text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E272E] p-1 cursor-pointer"
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Password Strength Indicators */}
                  {signupPassword && (
                    <div className="px-3 py-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-4 gap-1 text-[11px]">
                      <span
                        className={`font-medium ${
                          hasMinLength ? 'text-[#16A34A]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {hasMinLength ? '✓' : '○'} 8+ chars
                      </span>
                      <span
                        className={`font-medium ${
                          hasUpperCase ? 'text-[#16A34A]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {hasUpperCase ? '✓' : '○'} Upper
                      </span>
                      <span
                        className={`font-medium ${
                          hasLowerCase ? 'text-[#16A34A]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {hasLowerCase ? '✓' : '○'} Lower
                      </span>
                      <span
                        className={`font-medium ${
                          hasNumber ? 'text-[#16A34A]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {hasNumber ? '✓' : '○'} Number
                      </span>
                    </div>
                  )}

                  {/* Legal & Optional Consent Checkboxes */}
                  <div className="space-y-2 pt-1 text-[11.5px] text-[#475569] dark:text-slate-300">
                    <label className="flex items-start gap-2 cursor-pointer select-none leading-snug">
                      <input
                        id="signup-agree-terms-checkbox"
                        type="checkbox"
                        checked={agreeTerms}
                        onChange={(e) => setAgreeTerms(e.target.checked)}
                        className="mt-0.5 w-3.5 h-3.5 rounded border-[#CBD5E1] accent-[#0984E3] shrink-0 cursor-pointer"
                      />
                      <span>
                        I agree to the{' '}
                        <a
                          href="/legal/terms-and-conditions"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            openLegalPath('/legal/terms-and-conditions');
                          }}
                          className="text-[#0984E3] dark:text-[#00CEC9] font-semibold hover:underline"
                        >
                          Terms &amp; Conditions
                        </a>{' '}
                        and{' '}
                        <a
                          href="/legal/privacy-policy"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            openLegalPath('/legal/privacy-policy');
                          }}
                          className="text-[#0984E3] dark:text-[#00CEC9] font-semibold hover:underline"
                        >
                          Privacy Policy
                        </a>
                        .
                      </span>
                    </label>

                    <label className="flex items-start gap-2 cursor-pointer select-none text-[#64748B] dark:text-slate-400 leading-snug">
                      <input
                        id="signup-marketing-consent-checkbox"
                        type="checkbox"
                        checked={optionalUpdatesConsent}
                        onChange={(e) => setOptionalUpdatesConsent(e.target.checked)}
                        className="mt-0.5 w-3.5 h-3.5 rounded border-[#CBD5E1] accent-[#0984E3] shrink-0 cursor-pointer"
                      />
                      <span>Receive product tips and promotional updates (optional).</span>
                    </label>
                  </div>

                  {/* Primary Create Account CTA */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 bg-[#0984E3] hover:bg-[#0073D1] disabled:opacity-60 text-white font-semibold text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Creating Account...</span>
                      </>
                    ) : (
                      <>
                        <span>Create VYAPARRISE Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* OR Divider */}
                <div className="relative flex items-center justify-center my-4">
                  <div className="border-t border-[#E2E8F0] dark:border-slate-800 w-full" />
                  <span className="bg-white dark:bg-[#141B20] px-3 text-[11px] font-medium text-[#94A3B8] uppercase absolute">
                    OR
                  </span>
                </div>

                {/* Continue with Google */}
                <button
                  type="button"
                  onClick={handleGoogleContinue}
                  className="w-full h-10.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#334155] dark:text-slate-200 font-semibold text-sm rounded-lg transition flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <GoogleIcon className="w-4 h-4" />
                  <span>Continue with Google</span>
                </button>

                {/* Switch back to Login */}
                <div className="mt-4 text-center text-xs text-[#64748B] dark:text-slate-400">
                  <span>Already have an account? </span>
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#0984E3] dark:text-[#00CEC9] hover:underline cursor-pointer"
                  >
                    Login
                  </button>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STATE 3: OTP VERIFICATION                                       */}
            {/* =============================================================== */}
            {mode === 'otp_verify' && (
              <div className="space-y-5">
                <div className="text-left">
                  <h1 className="text-2xl font-extrabold text-[#1E272E] dark:text-white tracking-tight">
                    Verify Your Account
                  </h1>
                  <p className="text-xs sm:text-[13px] text-[#64748B] dark:text-slate-400 mt-1.5">
                    We sent a 6-digit verification code to{' '}
                    <span className="font-bold text-[#1E272E] dark:text-white font-mono">
                      {activeIdentifier}
                    </span>
                    .
                  </p>
                </div>

                <form onSubmit={handleVerifyOtpSubmit} className="space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    {otpValues.map((val, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={val}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onPaste={idx === 0 ? handleOtpPaste : undefined}
                        className="w-11 h-12 sm:w-12 sm:h-13 text-center text-xl font-extrabold font-mono rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                      />
                    ))}
                  </div>

                  <div className="text-center text-xs text-[#64748B] dark:text-slate-400">
                    {canResendOtp ? (
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        className="font-semibold text-[#0984E3] hover:underline cursor-pointer"
                      >
                        Resend Code
                      </button>
                    ) : (
                      <span>Resend code in {otpCooldown}s</span>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 bg-[#0984E3] hover:bg-[#0073D1] disabled:opacity-60 text-white font-semibold text-sm rounded-lg shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify &amp; Continue</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="text-center text-xs">
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="text-[#64748B] hover:text-[#0984E3] font-semibold cursor-pointer"
                  >
                    ← Change mobile number
                  </button>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STATE 4: FORGOT PASSWORD                                        */}
            {/* =============================================================== */}
            {mode === 'forgot_password' && (
              <div className="space-y-5">
                <div className="text-left">
                  <h1 className="text-2xl font-extrabold text-[#1E272E] dark:text-white tracking-tight">
                    Forgot Password
                  </h1>
                  <p className="text-[13px] text-[#64748B] dark:text-slate-400 mt-1.5">
                    Enter your registered mobile number or email to receive a recovery code.
                  </p>
                </div>

                <form onSubmit={handleForgotPasswordSubmit} className="space-y-4 text-left">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1.5">
                      Mobile Number or Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder="Enter mobile number or email"
                        className="w-full h-11 pl-10 pr-3.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white placeholder-[#94A3B8] focus:border-[#0984E3] focus:ring-2 focus:ring-[#0984E3]/15 transition outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 bg-[#0984E3] hover:bg-[#0073D1] disabled:opacity-60 text-white font-semibold text-sm rounded-lg shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Sending code...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Recovery Code</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 text-center text-xs">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#0984E3] hover:underline cursor-pointer"
                  >
                    ← Back to Login
                  </button>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* STATE 5: RESET PASSWORD                                         */}
            {/* =============================================================== */}
            {mode === 'reset_password' && (
              <div className="space-y-4">
                <div className="text-left">
                  <h1 className="text-2xl font-extrabold text-[#1E272E] dark:text-white tracking-tight">
                    Create New Password
                  </h1>
                  <p className="text-[13px] text-[#64748B] dark:text-slate-400 mt-1">
                    Enter the recovery code sent to {activeIdentifier}.
                  </p>
                </div>

                <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5 text-left">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                      6-Digit Recovery Code
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value)}
                      placeholder="123456"
                      className="w-full h-11 px-3.5 text-sm font-mono tracking-widest rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Create strong new password"
                        className="w-full h-11 pl-10 pr-10 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E272E] p-1 cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-slate-200 mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Confirm new password"
                        className="w-full h-11 pl-10 pr-3.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#1E272E] dark:text-white outline-none focus:border-[#0984E3]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 bg-[#0984E3] hover:bg-[#0073D1] disabled:opacity-60 text-white font-semibold text-sm rounded-lg shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <span>Reset Password</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="text-center text-xs">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#0984E3] hover:underline cursor-pointer"
                  >
                    ← Return to Login
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full 11-Document Bilingual Legal Policies Reader Modal */}
      {showTermsModal && (
        <LegalPoliciesView
          initialPolicyId={legalReaderPolicyId}
          isModal={true}
          onBack={() => setShowTermsModal(false)}
          backLabel={mode === 'signup' ? 'Back to Sign Up' : 'Back to Login'}
          userName={fullName}
          userEmail={signupEmail}
          userPhone={signupPhone}
        />
      )}
    </div>
  );
};

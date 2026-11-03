import React, { useState, useEffect } from 'react';
import {
  Crown,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  LayoutDashboard,
  RotateCcw,
  ShieldCheck,
  X,
  FileText,
  Building2,
} from 'lucide-react';
import {
  playRoyalFanfareSound,
  playCurtainOpeningSound,
  triggerCurtainFireworks,
  triggerHaptic,
  playClickSound,
} from '../utils/motion';

interface Props {
  orderReceipt: {
    orderNumber: string;
    transactionRef: string;
    totalAmount: number;
    totalPaidWithGst?: number;
    businessName: string;
    activatedPlans?: string[];
    activatedTemplates?: string[];
    billingDetails?: {
      billingName: string;
      city?: string;
      state?: string;
      phone?: string;
      gstin?: string | null;
    } | null;
  };
  onOpenDashboard: () => void;
  onViewSubscriptions: () => void;
  onClose: () => void;
}

export const GrandCurtainCelebration: React.FC<Props> = ({
  orderReceipt,
  onOpenDashboard,
  onViewSubscriptions,
  onClose,
}) => {
  // Curtain state: 'closed' -> 'opening' -> 'open'
  const [curtainState, setCurtainState] = useState<'closed' | 'opening' | 'open'>('closed');
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Trigger curtain opening sequence
  const startCurtainOpenSequence = () => {
    setCurtainState('closed');
    setProgress(0);

    // Initial dramatic pause then smooth parting of the curtains
    const openTimer = setTimeout(() => {
      setCurtainState('opening');
      playCurtainOpeningSound();
      playRoyalFanfareSound();
      triggerHaptic('success');
      triggerCurtainFireworks();

      setTimeout(() => {
        setCurtainState('open');
      }, 950);
    }, 450);

    return () => clearTimeout(openTimer);
  };

  useEffect(() => {
    const cleanup = startCurtainOpenSequence();
    return cleanup;
  }, []);

  // Dashboard countdown progress
  useEffect(() => {
    if (curtainState !== 'open' || isPaused) return;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 2.5; // ~3.5 seconds countdown
      });
    }, 85);

    return () => clearInterval(interval);
  }, [curtainState, isPaused]);

  // Auto-redirect to dashboard when progress hits 100%
  useEffect(() => {
    if (progress >= 100 && !isPaused && curtainState === 'open') {
      const timer = setTimeout(() => {
        onOpenDashboard();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [progress, isPaused, curtainState, onOpenDashboard]);

  const handleReplay = () => {
    playClickSound();
    setIsPaused(true);
    startCurtainOpenSequence();
  };

  const isCurtainsParted = curtainState === 'opening' || curtainState === 'open';

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-3 sm:p-6 bg-slate-950/90 backdrop-blur-md">
      {/* =========================================================================
          THEATRICAL TRANSLUCENT BLUE "WAU" GRADIENT CURTAINS
      ========================================================================= */}

      {/* Top Pelmet / Drapery Swag (Fixed Ceiling Banner in Translucent Blue Wau Gradient) */}
      <div className="absolute top-0 inset-x-0 h-12 sm:h-16 z-30 pointer-events-none overflow-hidden bg-gradient-to-r from-[#0984E3]/90 via-[#00CEC9]/95 to-[#0984E3]/90 border-b-4 border-cyan-300 shadow-[0_10px_35px_rgba(0,206,201,0.5)] backdrop-blur-md flex items-center justify-center">
        {/* Scalloped translucent folds pattern */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.4) 10%, transparent 60%), repeating-linear-gradient(90deg, rgba(2,20,50,0.35) 0px, rgba(255,255,255,0.15) 25px, rgba(2,20,50,0.45) 50px)',
          }}
        />
        {/* Cyan & Silver glowing fringe along bottom edge */}
        <div className="absolute bottom-0 inset-x-0 h-1.5 bg-gradient-to-r from-cyan-300 via-white to-cyan-400 shadow-sm" />
        <div className="relative z-10 flex items-center gap-2 text-[10px] sm:text-xs font-black tracking-widest text-white uppercase drop-shadow-md">
          <Sparkles className="w-3.5 h-3.5 text-cyan-200 fill-cyan-200" />
          <span>VYAPARISE • TRANSLUCENT BLUE WAU CURTAIN REVEAL</span>
          <Sparkles className="w-3.5 h-3.5 text-cyan-200 fill-cyan-200" />
        </div>
      </div>

      {/* LEFT TRANSLUCENT BLUE WAU CURTAIN (Slides & Bunches to Left) */}
      <div
        className="absolute top-0 bottom-0 left-0 w-1/2 z-20 pointer-events-none transition-transform duration-1000 ease-in-out border-r-4 border-cyan-300 shadow-[10px_0_40px_rgba(0,206,201,0.6)] origin-left flex items-center justify-end backdrop-blur-md"
        style={{
          background:
            'linear-gradient(135deg, rgba(3, 30, 80, 0.78) 0%, rgba(9, 132, 227, 0.82) 35%, rgba(0, 206, 201, 0.80) 70%, rgba(6, 68, 140, 0.85) 100%)',
          transform: isCurtainsParted ? 'translateX(-92%) scaleX(0.18)' : 'translateX(0%) scaleX(1)',
        }}
      >
        {/* Translucent Silky Vertical Drape Texture Folds */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(2, 20, 50, 0.45) 0px, rgba(129, 236, 236, 0.18) 18px, rgba(2, 20, 50, 0.45) 36px)',
          }}
        />
        {/* Left Curtain Cyan Braid & Tassel */}
        <div className="relative h-full w-4 bg-gradient-to-b from-cyan-300 via-white to-cyan-500 opacity-90 shadow-sm" />
      </div>

      {/* RIGHT TRANSLUCENT BLUE WAU CURTAIN (Slides & Bunches to Right) */}
      <div
        className="absolute top-0 bottom-0 right-0 w-1/2 z-20 pointer-events-none transition-transform duration-1000 ease-in-out border-l-4 border-cyan-300 shadow-[-10px_0_40px_rgba(0,206,201,0.6)] origin-right flex items-center justify-start backdrop-blur-md"
        style={{
          background:
            'linear-gradient(225deg, rgba(3, 30, 80, 0.78) 0%, rgba(9, 132, 227, 0.82) 35%, rgba(0, 206, 201, 0.80) 70%, rgba(6, 68, 140, 0.85) 100%)',
          transform: isCurtainsParted ? 'translateX(92%) scaleX(0.18)' : 'translateX(0%) scaleX(1)',
        }}
      >
        {/* Translucent Silky Vertical Drape Texture Folds */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(2, 20, 50, 0.45) 0px, rgba(129, 236, 236, 0.18) 18px, rgba(2, 20, 50, 0.45) 36px)',
          }}
        />
        {/* Right Curtain Cyan Braid & Tassel */}
        <div className="relative h-full w-4 bg-gradient-to-b from-cyan-300 via-white to-cyan-500 opacity-90 shadow-sm" />
      </div>

      {/* Center Translucent Blue Seal Badge (Visible while curtains are opening) */}
      {!isCurtainsParted && (
        <div className="absolute z-30 text-center space-y-2 pointer-events-none animate-pulse">
          <div className="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full bg-gradient-to-tr from-[#0984E3] via-[#00CEC9] to-[#74B9FF] p-1 shadow-[0_0_50px_rgba(0,206,201,0.8)] flex items-center justify-center border-4 border-cyan-200">
            <div className="w-full h-full rounded-full bg-slate-900/80 backdrop-blur-md flex items-center justify-center text-cyan-300">
              <Crown className="w-10 h-10 sm:w-12 sm:h-12 drop-shadow-md text-cyan-300 fill-cyan-400" />
            </div>
          </div>
          <div className="text-white font-black text-sm sm:text-base tracking-wider drop-shadow-lg">
            शाही पारदर्शी नीला पर्दा खुल रहा है...
          </div>
        </div>
      )}

      {/* Stage Spotlights sweeping inward when curtains open */}
      {isCurtainsParted && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
          <div className="absolute -top-32 left-1/4 w-96 h-96 bg-gradient-to-b from-yellow-300/25 via-[#0984E3]/20 to-transparent blur-3xl rotate-12" />
          <div className="absolute -top-32 right-1/4 w-96 h-96 bg-gradient-to-b from-emerald-400/25 via-[#00CEC9]/20 to-transparent blur-3xl -rotate-12" />
        </div>
      )}

      {/* =========================================================================
          REVEALED VIP CELEBRATION CARD (CENTER STAGE)
      ========================================================================= */}
      <div
        className={`relative z-20 max-w-lg w-full max-h-[92vh] overflow-y-auto bg-white dark:bg-[#182026] border-2 border-cyan-400/80 rounded-3xl p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,206,201,0.35)] space-y-5 text-center transition-all duration-700 ease-out ${
          isCurtainsParted
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-90 translate-y-6 pointer-events-none'
        }`}
      >
        {/* Close Button in top right */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl transition cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Floating Crown Badge */}
        <div className="relative mx-auto w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#0984E3]/30 via-[#00CEC9]/30 to-purple-400/30 animate-ping" />
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-[#0984E3] via-[#00CEC9] to-[#74B9FF] text-white shadow-xl shadow-[#0984E3]/40 flex items-center justify-center border-2 border-white dark:border-cyan-200">
            <Crown className="w-10 h-10 sm:w-12 sm:h-12 stroke-[2.2] fill-cyan-100 text-slate-950" />
          </div>
        </div>

        {/* Title & Celebration Text */}
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold px-3.5 py-1 rounded-full bg-gradient-to-r from-[#0984E3]/15 to-[#00CEC9]/15 text-[#0984E3] dark:text-[#00CEC9] uppercase tracking-widest border border-cyan-400/30">
            <Sparkles className="w-3.5 h-3.5 text-cyan-500 fill-cyan-500" />
            <span>VIP SUBSCRIPTION UNLOCKED • सदस्यता सक्रिय</span>
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[#2D3436] dark:text-white tracking-tight">
            बधाई हो, {orderReceipt.billingDetails?.billingName || orderReceipt.businessName}!
          </h2>
          <p className="text-xs sm:text-sm text-[#636E72] dark:text-[#B2BEC3] leading-relaxed">
            आपका पेमेंट सफलतापूर्वक वेरिफाई हो चुका है। सभी नए फीचर्स और प्रीमियम इनवॉइस टेम्पलेट्स तुरंत अनलॉक कर दिए गए हैं।
          </p>
        </div>

        {/* Countdown & Dashboard Launch Progress Bar */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-[#0984E3]/10 to-emerald-500/10 border border-amber-500/30 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#0984E3] dark:text-[#00CEC9] flex items-center gap-1.5">
              <LayoutDashboard className="w-4 h-4 animate-bounce" />
              <span>
                {isPaused
                  ? 'Ready to Open Upgraded Dashboard'
                  : 'Opening Upgraded Dashboard...'}
              </span>
            </span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-extrabold">
              {Math.min(100, Math.round(progress))}%
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-[#0984E3] to-emerald-500 transition-all duration-100 shadow-sm"
              style={{ width: `${Math.min(100, progress)}%` }}
            />
          </div>
        </div>

        {/* Itemized Order & Receipt Summary Card */}
        <div className="p-4 rounded-2xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#DFE6E9] dark:border-[#2A3642] text-left text-xs space-y-2 font-mono">
          <div className="flex justify-between items-center text-slate-500">
            <span className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" />
              <span>Order Number:</span>
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              {orderReceipt.orderNumber}
            </span>
          </div>

          <div className="flex justify-between items-center text-slate-500">
            <span>Transaction Ref:</span>
            <span className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
              {orderReceipt.transactionRef}
            </span>
          </div>

          {orderReceipt.billingDetails?.billingName && (
            <div className="flex justify-between items-center text-slate-500">
              <span className="flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" />
                <span>Billed To:</span>
              </span>
              <span className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                {orderReceipt.billingDetails.billingName}
                {orderReceipt.billingDetails.city ? ` (${orderReceipt.billingDetails.city})` : ''}
              </span>
            </div>
          )}

          {orderReceipt.billingDetails?.gstin && (
            <div className="flex justify-between items-center text-slate-500">
              <span>GSTIN:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {orderReceipt.billingDetails.gstin}
              </span>
            </div>
          )}

          <div className="flex justify-between items-start text-slate-500 pt-0.5">
            <span>Activated Services:</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 text-right max-w-[220px]">
              {[
                ...(orderReceipt.activatedPlans || []),
                ...(orderReceipt.activatedTemplates || []),
              ].join(', ') || 'VIP Subscription'}
            </span>
          </div>

          <div className="flex justify-between items-center text-slate-500 border-t border-slate-200 dark:border-slate-700 pt-2 font-bold text-sm">
            <span>Total Paid (Incl. GST):</span>
            <span className="text-[#0984E3] dark:text-[#00CEC9]">
              ₹
              {(orderReceipt.totalPaidWithGst || orderReceipt.totalAmount).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Verified Security Badge */}
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
          <ShieldCheck className="w-4 h-4" />
          <span>Realtime Cloud Entitlements Backed by Firestore</span>
        </div>

        {/* Action Buttons: Thumb-friendly & Mobile-ready */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          <button
            onClick={() => {
              playClickSound();
              onOpenDashboard();
            }}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#0984E3] via-[#00CEC9] to-emerald-500 hover:opacity-95 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-[#0984E3]/30 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Open Dashboard Now</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={handleReplay}
            className="w-full sm:w-auto px-4 py-3.5 rounded-2xl bg-[#F5F6FA] dark:bg-[#202B33] hover:bg-[#E9ECEF] text-[#2D3436] dark:text-white font-bold text-xs border border-slate-300 dark:border-slate-700 transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            title="Watch the royal curtain open again"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
            <span>Replay Curtain (पर्दा दोबारा)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

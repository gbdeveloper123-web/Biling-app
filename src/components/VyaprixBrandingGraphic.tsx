import React from 'react';
import {
  Receipt,
  Boxes,
  ShieldCheck,
  BookOpen,
  Sparkles,
  Crown,
} from 'lucide-react';
import { VyapariseText, LOGO_IMAGE_PATH, LOGO_FALLBACK_PATH } from './VyapariseLogo';

interface VyaprixBrandingGraphicProps {
  mode: 'login' | 'signup' | 'otp_verify' | 'forgot_password' | 'reset_password' | 'signup_success';
}

export const VyaprixBrandingGraphic: React.FC<VyaprixBrandingGraphicProps> = ({ mode }) => {
  return (
    <div className="w-full h-full p-6 lg:p-8 xl:p-10 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-[#0984E3] via-[#0773C5] to-[#055A9C] text-white">
      {/* Dynamic Ambient Background Light & Waves */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.22),transparent_50%)] pointer-events-none" />
      <div className="absolute -right-20 -top-20 w-[340px] h-[340px] rounded-full bg-cyan-300/20 blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-20 w-[320px] h-[320px] rounded-full bg-blue-900/30 blur-3xl pointer-events-none" />

      {/* Decorative Wave Overlay Path */}
      <svg
        className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
        preserveAspectRatio="none"
        viewBox="0 0 800 600"
      >
        <path
          d="M0,100 C150,200 350,0 500,100 C650,200 750,50 800,100 L800,600 L0,600 Z"
          fill="url(#blue-gradient-overlay)"
        />
        <defs>
          <linearGradient id="blue-gradient-overlay" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00CEC9" stopOpacity="0.1" />
          </linearGradient>
        </defs>
      </svg>

      {/* TOP: Brand Identity with Full Logo */}
      <div className="relative z-10 flex items-center justify-between pt-8 lg:pt-6">
        <div className="flex items-center gap-3">
          <div className="h-11 xl:h-12 rounded-xl bg-white p-1 shadow-lg border border-white/40 flex items-center justify-center shrink-0">
            <img
              src={LOGO_IMAGE_PATH}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
              }}
              alt="VYAPARRISE Full Logo"
              className="h-full w-auto object-contain rounded-lg"
            />
          </div>
          <div>
            <VyapariseText size="lg" theme="on-dark" />
            <span className="text-[11px] font-bold text-white/80 tracking-wide block">
              SMART BUSINESS BILLING &amp; POS
            </span>
          </div>
        </div>
      </div>

      {/* CENTER: Hero Pitch & Core Features */}
      <div className="relative z-10 my-auto py-2 space-y-4 xl:space-y-5 text-left">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-bold uppercase tracking-wider text-white">
            <Sparkles className="w-3 h-3 text-[#00CEC9]" />
            <span>Next-Gen Business OS</span>
          </div>

          <h1 className="text-2xl lg:text-3xl xl:text-4xl font-black text-white tracking-tight leading-tight">
            {mode === 'signup' ? (
              <>
                Build your business <br />
                <span className="text-[#00CEC9]">with confidence.</span>
              </>
            ) : mode === 'forgot_password' ? (
              <>
                Let's get you <br />
                <span className="text-[#00CEC9]">back in.</span>
              </>
            ) : (
              <>
                Your business. <br />
                <span className="text-[#00CEC9]">One smarter place.</span>
              </>
            )}
          </h1>

          <p className="text-xs xl:text-sm text-white/90 leading-relaxed font-medium max-w-md">
            {mode === 'signup'
              ? 'Create your workspace and bring billing, inventory, GST compliance, and daily operations together in under 2 minutes.'
              : mode === 'forgot_password'
              ? 'Recover access securely and continue managing your store with zero downtime.'
              : 'Join thousands of modern retail and wholesale businesses powering their daily sales, inventory, and GST compliance with VYAPARRISE.'}
          </p>
        </div>

        {/* Feature Grid / Cards */}
        <div className="grid grid-cols-2 gap-2.5 xl:gap-3">
          <div className="p-3 xl:p-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 space-y-1 shadow-xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center text-white shrink-0">
                <Receipt className="w-3.5 h-3.5 text-[#00CEC9]" />
              </div>
              <h4 className="text-xs font-bold text-white leading-tight">Lightning Billing & POS</h4>
            </div>
            <p className="text-[11px] text-white/80 leading-snug">GST and Non-GST bills with barcode scanning in seconds.</p>
          </div>

          <div className="p-3 xl:p-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 space-y-1 shadow-xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center text-white shrink-0">
                <Boxes className="w-3.5 h-3.5 text-[#00CEC9]" />
              </div>
              <h4 className="text-xs font-bold text-white leading-tight">Smart Inventory</h4>
            </div>
            <p className="text-[11px] text-white/80 leading-snug">Track stock levels, HSN codes, and low stock warnings.</p>
          </div>

          <div className="p-3 xl:p-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 space-y-1 shadow-xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center text-white shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[#00CEC9]" />
              </div>
              <h4 className="text-xs font-bold text-white leading-tight">100% GST Compliance</h4>
            </div>
            <p className="text-[11px] text-white/80 leading-snug">Automated GSTR-1, GSTR-3B summaries & tax reports.</p>
          </div>

          <div className="p-3 xl:p-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 space-y-1 shadow-xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center text-white shrink-0">
                <BookOpen className="w-3.5 h-3.5 text-[#00CEC9]" />
              </div>
              <h4 className="text-xs font-bold text-white leading-tight">Digital Khata</h4>
            </div>
            <p className="text-[11px] text-white/80 leading-snug">Track credit (udhaar), WhatsApp reminders & ledger.</p>
          </div>
        </div>
      </div>

      {/* BOTTOM: Footer Brand Association */}
      <div className="relative z-10 pt-3 border-t border-white/20 flex items-center justify-between text-[11px] text-white/90 font-medium">
        <div className="flex items-center gap-1.5">
          <Crown className="w-3.5 h-3.5 text-[#00CEC9]" />
          <span>A flagship product of <strong>GOLDEN BAZAAR</strong></span>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-white/70">
          VYAPARRISE Enterprise
        </span>
      </div>
    </div>
  );
};

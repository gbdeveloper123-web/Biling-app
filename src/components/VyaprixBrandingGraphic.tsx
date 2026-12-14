import React from 'react';
import {
  Receipt,
  Briefcase,
  FileSpreadsheet,
  BookOpen,
  BarChart3,
  Bot,
  Crown,
  Check,
  Database,
  MessageSquare,
  Percent,
} from 'lucide-react';
import { LOGO_IMAGE_PATH, LOGO_FALLBACK_PATH } from './VyapariseLogo';

interface VyaprixBrandingGraphicProps {
  mode: 'login' | 'signup' | 'otp_verify' | 'forgot_password' | 'reset_password' | 'signup_success';
}

const HERO_FEATURES = [
  { label: 'Billing & POS', icon: Receipt },
  { label: 'Inventory', icon: Briefcase },
  { label: 'GST Reports', icon: FileSpreadsheet },
  { label: 'Khata & Udhaar', icon: BookOpen },
  { label: 'Analytics', icon: BarChart3 },
  { label: 'AI Assistant', icon: Bot },
];

export const VyaprixBrandingGraphic: React.FC<VyaprixBrandingGraphicProps> = ({ mode }) => {
  return (
    <div className="w-full h-full px-8 py-8 lg:px-10 xl:px-14 xl:py-10 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-[#0052CC] via-[#0074E8] to-[#00AEF2] text-white select-none">
      {/* Layered Sweeping Organic Blue/Cyan Waves */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        viewBox="0 0 1000 760"
      >
        <defs>
          <linearGradient id="vyaparWave1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00D2FF" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#00F0D8" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="vyaparWave2" x1="15%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#003E9E" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#00B8FF" stopOpacity="0.16" />
          </linearGradient>
          <radialGradient id="vyaparGlowCenter" cx="65%" cy="55%" r="48%">
            <stop offset="0%" stopColor="#38D9FF" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#0052CC" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1000" height="760" fill="url(#vyaparGlowCenter)" />
        <path
          d="M520,0 C620,140 430,260 470,440 C510,600 680,680 1000,760 L1000,0 Z"
          fill="url(#vyaparWave1)"
        />
        <path
          d="M660,0 C580,220 790,340 720,560 C680,680 560,720 460,760 L1000,760 L1000,0 Z"
          fill="url(#vyaparWave2)"
        />
      </svg>

      {/* Subtle Ambient Corner Illumination */}
      <div className="absolute -right-24 -bottom-24 w-[420px] h-[420px] rounded-full bg-[#00E5FF]/25 blur-3xl pointer-events-none" />
      <div className="absolute -left-24 -top-24 w-[320px] h-[320px] rounded-full bg-[#003399]/35 blur-3xl pointer-events-none" />

      {/* TOP: Brand Identity */}
      <div className="relative z-10 flex items-center gap-3.5 pt-4 lg:pt-2">
        <div className="w-11 h-11 rounded-xl bg-white/95 p-1 shadow-md border border-white/40 flex items-center justify-center shrink-0 overflow-hidden">
          <img
            src={LOGO_IMAGE_PATH}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
            }}
            alt="VYAPARRISE Logo"
            className="w-full h-full object-contain rounded-lg"
          />
        </div>
        <div className="flex flex-col text-left">
          <span className="text-2xl font-extrabold tracking-tight text-white leading-none">
            VYAPARRISE
          </span>
          <span className="text-xs font-medium text-white/80 mt-1 tracking-wide">
            Run Your Business Smarter
          </span>
        </div>
      </div>

      {/* CENTER: Split Hero Copy + Isometric Business Workspace Scene */}
      <div className="relative z-10 my-auto py-6 flex flex-col xl:flex-row items-center justify-between gap-8">
        {/* Left Side: Headline, Subtext & 3x2 Feature Grid */}
        <div className="w-full xl:w-[48%] max-w-[400px] text-left">
          <h1 className="text-3xl lg:text-[36px] xl:text-[42px] font-extrabold text-white tracking-tight leading-[1.15] text-balance">
            {mode === 'signup' ? (
              <>
                Your business.
                <br />
                One <span className="text-[#00F0D8]">smarter start.</span>
              </>
            ) : mode === 'forgot_password' || mode === 'reset_password' ? (
              <>
                Secure recovery.
                <br />
                Back in <span className="text-[#00F0D8]">one place.</span>
              </>
            ) : (
              <>
                Your business.
                <br />
                One <span className="text-[#00F0D8]">smarter place.</span>
              </>
            )}
          </h1>

          <p className="mt-4 text-sm text-white/85 leading-relaxed max-w-[340px]">
            Manage billing, inventory, GST, customers and daily business operations from one
            professional workspace.
          </p>

          {/* 3 x 2 Feature Icon Grid */}
          <div className="mt-8 grid grid-cols-3 gap-x-3 gap-y-4">
            {HERO_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.label} className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 backdrop-blur-sm flex items-center justify-center shrink-0 shadow-xs">
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-[11.5px] font-medium text-white/95 leading-snug">
                    {feat.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side: Isometric 3D Business Workspace Illustration */}
        <div className="relative w-full xl:w-[52%] max-w-[470px] h-[340px] lg:h-[370px] hidden lg:flex items-center justify-center shrink-0">
          {/* Floating mini glass badge: Percent (Left) */}
          <div className="absolute left-0 top-[46%] w-10 h-10 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shadow-lg -rotate-12">
            <Percent className="w-4 h-4 text-white/90" />
          </div>

          {/* Floating mini glass badge: Database (Top center) */}
          <div className="absolute left-[46%] top-3 w-10 h-10 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shadow-lg rotate-6">
            <Database className="w-4 h-4 text-white/90" />
          </div>

          {/* Floating mini glass badge: Chat / AI (Right upper) */}
          <div className="absolute right-2 top-[30%] w-10 h-10 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shadow-lg rotate-12">
            <MessageSquare className="w-4 h-4 text-white/90" />
          </div>

          {/* Floating Card 1: Top-Left "New Invoice ₹ 1,250" with Green Check */}
          <div
            className="absolute left-4 top-6 z-20 w-[166px] rounded-2xl bg-white/96 text-[#1E272E] p-3.5 shadow-[0_18px_36px_rgba(0,30,90,0.28)] border border-white/80"
            style={{ transform: 'rotate(-8deg)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold text-slate-500">New Invoice</p>
                <p className="text-lg font-extrabold text-[#0052CC] tabular-nums tracking-tight mt-0.5">
                  ₹ 1,250
                </p>
              </div>
              <div className="w-7 h-7 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-sm shrink-0 mt-1">
                <Check className="w-4 h-4 stroke-[3]" />
              </div>
            </div>
            <div className="mt-2.5 space-y-1.5">
              <div className="h-1.5 w-20 rounded-full bg-slate-200" />
              <div className="h-1.5 w-14 rounded-full bg-slate-100" />
            </div>
          </div>

          {/* Floating Card 2: Top-Right Translucent Bar Growth Chart */}
          <div
            className="absolute right-8 top-4 z-10 w-[144px] rounded-2xl bg-gradient-to-br from-white/25 to-white/10 border border-white/30 backdrop-blur-md p-3 shadow-xl"
            style={{ transform: 'rotate(-6deg)' }}
          >
            <svg viewBox="0 0 120 68" className="w-full h-14 overflow-visible">
              <defs>
                <linearGradient id="miniBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#A5E8FF" stopOpacity="0.6" />
                </linearGradient>
              </defs>
              <path
                d="M8,52 Q36,46 60,30 T112,10"
                fill="none"
                stroke="#00F0D8"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <rect x="10" y="42" width="11" height="22" rx="3" fill="url(#miniBarGrad)" />
              <rect x="28" y="34" width="11" height="30" rx="3" fill="url(#miniBarGrad)" />
              <rect x="46" y="38" width="11" height="26" rx="3" fill="url(#miniBarGrad)" />
              <rect x="64" y="24" width="11" height="40" rx="3" fill="url(#miniBarGrad)" />
              <rect x="82" y="18" width="11" height="46" rx="3" fill="url(#miniBarGrad)" />
              <rect x="100" y="10" width="11" height="54" rx="3" fill="url(#miniBarGrad)" />
            </svg>
          </div>

          {/* CENTER HERO OBJECT: Isometric Laptop Showing Live SaaS Dashboard */}
          <div
            className="relative z-10 w-[252px] mt-10 mr-4"
            style={{ transform: 'rotate(-10deg) skewX(6deg)' }}
          >
            {/* Laptop Screen Frame */}
            <div className="rounded-t-2xl bg-gradient-to-b from-[#F8FAFC] to-[#E2E8F0] p-2 shadow-[0_24px_48px_rgba(0,25,80,0.38)] border border-white">
              <div className="rounded-xl bg-[#F4F8FF] p-3 h-[142px] flex flex-col justify-between border border-blue-100/80 overflow-hidden">
                {/* Top App Chrome */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#0984E3]" />
                    <span className="w-2 h-2 rounded-full bg-[#00CEC9]" />
                    <span className="w-10 h-1.5 rounded-full bg-slate-200 ml-1" />
                  </div>
                  <div className="w-12 h-2 rounded-full bg-blue-100" />
                </div>

                {/* Dashboard Charts Row */}
                <div className="grid grid-cols-12 gap-2 my-1.5 flex-1">
                  <div className="col-span-4 rounded-lg bg-white p-1.5 border border-slate-100 flex flex-col justify-between">
                    <div className="h-1.5 w-8 rounded bg-blue-200" />
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded bg-slate-100" />
                      <div className="h-1.5 w-3/4 rounded bg-slate-100" />
                      <div className="h-1.5 w-5/6 rounded bg-blue-100" />
                    </div>
                  </div>
                  <div className="col-span-8 rounded-lg bg-white p-2 border border-slate-100 flex flex-col justify-between">
                    <svg viewBox="0 0 120 40" className="w-full h-9">
                      <path
                        d="M4,34 L22,26 L42,29 L64,16 L88,20 L114,6"
                        fill="none"
                        stroke="#0984E3"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M4,34 L22,26 L42,29 L64,16 L88,20 L114,6 L114,38 L4,38 Z"
                        fill="#0984E3"
                        fillOpacity="0.12"
                      />
                    </svg>
                    <div className="flex items-end gap-1.5 h-8 pt-1">
                      <div className="flex-1 bg-[#0984E3]/30 rounded-t h-[45%]" />
                      <div className="flex-1 bg-[#0984E3]/55 rounded-t h-[70%]" />
                      <div className="flex-1 bg-[#0984E3]/40 rounded-t h-[55%]" />
                      <div className="flex-1 bg-[#0984E3] rounded-t h-[95%]" />
                      <div className="flex-1 bg-[#00CEC9] rounded-t h-[80%]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Laptop Keyboard Deck (Isometric Base) */}
            <div
              className="h-14 w-[108%] -ml-[4%] rounded-b-2xl bg-gradient-to-b from-[#E8EFF8] to-[#CBD8EA] border-t border-white shadow-[0_18px_30px_rgba(0,25,80,0.35)] px-5 py-2 flex flex-col justify-between"
              style={{ transform: 'perspective(380px) rotateX(28deg)' }}
            >
              <div className="grid grid-cols-10 gap-1">
                {Array.from({ length: 20 }).map((_, idx) => (
                  <div key={idx} className="h-1.5 rounded-[2px] bg-[#94A8C4]/55" />
                ))}
              </div>
              <div className="mx-auto w-14 h-2.5 rounded-sm bg-[#94A8C4]/40" />
            </div>
          </div>

          {/* Floating Card 3: Bottom-Left "Total Sales ↑ 12%" Sparkline Card */}
          <div
            className="absolute left-6 bottom-5 z-20 w-[150px] rounded-2xl bg-white/96 text-[#1E272E] p-3 shadow-[0_16px_32px_rgba(0,30,90,0.28)] border border-white/80"
            style={{ transform: 'rotate(-7deg)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#0052CC]">Total Sales</span>
              <span className="text-[10px] font-bold text-[#16A34A] tabular-nums">↑ 12%</span>
            </div>
            <svg viewBox="0 0 120 38" className="w-full h-9 mt-1.5">
              <defs>
                <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00CEC9" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#00CEC9" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path
                d="M4,30 Q26,28 42,18 T82,16 T116,6 L116,36 L4,36 Z"
                fill="url(#salesAreaGrad)"
              />
              <path
                d="M4,30 Q26,28 42,18 T82,16 T116,6"
                fill="none"
                stroke="#16A34A"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Floating Card 4: Bottom-Right "GST 18%" Donut Ring Card */}
          <div
            className="absolute right-8 bottom-3 z-20 w-[142px] rounded-2xl bg-white/96 text-[#1E272E] p-3 shadow-[0_18px_36px_rgba(0,30,90,0.3)] border border-white/80"
            style={{ transform: 'rotate(-6deg)' }}
          >
            <p className="text-[11px] font-extrabold text-[#0052CC] tracking-wide">GST</p>
            <div className="flex items-center justify-between gap-2 mt-1">
              <svg viewBox="0 0 44 44" className="w-11 h-11 shrink-0">
                <circle
                  cx="22"
                  cy="22"
                  r="15"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="6"
                />
                <circle
                  cx="22"
                  cy="22"
                  r="15"
                  fill="none"
                  stroke="#0984E3"
                  strokeWidth="6"
                  strokeDasharray="68 28"
                  strokeLinecap="round"
                  transform="rotate(-90 22 22)"
                />
                <circle
                  cx="22"
                  cy="22"
                  r="15"
                  fill="none"
                  stroke="#00CEC9"
                  strokeWidth="6"
                  strokeDasharray="24 72"
                  strokeLinecap="round"
                  transform="rotate(140 22 22)"
                />
              </svg>
              <span className="text-lg font-extrabold text-[#0052CC] tabular-nums">18%</span>
            </div>
          </div>

          {/* Isometric Stacked Kraft Inventory Boxes (Right Middle) */}
          <svg
            viewBox="0 0 110 105"
            className="absolute right-1 bottom-[26%] z-10 w-24 h-24 drop-shadow-[0_14px_20px_rgba(0,25,80,0.35)]"
            aria-hidden="true"
          >
            {/* Bottom-Left Box */}
            <polygon points="30,52 55,40 80,52 55,64" fill="#F8C073" />
            <polygon points="30,52 55,64 55,92 30,80" fill="#E39B43" />
            <polygon points="80,52 55,64 55,92 80,80" fill="#C97F28" />
            {/* Bottom-Right Box */}
            <polygon points="56,64 81,52 104,64 79,76" fill="#F9C982" />
            <polygon points="56,64 79,76 79,102 56,90" fill="#DF953C" />
            <polygon points="104,64 79,76 79,102 104,90" fill="#BE7420" />
            {/* Top Stacked Box */}
            <polygon points="44,24 68,12 92,24 68,36" fill="#FBD394" />
            <polygon points="44,24 68,36 68,62 44,50" fill="#E8A24A" />
            <polygon points="92,24 68,36 68,62 92,50" fill="#CB812B" />
            {/* Tape strip on top box */}
            <polygon points="52,20 62,15 78,23 68,28" fill="#FFF3DC" fillOpacity="0.7" />
          </svg>
        </div>
      </div>

      {/* BOTTOM: Powered by GOLDEN BAZAAR */}
      <div className="relative z-10 flex items-center justify-between text-xs text-white/85 pt-2">
        <div className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-white/90" />
          <span>
            Powered by <strong className="font-bold text-white">GOLDEN BAZAAR</strong>
          </span>
        </div>
      </div>
    </div>
  );
};

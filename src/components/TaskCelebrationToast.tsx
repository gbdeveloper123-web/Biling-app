import React, { useState, useEffect } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { playClickSound } from '../utils/motion';

export const TaskCelebrationToast: React.FC = () => {
  const [celebration, setCelebration] = useState<{ message: string; id: number } | null>(null);

  useEffect(() => {
    const handleCelebration = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string; timestamp: number }>;
      if (customEvent.detail?.message) {
        setCelebration({
          message: customEvent.detail.message,
          id: customEvent.detail.timestamp || Date.now(),
        });
      }
    };

    window.addEventListener('vyaparise_celebration', handleCelebration);
    return () => window.removeEventListener('vyaparise_celebration', handleCelebration);
  }, []);

  useEffect(() => {
    if (!celebration) return;
    const timer = setTimeout(() => {
      setCelebration(null);
    }, 4200);
    return () => clearTimeout(timer);
  }, [celebration]);

  if (!celebration) return null;

  return (
    <div className="fixed top-3 sm:top-5 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md w-auto animate-in slide-in-from-top-4 fade-in duration-300">
      <div className="flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl bg-white/95 dark:bg-[#182026]/95 backdrop-blur-md text-[#2D3436] dark:text-[#F5F6FA] border-2 border-emerald-500/60 shadow-[0_10px_35px_rgba(16,185,129,0.25)] ring-2 ring-emerald-500/20">
        {/* Animated Pulsing Icon */}
        <div className="relative flex items-center justify-center shrink-0">
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 animate-ping absolute" />
          <div className="relative w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-white flex items-center justify-center shadow-md">
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>

        {/* Message */}
        <div className="min-w-0 pr-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-black tracking-wider text-emerald-600 dark:text-emerald-400 uppercase">
              Action Verified
            </span>
            <Sparkles className="w-3 h-3 text-amber-500 fill-amber-500" />
          </div>
          <p className="text-xs sm:text-sm font-bold text-[#2D3436] dark:text-white leading-tight truncate max-w-[240px] sm:max-w-[300px]">
            {celebration.message}
          </p>
        </div>

        {/* Close Button */}
        <button
          onClick={() => {
            playClickSound();
            setCelebration(null);
          }}
          className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition shrink-0 cursor-pointer"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import {
  Search,
  Store,
  Lock,
  LogOut,
  Menu,
  ChevronDown,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { SuperAdminProfile } from '../../types/superAdmin';
import { LOGO_IMAGE_PATH, LOGO_FALLBACK_PATH } from '../../components/VyapariseLogo';

interface SuperAdminHeaderProps {
  profile: SuperAdminProfile | null;
  onLogout: () => void;
  onLogoutAll: () => void;
  onLockSession: () => void;
  onExitToStore: () => void;
  onToggleSidebarMobile: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const SuperAdminHeader: React.FC<SuperAdminHeaderProps> = ({
  profile,
  onLogout,
  onLogoutAll,
  onLockSession,
  onExitToStore,
  onToggleSidebarMobile,
  searchQuery,
  onSearchChange,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [timeLeftSec, setTimeLeftSec] = useState(1800); // 30 minutes session timeout

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 text-slate-900 flex items-center justify-between px-3 sm:px-6 shrink-0 relative z-30 font-sans shadow-2xs">
      {/* Left: Mobile Menu & Brand */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebarMobile}
          className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden cursor-pointer"
          title="Open Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="h-10 bg-white px-1 py-0.5 rounded-xl flex items-center justify-center shrink-0">
            <img
              src={LOGO_IMAGE_PATH}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
              }}
              alt="VYAPARRISE"
              className="h-full w-auto object-contain"
            />
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold text-[#0984E3] px-2 py-0.5 bg-blue-50 rounded-md border border-blue-200 uppercase tracking-wider">
                SUPER ADMIN CONTROL
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Center: Global Multi-Tenant Omni-Search */}
      <div className="flex-1 max-w-md mx-3 sm:mx-6">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search businesses, users, tickets, GSTIN..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0984E3] focus:bg-white transition"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs px-1 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Live Operational Status */}
        <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>99.98% Operational</span>
        </div>

        {/* 2FA Badge */}
        <div className="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[#0984E3] text-xs font-bold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>2FA Protected</span>
        </div>

        {/* Session Auto-Lock Countdown */}
        <button
          onClick={onLockSession}
          title="Session auto-locks after inactivity. Click to lock now."
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-mono font-bold transition cursor-pointer"
        >
          <Lock className="w-3 h-3 text-amber-600" />
          <span>{formatTimer(timeLeftSec)}</span>
        </button>

        {/* Return to Merchant Store Button */}
        <button
          onClick={onExitToStore}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold text-xs shadow-xs transition cursor-pointer"
          title="Switch to customer POS and store view"
        >
          <Store className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Merchant Store</span>
        </button>

        {/* Super Admin Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 transition cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#0984E3] to-indigo-600 flex items-center justify-center text-xs font-bold text-white shadow-2xs">
              {profile?.name ? profile.name.slice(0, 2).toUpperCase() : 'SA'}
            </div>
            <div className="hidden lg:block text-left text-xs leading-tight">
              <p className="font-bold text-slate-900 truncate max-w-[110px]">
                {profile?.name || 'Platform Owner'}
              </p>
              <p className="text-[10px] text-[#0984E3] uppercase font-bold">Super Admin</p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          </button>

          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setDropdownOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl p-2 z-50 text-xs">
                <div className="p-2.5 border-b border-slate-100 mb-1">
                  <p className="font-bold text-slate-900">{profile?.name || 'Platform Owner'}</p>
                  <p className="text-[11px] text-slate-500 truncate">{profile?.email || 'admin@vyaprix.com'}</p>
                  <span className="inline-block mt-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    Platform Owner • Master Clearance
                  </span>
                </div>

                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    onLockSession();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 transition cursor-pointer font-semibold"
                >
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span>Lock Control Center</span>
                </button>

                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    onLogoutAll();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-100 transition cursor-pointer font-semibold"
                >
                  <Zap className="w-4 h-4 text-rose-600" />
                  <span>Terminate All Sessions</span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 transition font-bold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout Super Admin</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

import React, { useState, useEffect } from 'react';
import {
  DEFAULT_LOGO_ICON_PATH,
  DEFAULT_LOGO_ICON_FALLBACK,
  DEFAULT_WORDMARK_PATH,
  DEFAULT_WORDMARK_FALLBACK,
  usePlatformBranding,
} from '../services/platformBrandingService';

export interface VyapariseLogoProps {
  variant?: 'full' | 'text' | 'mark';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'custom';
  className?: string;
  showTagline?: boolean;
  taglineText?: string;
  theme?: 'auto' | 'light' | 'dark' | 'on-dark';
  alt?: string;
  onClick?: () => void;
}

export const LOGO_IMAGE_PATH = DEFAULT_LOGO_ICON_PATH;
export const LOGO_FALLBACK_PATH = DEFAULT_LOGO_ICON_FALLBACK;
export const WORDMARK_IMAGE_PATH = DEFAULT_WORDMARK_PATH;
export const WORDMARK_FALLBACK_PATH = DEFAULT_WORDMARK_FALLBACK;

export { usePlatformBranding };

/**
 * Official VYAPARRISE wordmark backed live by Firebase (`platform/branding.wordmarkUrl`).
 * If the wordmark image is ever updated in Firebase, every instance across the app updates automatically.
 * Falls back seamlessly to styled VYAPARRISE typography if an image cannot load.
 */
export const VyapariseText: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  theme?: 'auto' | 'light' | 'dark' | 'on-dark';
}> = ({ size = 'md', className = '', theme = 'auto' }) => {
  const branding = usePlatformBranding();
  const [imgSrc, setImgSrc] = useState<string>(branding.wordmarkUrl || DEFAULT_WORDMARK_PATH);
  const [useTextFallback, setUseTextFallback] = useState(false);

  useEffect(() => {
    setImgSrc(branding.wordmarkUrl || DEFAULT_WORDMARK_PATH);
    setUseTextFallback(false);
  }, [branding.wordmarkUrl]);

  const imgHeightClasses = {
    xs: 'h-3.5',
    sm: 'h-4 sm:h-[18px]',
    md: 'h-5 sm:h-[22px]',
    lg: 'h-6 sm:h-7',
    xl: 'h-7 sm:h-8',
    '2xl': 'h-9 sm:h-11',
  }[size];

  const textSizeClasses = {
    xs: 'text-xs tracking-tight',
    sm: 'text-sm tracking-tight',
    md: 'text-base sm:text-lg tracking-tight',
    lg: 'text-xl sm:text-2xl tracking-tight',
    xl: 'text-2xl sm:text-3xl tracking-tight',
    '2xl': 'text-3xl sm:text-4xl tracking-tight',
  }[size];

  const vyaparColor =
    theme === 'on-dark' || theme === 'dark'
      ? 'text-white'
      : theme === 'light'
      ? 'text-[#0B1A2C]'
      : 'text-[#0B1A2C] dark:text-white';

  if (useTextFallback) {
    return (
      <span
        className={`inline-flex items-center font-black uppercase font-sans select-none leading-none ${textSizeClasses} ${className}`}
        style={{ letterSpacing: '0.02em' }}
      >
        <span className={vyaparColor}>VYAP</span>
        <span className={`relative inline-block ${vyaparColor}`}>
          A
          <span
            className="absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[34%] h-[24%] bg-gradient-to-t from-[#00C2FF] to-[#0084FF] rounded-xs pointer-events-none"
            style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}
          />
        </span>
        <span className={vyaparColor}>R</span>
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0066FF] via-[#0088FF] to-[#00D4FF] drop-shadow-xs font-black">
          RISE
        </span>
      </span>
    );
  }

  const containerThemeClass =
    theme === 'on-dark' || theme === 'dark'
      ? 'bg-white/95 px-2 py-0.5 rounded-md shadow-2xs'
      : theme === 'light'
      ? ''
      : 'dark:bg-white/95 dark:px-1.5 dark:py-0.5 dark:rounded-md';

  return (
    <span className={`inline-flex items-center select-none leading-none ${containerThemeClass} ${className}`}>
      <img
        src={imgSrc}
        onError={() => {
          if (imgSrc === DEFAULT_WORDMARK_FALLBACK) {
            setUseTextFallback(true);
          } else if (imgSrc === DEFAULT_WORDMARK_PATH) {
            setImgSrc(DEFAULT_WORDMARK_FALLBACK);
          } else {
            setImgSrc(DEFAULT_WORDMARK_PATH);
          }
        }}
        alt={branding.appName || 'VYAPARRISE'}
        className={`${imgHeightClasses} w-auto object-contain select-none`}
        draggable={false}
      />
    </span>
  );
};

/**
 * Main Logo component synced live with Firebase (`biliing-app` -> `platform/branding`):
 * - variant="full": Shows the VR arrow logo icon + official VYAPARRISE wordmark
 * - variant="text": Shows the official VYAPARRISE wordmark
 * - variant="mark": Shows the VR upward growth arrow logo icon
 */
export const VyapariseLogo: React.FC<VyapariseLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
  showTagline = false,
  taglineText,
  theme = 'auto',
  alt,
  onClick,
}) => {
  const branding = usePlatformBranding();
  const [iconSrc, setIconSrc] = useState<string>(branding.logoIconUrl || DEFAULT_LOGO_ICON_PATH);

  useEffect(() => {
    setIconSrc(branding.logoIconUrl || DEFAULT_LOGO_ICON_PATH);
  }, [branding.logoIconUrl]);

  const resolvedAlt = alt || branding.appName || 'VYAPARRISE';
  const resolvedTagline = taglineText || branding.tagline || 'HAR BUSINESS KI UDAAN';

  const handleIconError = () => {
    if (iconSrc === DEFAULT_LOGO_ICON_FALLBACK) return;
    if (iconSrc === DEFAULT_LOGO_ICON_PATH) {
      setIconSrc(DEFAULT_LOGO_ICON_FALLBACK);
    } else {
      setIconSrc(DEFAULT_LOGO_ICON_PATH);
    }
  };

  const markSizeClasses = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
    '2xl': 'w-20 h-20',
    custom: '',
  }[size];

  const textPreset = size === 'custom' ? 'md' : size;

  if (variant === 'text') {
    return (
      <div
        onClick={onClick}
        className={`inline-flex flex-col ${onClick ? 'cursor-pointer' : ''} ${className}`}
      >
        <VyapariseText size={textPreset} theme={theme} />
        {showTagline && (
          <span className="text-[9px] sm:text-[10px] font-bold text-[#0088FF] dark:text-[#00D4FF] tracking-wider uppercase mt-0.5">
            {resolvedTagline}
          </span>
        )}
      </div>
    );
  }

  if (variant === 'mark') {
    return (
      <div
        onClick={onClick}
        className={`relative inline-flex items-center justify-center rounded-xl overflow-hidden bg-white border border-slate-200/80 dark:border-slate-700 shadow-xs p-0.5 ${markSizeClasses} ${
          onClick ? 'cursor-pointer hover:opacity-90' : ''
        } ${className}`}
        title={resolvedAlt}
      >
        <img
          src={iconSrc}
          onError={handleIconError}
          alt={resolvedAlt}
          className="w-full h-full object-contain"
          draggable={false}
        />
      </div>
    );
  }

  // variant === 'full' (VR icon logo + VYAPARRISE wordmark)
  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2.5 ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div
        className={`relative inline-flex items-center justify-center rounded-xl overflow-hidden bg-white border border-slate-200/80 dark:border-slate-700 p-0.5 shrink-0 shadow-2xs ${markSizeClasses}`}
      >
        <img
          src={iconSrc}
          onError={handleIconError}
          alt={resolvedAlt}
          className="w-full h-full object-contain"
          draggable={false}
        />
      </div>

      <div className="flex flex-col text-left justify-center">
        <VyapariseText size={textPreset} theme={theme} />
        {showTagline && (
          <span className="text-[9px] font-bold text-[#0088FF] dark:text-[#00D4FF] tracking-wider uppercase mt-0.5">
            {resolvedTagline}
          </span>
        )}
      </div>
    </div>
  );
};

export default VyapariseLogo;

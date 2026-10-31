import React from 'react';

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

export const LOGO_IMAGE_PATH = '/vyaparise-logo.jpg';
export const LOGO_FALLBACK_PATH = '/assets/aistudio/Screenshot_2026-10-21-21-53-26-20_96b26121e545231a3c569311a54cda96_8be828af.jpg';

/**
 * Text-only wordmark matching the exact typography and coloring written below the logo image:
 * "VYAPAR" in bold dark navy (or crisp white on dark) with cyan-accented 'A' + "RISE" in vibrant cyan-blue gradient.
 */
export const VyapariseText: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  theme?: 'auto' | 'light' | 'dark' | 'on-dark';
}> = ({ size = 'md', className = '', theme = 'auto' }) => {
  const sizeClasses = {
    xs: 'text-xs tracking-tight',
    sm: 'text-sm tracking-tight',
    md: 'text-base sm:text-lg tracking-tight',
    lg: 'text-xl sm:text-2xl tracking-tight',
    xl: 'text-2xl sm:text-3xl tracking-tight',
    '2xl': 'text-3xl sm:text-4xl tracking-tight',
  }[size];

  // In 'on-dark', VYAPAR is pure white; in 'light', deep navy; in 'auto', reacts to dark: mode
  const vyaparColor =
    theme === 'on-dark' || theme === 'dark'
      ? 'text-white'
      : theme === 'light'
      ? 'text-[#0B1A2C]'
      : 'text-[#0B1A2C] dark:text-white';

  return (
    <span
      className={`inline-flex items-center font-black uppercase font-sans select-none leading-none ${sizeClasses} ${className}`}
      style={{ letterSpacing: '0.02em' }}
    >
      {/* VYAP */}
      <span className={vyaparColor}>VYAP</span>

      {/* Styled 'A' with cyan bottom cut/arrow accent matching the logo artwork */}
      <span className={`relative inline-block ${vyaparColor}`}>
        A
        <span
          className="absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[34%] h-[24%] bg-gradient-to-t from-[#00C2FF] to-[#0084FF] rounded-xs pointer-events-none"
          style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }}
        />
      </span>

      {/* R */}
      <span className={vyaparColor}>R</span>

      {/* RISE in vibrant electric blue/cyan gradient */}
      <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0066FF] via-[#0088FF] to-[#00D4FF] drop-shadow-xs font-black">
        RISE
      </span>
    </span>
  );
};

/**
 * Main Logo component:
 * - variant="full": Shows the complete logo (VR arrow icon + VYAPARRISE wordmark underneath)
 * - variant="text": Shows exclusively the text written underneath the image ("VYAPARRISE" with custom styling)
 * - variant="mark": Shows the iconic VR upward arrow mark (for collapsed views, avatars, favicons)
 */
export const VyapariseLogo: React.FC<VyapariseLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
  showTagline = false,
  taglineText = 'HAR BUSINESS KI UDAAN',
  theme = 'auto',
  alt = 'VYAPARRISE',
  onClick,
}) => {
  // Dimension presets for full logo image
  const fullSizeClasses = {
    xs: 'h-6 sm:h-7',
    sm: 'h-8 sm:h-9',
    md: 'h-10 sm:h-12',
    lg: 'h-14 sm:h-16',
    xl: 'h-20 sm:h-24',
    '2xl': 'h-28 sm:h-32',
    custom: '',
  }[size];

  // Dimension presets for compact mark
  const markSizeClasses = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
    '2xl': 'w-20 h-20',
    custom: '',
  }[size];

  if (variant === 'text') {
    const textPreset = size === 'custom' ? 'md' : size;
    return (
      <div
        onClick={onClick}
        className={`inline-flex flex-col ${onClick ? 'cursor-pointer' : ''} ${className}`}
      >
        <VyapariseText size={textPreset} theme={theme} />
        {showTagline && (
          <span className="text-[9px] sm:text-[10px] font-bold text-[#0088FF] dark:text-[#00D4FF] tracking-wider uppercase mt-0.5">
            {taglineText}
          </span>
        )}
      </div>
    );
  }

  if (variant === 'mark') {
    return (
      <div
        onClick={onClick}
        className={`relative inline-flex items-center justify-center rounded-xl overflow-hidden bg-white dark:bg-[#1E272E] border border-slate-200/80 dark:border-slate-800 shadow-xs ${markSizeClasses} ${
          onClick ? 'cursor-pointer hover:opacity-90' : ''
        } ${className}`}
        title="VYAPARRISE"
      >
        <img
          src={LOGO_IMAGE_PATH}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
          }}
          alt={alt}
          className="w-full h-full object-cover object-top scale-110"
        />
      </div>
    );
  }

  // variant === 'full' (Full complete logo with VR symbol + VYAPARRISE underneath)
  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2.5 ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className="relative inline-flex items-center justify-center rounded-2xl overflow-hidden bg-white p-1 border border-slate-200/60 dark:border-slate-700/60 shadow-xs hover:shadow-md transition">
        <img
          src={LOGO_IMAGE_PATH}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = LOGO_FALLBACK_PATH;
          }}
          alt={alt}
          className={`w-auto object-contain rounded-xl ${fullSizeClasses}`}
        />
      </div>

      {showTagline && (
        <div className="flex flex-col text-left">
          <VyapariseText size={size === 'lg' || size === 'xl' ? 'lg' : 'sm'} theme={theme} />
          <span className="text-[9px] font-bold text-[#0088FF] dark:text-[#00D4FF] tracking-wider uppercase">
            {taglineText}
          </span>
        </div>
      )}
    </div>
  );
};

export default VyapariseLogo;

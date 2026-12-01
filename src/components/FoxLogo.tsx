import React from 'react';

interface FoxLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  lightText?: boolean;
  className?: string;
}

export default function FoxLogo({
  size = 'md',
  showText = true,
  lightText = true,
  className = '',
}: FoxLogoProps) {
  const iconSizes = {
    sm: 'w-9 h-9 rounded-xl',
    md: 'w-11 h-11 rounded-2xl',
    lg: 'w-14 h-14 rounded-2xl',
  };

  const textSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
  };

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* Official Fox Couture Brand Emblem */}
      <div
        className={`${iconSizes[size]} overflow-hidden bg-[#161412] shadow-[0_6px_18px_-4px_rgba(240,90,34,0.45)] flex-shrink-0 transition-transform duration-200 hover:scale-105`}
        title="Fox Couture"
      >
        <img
          src="/logo-fox.svg"
          alt="Fox Couture"
          className="w-full h-full object-contain"
        />
      </div>

      {/* Brand Typography */}
      {showText && (
        <div className="leading-none">
          <div
            className={`${textSizes[size]} font-extrabold tracking-tight font-display ${
              lightText ? 'text-white' : 'text-[#191716] dark:text-[#FBF8F3]'
            }`}
          >
            Fox
          </div>
          <div
            className={`${textSizes[size]} font-extrabold tracking-tight font-display ${
              lightText ? 'text-[#FF8A52]' : 'text-[#F05A22]'
            }`}
          >
            Couture
          </div>
        </div>
      )}
    </div>
  );
}

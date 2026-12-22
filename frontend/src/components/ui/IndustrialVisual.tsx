import React, { useState } from 'react';
import { Factory } from 'lucide-react';

interface IndustrialImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackLabel?: string;
  fallbackIcon?: React.ComponentType<{ className?: string }>;
  children?: React.ReactNode;
}

/**
 * Resilient automotive/industrial image container following the Zero-Broken-Image policy.
 * Gracefully falls back to a dark architectural gradient with domain icon if loading fails.
 */
export function IndustrialImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  fallbackLabel = 'Sakthi Auto',
  fallbackIcon: FallbackIcon = Factory,
  children,
}: IndustrialImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const hasPosition = /\b(absolute|fixed|sticky)\b/.test(className);

  return (
    <div
      className={`${hasPosition ? '' : 'relative'} overflow-hidden bg-[#141619] ${className}`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 24%, rgba(242, 140, 0, 0.2) 0%, rgba(20, 22, 25, 0.96) 60%)',
      }}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="eager"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'
          } ${imgClassName}`}
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center gap-2 text-neutral-400"
          aria-label={alt}
        >
          <FallbackIcon className="w-7 h-7 text-[#F28C00]/80" />
          <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-300">
            {fallbackLabel}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

interface IconTileProps {
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'orange' | 'neutral' | 'green' | 'red' | 'blue' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<IconTileProps['tone']>, string> = {
  orange: 'bg-[#FFF7ED] text-[#D97706] border-[#FED7AA]',
  neutral: 'bg-[#F5F6F7] text-[#606770] border-[#E5E7EB]',
  green: 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]',
  red: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
  blue: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
  dark: 'bg-[#171717] text-[#F28C00] border-[#262626]',
};

const SIZE_CLASSES: Record<NonNullable<IconTileProps['size']>, { box: string; icon: string }> = {
  sm: { box: 'w-8 h-8 rounded-lg', icon: 'w-4 h-4' },
  md: { box: 'w-9 h-9 rounded-lg', icon: 'w-[18px] h-[18px]' },
  lg: { box: 'w-11 h-11 rounded-xl', icon: 'w-5 h-5' },
};

/**
 * Clean bordered Lucide icon tile with smooth subtle hover lift.
 */
export function IconTile({ icon: Icon, tone = 'orange', size = 'md', className = '' }: IconTileProps) {
  const s = SIZE_CLASSES[size];
  return (
    <span
      className={`inline-flex items-center justify-center border shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 ${s.box} ${TONE_CLASSES[tone]} ${className}`}
      aria-hidden="true"
    >
      <Icon className={s.icon} />
    </span>
  );
}

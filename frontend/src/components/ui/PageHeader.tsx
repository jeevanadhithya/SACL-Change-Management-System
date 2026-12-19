import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppTooltip } from './Tooltip';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backLabel?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  backLabel = 'Back',
  onBack,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        {onBack && (
          <AppTooltip content={backLabel} side="bottom">
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="w-10 h-10 rounded-lg border border-[#D1D5DB] bg-white hover:border-[#171717] hover:bg-[#F8F9FA] text-[#222222] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </AppTooltip>
        )}
        <div className="min-w-0 space-y-1">
          <h2 className="text-[24px] sm:text-[26px] leading-[32px] font-bold text-[#222222] tracking-[-0.02em]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[13.5px] leading-5 text-[#606770]">{subtitle}</p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>
      )}
    </div>
  );
}

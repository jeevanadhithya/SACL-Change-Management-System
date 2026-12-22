import React from 'react';

interface EmptyStateProps {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ux-fade-in ${
        compact ? 'py-8 px-4' : 'py-12 px-6'
      }`}
    >
      {Icon && (
        <div className="w-11 h-11 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#D97706] flex items-center justify-center mb-3 transition-transform duration-200 hover:scale-105">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-semibold text-[#222222]">{title}</p>
      {description && (
        <p className="text-xs text-[#606770] mt-1 max-w-md leading-5">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

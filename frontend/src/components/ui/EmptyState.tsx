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
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-8 px-4' : 'py-12 px-6'
      }`}
    >
      {Icon && (
        <div className="w-10 h-10 rounded-lg bg-[#F5F6F7] border border-[#E5E7EB] text-[#606770] flex items-center justify-center mb-3">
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

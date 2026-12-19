import React from 'react';

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading workspace">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-lg bg-[#E5E7EB]/80 animate-pulse" />
          <div className="h-4 w-80 rounded bg-[#E5E7EB]/70 animate-pulse" />
        </div>
        <div className="h-10 w-44 rounded-lg bg-[#E5E7EB]/80 animate-pulse" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="surface-card p-5 space-y-3">
            <div className="h-3.5 w-28 rounded bg-[#E5E7EB]/75 animate-pulse" />
            <div className="h-8 w-16 rounded bg-[#E5E7EB] animate-pulse" />
            <div className="h-3 w-36 rounded bg-[#E5E7EB]/60 animate-pulse" />
          </div>
        ))}
      </div>

      <div className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <div className="h-4 w-44 rounded bg-[#E5E7EB]/80 animate-pulse" />
        </div>
        <div className="divide-y divide-[#E5E7EB]">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="px-6 py-4 flex items-center justify-between gap-4">
              <div className="h-4 w-28 rounded bg-[#E5E7EB]/80 animate-pulse" />
              <div className="h-4 w-52 rounded bg-[#E5E7EB]/70 animate-pulse" />
              <div className="h-4 w-24 rounded bg-[#E5E7EB]/70 animate-pulse" />
              <div className="h-8 w-20 rounded-md bg-[#E5E7EB]/80 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

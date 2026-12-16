import React from 'react';

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 w-full sm:flex-row sm:items-start sm:justify-between lg:items-center">
      <div className="min-w-0 flex-1">
        <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 leading-tight break-words">{title}</h1>
        {subtitle && (
          <p className="text-gray-500 text-xs sm:text-sm mt-1 max-w-3xl">{subtitle}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 sm:gap-3 w-full sm:w-auto shrink-0 self-start sm:self-auto">
          {actions}
        </div>
      )}
    </div>
  );
}

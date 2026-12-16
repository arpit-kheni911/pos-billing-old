import type { ReactNode } from 'react';
import { Card } from './Card';

interface AuthCardProps {
  children: ReactNode;
  title?: ReactNode;
  subtitle?: string;
  footer?: ReactNode;
}

export function AuthCard({ children, title, subtitle, footer }: AuthCardProps) {
  return (
    <Card className="w-full max-w-[440px] bg-white rounded-[28px] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.1)] p-10 border border-gray-50 shadow-xl">
      <div className="flex flex-col items-center mb-8">
        <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center mb-4 shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
          <svg className="w-6 h-6 text-[#7B1125]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        
        {title && (
          <h1 className="text-[32px] font-serif text-gray-900 mb-1 tracking-tight">
            {title}
          </h1>
        )}
        
        {subtitle && (
          <p className="text-gray-500 text-[15px] font-medium">{subtitle}</p>
        )}
      </div>

      <div className="w-full">
        {children}
      </div>

      {footer && (
        <div className="mt-8 text-center text-[14px] text-gray-500 font-medium">
          {footer}
        </div>
      )}
    </Card>
  );
}

import type { ReactNode, HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className, ...props }: CardProps) {
  // Default classes for the Card component
  const defaultClass = "bg-white rounded-2xl overflow-hidden border border-gray-100";
  
  return (
    <div 
      className={`${defaultClass} ${className || ''}`.trim()} 
      {...props}
    >
      {children}
    </div>
  );
}

import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  tooltip?: string;
  tooltipPosition?: 'top' | 'bottom' | 'left' | 'right';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading,
      leftIcon,
      rightIcon,
      children,
      disabled,
      type = 'button',
      tooltip,
      tooltipPosition = 'top',
      ...props
    },
    ref
  ) => {
    // Base styles: flex layout, font weights, interactive active-states, and disabled states
    const baseStyle =
      'inline-flex items-center justify-center font-semibold transition-all duration-200 focus:outline-none focus:ring-1 focus:ring-offset-1 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap select-none';

    // Variant style definitions matching the premium HORECA colors
    const variants = {
      primary: 'bg-[#7B1125] text-white hover:bg-[#5f0d1c] focus:ring-[#7B1125]',
      secondary: 'bg-[#FAF0F1] text-[#7B1125] border border-[#7B1125]/20 hover:bg-[#FAF0F1]/80 focus:ring-[#7B1125]',
      outline: 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 focus:ring-[#7B1125]/50',
      ghost: 'bg-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus:ring-gray-300',
      danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
    };

    // Responsive size classes: scales text, padding, and height automatically based on screen size
    const sizes = {
      xs: 'h-6 sm:h-6.5 px-2 text-[8px] sm:text-[9px] gap-0.5',
      sm: 'h-7 sm:h-7.5 px-2.5 sm:px-3 text-[9px] sm:text-[10px] gap-1',
      md: 'h-8 sm:h-8.5 px-3 sm:px-3.5 text-[10.5px] sm:text-[11.5px] gap-1',
      lg: 'h-8.5 sm:h-9 px-3.5 sm:px-4 text-[11.5px] sm:text-[12.5px] gap-1.5',
      icon: 'w-6.5 h-6.5 sm:w-7.5 sm:h-7.5 flex items-center justify-center shrink-0',
    };

    // Safe border radius configuration: defaults to rounded-lg unless overridden in className
    const borderRadius = className.includes('rounded-') ? '' : 'rounded-lg';

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${borderRadius} ${className}`}
        data-tooltip={tooltip}
        {...props}
      >
        {isLoading ? (
          <span className="animate-spin rounded-full h-3 w-3 sm:h-3.5 sm:w-3.5 border-2 border-current border-t-transparent mr-1" />
        ) : (
          leftIcon
        )}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';

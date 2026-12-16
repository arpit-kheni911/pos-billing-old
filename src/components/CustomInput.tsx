import { type ReactNode, type InputHTMLAttributes } from 'react';

export interface CustomInputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode;
  height?: string;
  width?: string;
  containerClassName?: string;
  label?: string;
}

export function CustomInput({
  icon,
  height = '32px',
  width = 'w-full',
  containerClassName = '',
  className = '',
  label,
  disabled,
  ...props
}: CustomInputProps) {
  const paddingLeftClass = icon ? 'pl-8' : 'pl-3';
  const heightStyle = height ? { height } : {};

  const inputClasses = `w-full text-left ${paddingLeftClass} pr-3 py-1 border rounded-md text-[11px] font-medium shadow-xs focus:outline-none focus:ring-1 transition-all placeholder:text-gray-400 ${
    disabled
      ? 'bg-gray-100 text-gray-500 cursor-not-allowed border-gray-200'
      : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400 focus:ring-[#7B1125] focus:border-[#7B1125]'
  } ${className}`;

  const inputContent = (
    <div className={`relative ${label ? 'w-full' : width} ${containerClassName}`}>
      {icon && (
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none text-gray-400">
          {icon}
        </span>
      )}
      <input
        disabled={disabled}
        className={inputClasses}
        style={{ ...heightStyle, ...props.style }}
        {...props}
      />
    </div>
  );

  if (label) {
    return (
      <div className={`flex flex-col gap-1 w-full ${width}`}>
        <label className="text-black text-[11px] font-semibold">{label}</label>
        {inputContent}
      </div>
    );
  }

  return inputContent;
}

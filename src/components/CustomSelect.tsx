import React, { useState, useRef, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search } from 'lucide-react';

export interface SelectOption {
  label: string;
  value: string | number;
}

export interface CustomSelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  options: SelectOption[];
  icon?: ReactNode;
  height?: string;
  width?: string;
  containerClassName?: string;
  onChange?: (e: any) => void;
  value?: string | number;
  label?: string;
  isSearch?: boolean;
  onSearch?: (searchTerm: string) => void;
}

export function CustomSelect({
  options,
  icon,
  height = '32px',
  width = 'w-full',
  containerClassName = '',
  className = '',
  value,
  onChange,
  disabled,
  name,
  label,
  isSearch = false,
  onSearch,
  ...props
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Reset search term when dropdown closes
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
    }
  }, [isOpen]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const isClickInsideContainer = containerRef.current?.contains(event.target as Node);
      const isClickInsideDropdown = dropdownRef.current?.contains(event.target as Node);

      if (!isClickInsideContainer && !isClickInsideDropdown) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update coordinates when opening or window resizes
  useEffect(() => {
    const updateCoords = () => {
      if (isOpen && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setCoords({
          top: rect.bottom + window.scrollY,
          left: rect.left + window.scrollX,
          width: rect.width,
        });
      }
    };

    updateCoords();

    if (isOpen) {
      window.addEventListener('resize', updateCoords);
      window.addEventListener('scroll', updateCoords, true);
    }

    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [isOpen]);

  const handleSelect = (option: SelectOption) => {
    if (onChange) {
      // Simulate a select change event
      const syntheticEvent = {
        target: { name, value: option.value, type: 'select-one' }
      };
      onChange(syntheticEvent as any);
    }
    setIsOpen(false);
  };

  const paddingLeftClass = icon ? 'pl-8' : 'pl-3';
  const heightStyle = height ? { height } : {};

  // Find selected label
  const selectedOption = options.find((o) => String(o.value) === String(value));
  const displayLabel = selectedOption ? selectedOption.label : 'Select...';

  // Filter options internally if onSearch is not provided
  const filteredOptions = isSearch && !onSearch
    ? options.filter((opt) => opt.label.toLowerCase().includes(searchTerm.toLowerCase()))
    : options;

  const selectContent = (
    <div className={`relative ${label ? 'w-full' : width} ${containerClassName}`} ref={containerRef}>
      {/* Hidden Native Select for accessibility/forms if needed */}
      <select name={name} value={value} onChange={() => { }} disabled={disabled} {...props} className="hidden">
        {options.map((opt, i) => (
          <option key={i} value={opt.value}>{opt.label}</option>
        ))}
      </select>

      {/* Select Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!isOpen && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            setCoords({
              top: rect.bottom + window.scrollY,
              left: rect.left + window.scrollX,
              width: rect.width,
            });
          }
          setIsOpen(!isOpen);
        }}
        className={`relative w-full flex items-center justify-between text-left ${paddingLeftClass} pr-9 py-1 border rounded-md text-[11.5px] font-semibold shadow-xs focus:outline-none focus:ring-1 transition-all ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed border-gray-200' : 'bg-white text-gray-800 cursor-pointer border-gray-300 hover:border-gray-400 focus:ring-[#7B1125] focus:border-[#7B1125]'
          } ${isOpen ? 'ring-1 ring-[#7B1125] border-[#7B1125]' : ''} ${className}`}
        style={{ fontSize: '11.5px', fontWeight: 500, ...heightStyle, ...props.style }}
      >
        {icon && (
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none text-gray-400">
            {icon}
          </span>
        )}
        <span className="truncate">{displayLabel}</span>
        <ChevronDown className={`w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#7B1125]' : ''}`} />
      </button>

      {/* Dropdown Menu using Portal to prevent clipping */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div
          ref={dropdownRef}
          className="absolute z-[9999] mt-1.5 bg-white border border-gray-200 rounded-lg shadow-[0_4px_20px_-4px_rgba(0,0,0,0.1)] overflow-hidden max-h-64 flex flex-col"
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            width: `${coords.width}px`
          }}
        >
          {isSearch && (
            <div className="p-2 border-b border-gray-100 shrink-0">
              <div className="relative flex items-center">
                <Search className="absolute left-2.5 w-3.5 h-3.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  className="w-full pl-8 pr-2 py-1.5 text-[11px] border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125] text-gray-700 bg-white"
                  style={{ fontSize: '11px' }}
                  value={searchTerm}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchTerm(val);
                    if (onSearch) onSearch(val);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              </div>
            </div>
          )}
          <ul className="p-1 overflow-y-auto custom-select-scrollbar">
            <style>{`
              .custom-select-scrollbar::-webkit-scrollbar {
                width: 8px;
              }
              .custom-select-scrollbar::-webkit-scrollbar-track {
                background: transparent;
              }
              .custom-select-scrollbar::-webkit-scrollbar-thumb {
                background: #9ca3af;
                border-radius: 4px;
              }
              .custom-select-scrollbar::-webkit-scrollbar-thumb:hover {
                background: #71717a;
              }
              .custom-select-scrollbar::-webkit-scrollbar-button:single-button {
                background-color: transparent;
                display: block;
                height: 10px;
                width: 8px;
                background-repeat: no-repeat;
                background-position: center;
              }
              .custom-select-scrollbar::-webkit-scrollbar-button:single-button:vertical:decrement {
                background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 24 24' fill='%239ca3af'><path d='M12 8l-6 6h12z'/></svg>");
                background-size: 8px;
              }
              .custom-select-scrollbar::-webkit-scrollbar-button:single-button:vertical:increment {
                background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 24 24' fill='%239ca3af'><path d='M12 16l-6-6h12z'/></svg>");
                background-size: 8px;
              }
            `}</style>
            {filteredOptions.map((option, index) => {
              const isSelected = String(option.value) === String(value);
              return (
                <li key={index}>
                  <button
                    type="button"
                    title={option.label}
                    onClick={() => handleSelect(option)}
                    className={`w-full text-left px-2.5 py-1.5 mb-0.5 last:mb-0 text-[11.5px] rounded-md transition-colors flex items-center justify-between ${isSelected
                      ? 'bg-red-50 text-[#7B1125] font-semibold'
                      : 'text-gray-700 hover:bg-gray-100 font-medium'
                      }`}
                    style={{ fontSize: '11.5px' }}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#7B1125] shrink-0 ml-2" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );

  if (label) {
    return (
      <div className={`flex flex-col gap-1 w-full ${width}`}>
        <label className="text-black text-[11px] font-semibold">{label}</label>
        {selectContent}
      </div>
    );
  }

  return selectContent;
}

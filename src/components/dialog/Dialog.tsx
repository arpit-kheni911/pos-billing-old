<<<<<<< HEAD
<<<<<<< HEAD
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button, type ButtonProps } from '../button/Button';
import { ModalLayer } from './ModalLayer';
import { dialogBackdropClass } from './dialogStyles';

const SIZE_CLASS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
} as const;

export type DialogSize = keyof typeof SIZE_CLASS;

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  size?: DialogSize;
  children?: ReactNode;
  footer?: ReactNode;
  /** Disables overlay click and the header X (e.g. while saving). */
  closeDisabled?: boolean;
  /** Edge-to-edge body (no default padding) for list-style content. */
  flush?: boolean;
  bodyClassName?: string;
  footerClassName?: string;
  panelClassName?: string;
  /** Overlay stacking. Default matches Admin ConfirmDialog. */
  zClassName?: string;
  stacked?: boolean;
};

/**
 * Shared centered dialog shell aligned with the Admin Panel
 * (rounded-xl, header + X, gray-50 footer, brand actions).
 */
export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
  closeDisabled = false,
  flush = false,
  bodyClassName = '',
  footerClassName = '',
  panelClassName = '',
  zClassName = 'z-[100]',
  stacked = false,
}: DialogProps) {
  if (!open) return null;

  const placement = 'flex items-center justify-center p-3 sm:p-4';
  const content = (
    <>
      <button
        type="button"
        className={`absolute inset-0 ${dialogBackdropClass}`}
        onClick={closeDisabled ? undefined : onClose}
        aria-label="Close"
        tabIndex={stacked ? -1 : undefined}
        disabled={closeDisabled}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative bg-white rounded-xl shadow-xl w-full ${SIZE_CLASS[size]} border border-gray-200 overflow-hidden flex flex-col max-h-[90vh] ${panelClassName}`}
      >
        <div className="flex items-start sm:items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-gray-200 bg-white shrink-0">
          <div className="min-w-0 flex-1 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 tracking-tight truncate">
              {title}
            </h2>
            {subtitle != null && subtitle !== '' && (
              <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5 line-clamp-2">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-100 shrink-0 disabled:opacity-50 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children != null && (
          <div
            className={`flex-1 overflow-y-auto min-h-0 overscroll-contain ${
              flush ? '' : 'px-5 sm:px-6 py-5'
            } ${bodyClassName}`}
          >
            {children}
          </div>
        )}

        {footer != null && (
          <div
            className={`shrink-0 px-5 sm:px-6 py-3 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 ${footerClassName}`}
          >
            {footer}
          </div>
        )}
      </div>
    </>
  );
  return stacked ? (
    <ModalLayer className={placement}>{content}</ModalLayer>
  ) : (
    <div className={`fixed inset-0 ${zClassName} ${placement}`}>{content}</div>
  );
}

/** Secondary / Cancel action — matches Admin Panel dialog footers. */
export function DialogCancelButton({
  children = 'Cancel',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <Button
      variant="outline"
      size="md"
      className={`w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}

/** Primary / Confirm / Save action — brand maroon. */
export function DialogPrimaryButton({
  children = 'Confirm',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <Button
      variant="primary"
      size="md"
      className={`w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}
=======
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button, type ButtonProps } from '../button/Button';
import { ModalLayer } from './ModalLayer';

const SIZE_CLASS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
} as const;

export type DialogSize = keyof typeof SIZE_CLASS;

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  size?: DialogSize;
  children?: ReactNode;
  footer?: ReactNode;
  /** Disables overlay click and the header X (e.g. while saving). */
  closeDisabled?: boolean;
  /** Edge-to-edge body (no default padding) for list-style content. */
  flush?: boolean;
  bodyClassName?: string;
  footerClassName?: string;
  panelClassName?: string;
  /** Overlay stacking. Default matches Admin ConfirmDialog. */
  zClassName?: string;
  stacked?: boolean;
};

/**
 * Shared centered dialog shell aligned with the Admin Panel
 * (rounded-xl, header + X, gray-50 footer, brand actions).
 */
export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
  closeDisabled = false,
  flush = false,
  bodyClassName = '',
  footerClassName = '',
  panelClassName = '',
  zClassName = 'z-[100]',
  stacked = false,
}: DialogProps) {
  if (!open) return null;

  const placement = 'flex items-center justify-center p-3 sm:p-4';
  const content = (
    <>
      <button
        type="button"
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={closeDisabled ? undefined : onClose}
        aria-label="Close"
        tabIndex={stacked ? -1 : undefined}
        disabled={closeDisabled}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative bg-white rounded-xl shadow-xl w-full ${SIZE_CLASS[size]} border border-gray-200 overflow-hidden flex flex-col max-h-[90vh] ${panelClassName}`}
      >
        <div className="flex items-start sm:items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-gray-200 bg-white shrink-0">
          <div className="min-w-0 flex-1 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 tracking-tight truncate">
              {title}
            </h2>
            {subtitle != null && subtitle !== '' && (
              <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5 line-clamp-2">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-100 shrink-0 disabled:opacity-50 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children != null && (
          <div
            className={`flex-1 overflow-y-auto min-h-0 overscroll-contain ${
              flush ? '' : 'px-5 sm:px-6 py-5'
            } ${bodyClassName}`}
          >
            {children}
          </div>
        )}

        {footer != null && (
          <div
            className={`shrink-0 px-5 sm:px-6 py-3 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 ${footerClassName}`}
          >
            {footer}
          </div>
        )}
      </div>
    </>
  );
  return stacked ? (
    <ModalLayer className={placement}>{content}</ModalLayer>
  ) : (
    <div className={`fixed inset-0 ${zClassName} ${placement}`}>{content}</div>
  );
}

/** Secondary / Cancel action — matches Admin Panel dialog footers. */
export function DialogCancelButton({
  children = 'Cancel',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <Button
      variant="outline"
      size="md"
      className={`w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}

/** Primary / Confirm / Save action — brand maroon. */
export function DialogPrimaryButton({
  children = 'Confirm',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <Button
      variant="primary"
      size="md"
      className={`w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}
>>>>>>> ab0675f81d937f4d7852ccad3239cad30eac91d6
=======
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button, type ButtonProps } from '../button/Button';
import { ModalLayer } from './ModalLayer';
import { dialogBackdropClass } from './dialogStyles';

const SIZE_CLASS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
} as const;

export type DialogSize = keyof typeof SIZE_CLASS;

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  size?: DialogSize;
  children?: ReactNode;
  footer?: ReactNode;
  /** Disables overlay click and the header X (e.g. while saving). */
  closeDisabled?: boolean;
  /** Edge-to-edge body (no default padding) for list-style content. */
  flush?: boolean;
  bodyClassName?: string;
  footerClassName?: string;
  panelClassName?: string;
  /** Overlay stacking. Default matches Admin ConfirmDialog. */
  zClassName?: string;
  stacked?: boolean;
};

/**
 * Shared centered dialog shell aligned with the Admin Panel
 * (rounded-xl, header + X, gray-50 footer, brand actions).
 */
export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
  closeDisabled = false,
  flush = false,
  bodyClassName = '',
  footerClassName = '',
  panelClassName = '',
  zClassName = 'z-[100]',
  stacked = false,
}: DialogProps) {
  if (!open) return null;

  const placement = 'flex items-center justify-center p-3 sm:p-4';
  const content = (
    <>
      <button
        type="button"
        className={`absolute inset-0 ${dialogBackdropClass}`}
        onClick={closeDisabled ? undefined : onClose}
        aria-label="Close"
        tabIndex={stacked ? -1 : undefined}
        disabled={closeDisabled}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative bg-white rounded-xl shadow-xl w-full ${SIZE_CLASS[size]} border border-gray-200 overflow-hidden flex flex-col max-h-[90vh] ${panelClassName}`}
      >
        <div className="flex items-start sm:items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-gray-200 bg-white shrink-0">
          <div className="min-w-0 flex-1 pr-2">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 tracking-tight truncate">
              {title}
            </h2>
            {subtitle != null && subtitle !== '' && (
              <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5 line-clamp-2">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-100 shrink-0 disabled:opacity-50 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children != null && (
          <div
            className={`flex-1 overflow-y-auto min-h-0 overscroll-contain ${
              flush ? '' : 'px-5 sm:px-6 py-5'
            } ${bodyClassName}`}
          >
            {children}
          </div>
        )}

        {footer != null && (
          <div
            className={`shrink-0 px-5 sm:px-6 py-3 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 ${footerClassName}`}
          >
            {footer}
          </div>
        )}
      </div>
    </>
  );
  return stacked ? (
    <ModalLayer className={placement}>{content}</ModalLayer>
  ) : (
    <div className={`fixed inset-0 ${zClassName} ${placement}`}>{content}</div>
  );
}

/** Secondary / Cancel action — matches Admin Panel dialog footers. */
export function DialogCancelButton({
  children = 'Cancel',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <Button
      variant="outline"
      size="md"
      className={`w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}

/** Primary / Confirm / Save action — brand maroon. */
export function DialogPrimaryButton({
  children = 'Confirm',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <Button
      variant="primary"
      size="md"
      className={`w-full sm:w-auto min-w-[90px] shadow-sm cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}
>>>>>>> 9ec4c1c5eccf5bf73368418c727dbb447932eb72

import type { ReactNode } from 'react';

export type FormFieldType =
  | 'text'
  | 'email'
  | 'number'
  | 'textarea'
  | 'select'
  | 'file'
  | 'radio'
  | 'checkbox'
  | 'custom';

export interface FormFieldContext {
  values: Record<string, unknown>;
  setValue: (name: string, value: unknown) => void;
  isEdit: boolean;
  context: Record<string, unknown>;
}

export interface FormFieldOption {
  label: string;
  value: string | number | boolean;
}

export interface FormFieldConfig {
  name: string;
  label?: string;
  type: FormFieldType;
  required?: boolean;
  disabled?: boolean | ((ctx: FormFieldContext) => boolean);
  hidden?: boolean | ((ctx: FormFieldContext) => boolean);
  helpText?: string | ((ctx: FormFieldContext) => string | undefined);
  helpTextVariant?: 'default' | 'danger';
  placeholder?: string;
  colSpan?: 1 | 2;
  options?: FormFieldOption[];
  optionsContextKey?: string;
  optionLabelKey?: string;
  optionValueKey?: string;
  accept?: string;
  emptyOptionLabel?: string;
  render?: (ctx: FormFieldContext) => ReactNode;
  onValueChange?: (value: unknown, ctx: FormFieldContext) => void;
}

export interface FormSectionConfig {
  title: string;
  description?: string;
  columns?: 1 | 2;
  fields: FormFieldConfig[];
}

export interface FormDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  loading?: boolean;
  saving?: boolean;
  loadingText?: string;
  submitLabel?: string;
  cancelLabel?: string;
  onSubmit: () => void | Promise<void>;
  width?: string;
  children?: ReactNode;
  footer?: ReactNode;
  disableSubmit?: boolean;
}

export interface DynamicFormProps {
  sections: FormSectionConfig[];
  values: Record<string, unknown>;
  onChange: (name: string, value: unknown) => void;
  isEdit?: boolean;
  context?: Record<string, unknown>;
}

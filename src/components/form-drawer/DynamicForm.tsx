import type { FormFieldConfig, FormFieldContext, FormSectionConfig } from './types';
import { FORM_INPUT_CLASS } from './formStyles';
import { CustomSelect } from '../CustomSelect';

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-semibold text-gray-700 mb-1">
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function HelpText({ children, variant = 'default' }: { children: React.ReactNode; variant?: 'default' | 'danger' }) {
  return (
    <p className={`text-xs mt-1 ${variant === 'danger' ? 'text-red-500' : 'text-gray-500'}`}>{children}</p>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[15px] font-bold text-gray-900 border-b border-gray-200 pb-2 mb-4">{children}</h3>
  );
}

function resolveBool(value: boolean | ((ctx: FormFieldContext) => boolean) | undefined, ctx: FormFieldContext) {
  if (typeof value === 'function') return value(ctx);
  return value ?? false;
}

function resolveOptions(field: FormFieldConfig, ctx: FormFieldContext) {
  if (field.options?.length) return field.options;

  if (field.optionsContextKey) {
    const items = ctx.context[field.optionsContextKey];
    if (!Array.isArray(items)) return [];

    const labelKey = field.optionLabelKey || 'label';
    const valueKey = field.optionValueKey || 'value';

    return items.map((item: Record<string, unknown>) => ({
      label: String(item[labelKey] ?? ''),
      value: item[valueKey] as string | number | boolean,
    }));
  }

  return [];
}

function renderField(field: FormFieldConfig, ctx: FormFieldContext) {
  if (resolveBool(field.hidden, ctx)) return null;

  if (field.type === 'custom' && field.render) {
    return (
      <div key={field.name} className={field.colSpan === 2 ? 'sm:col-span-2' : undefined}>
        {field.render(ctx)}
      </div>
    );
  }

  const disabled = resolveBool(field.disabled, ctx);
  const value = ctx.values[field.name];
  const setValue = (next: unknown) => {
    ctx.setValue(field.name, next);
    field.onValueChange?.(next, ctx);
  };

  const fieldNode = (() => {
    switch (field.type) {
      case 'textarea':
        return (
          <textarea
            className={`${FORM_INPUT_CLASS} min-h-[80px]`}
            value={String(value ?? '')}
            disabled={disabled}
            placeholder={field.placeholder}
            onChange={(e) => setValue(e.target.value)}
          />
        );

      case 'select': {
        const options = resolveOptions(field, ctx);
        const emptyLabel = field.emptyOptionLabel || 'Select';
        const formattedOptions = [
          { label: emptyLabel, value: '' },
          ...options.map((opt) => ({ label: opt.label, value: String(opt.value) }))
        ];
        return (
          <CustomSelect
            value={value === null || value === undefined ? '' : String(value)}
            disabled={disabled}
            onChange={(e: any) => {
              const raw = e.target.value;
              if (raw === '') {
                setValue(null);
                return;
              }
              const num = Number(raw);
              setValue(Number.isNaN(num) ? raw : num);
            }}
            options={formattedOptions}
            height="36px"
            isSearch={options.length > 5}
          />
        );
      }

      case 'file':
        return (
          <input
            type="file"
            accept={field.accept}
            className={FORM_INPUT_CLASS}
            disabled={disabled}
            onChange={(e) => setValue(e.target.files?.[0] ?? null)}
          />
        );

      case 'radio':
        return (
          <div className="flex flex-wrap gap-4 mt-2">
            {(field.options || []).map((opt) => (
              <label key={String(opt.value)} className="flex items-center gap-2 text-sm capitalize cursor-pointer">
                <input
                  type="radio"
                  name={field.name}
                  checked={value === opt.value}
                  disabled={disabled}
                  onChange={() => setValue(opt.value)}
                  className="text-[#7B1125] focus:ring-[#7B1125]"
                />
                {opt.label}
              </label>
            ))}
          </div>
        );

      case 'checkbox':
        return (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(value)}
              disabled={disabled}
              onChange={(e) => setValue(e.target.checked)}
              className="rounded text-[#7B1125]"
            />
            {field.label && <span className="text-sm font-medium text-gray-700">{field.label}</span>}
          </label>
        );

      case 'email':
      case 'number':
      case 'text':
      default:
        return (
          <input
            type={field.type === 'email' ? 'email' : field.type === 'number' ? 'number' : 'text'}
            className={FORM_INPUT_CLASS}
            value={value === null || value === undefined ? '' : String(value)}
            disabled={disabled}
            placeholder={field.placeholder}
            onChange={(e) =>
              setValue(field.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)
            }
          />
        );
    }
  })();

  if (field.type === 'checkbox') {
    return (
      <div key={field.name} className={field.colSpan === 2 ? 'sm:col-span-2' : undefined}>
        {fieldNode}
        {field.helpText && (
          <HelpText variant={field.helpTextVariant}>
            {typeof field.helpText === 'function' ? field.helpText(ctx) : field.helpText}
          </HelpText>
        )}
      </div>
    );
  }

  return (
    <div key={field.name} className={field.colSpan === 2 ? 'sm:col-span-2' : undefined}>
      {field.label && <FieldLabel required={field.required}>{field.label}</FieldLabel>}
      {fieldNode}
      {(() => {
        const text = typeof field.helpText === 'function' ? field.helpText(ctx) : field.helpText;
        return text ? <HelpText variant={field.helpTextVariant}>{text}</HelpText> : null;
      })()}
    </div>
  );
}

export function DynamicForm({
  sections,
  values,
  onChange,
  isEdit = false,
  context = {},
}: {
  sections: FormSectionConfig[];
  values: Record<string, unknown>;
  onChange: (name: string, value: unknown) => void;
  isEdit?: boolean;
  context?: Record<string, unknown>;
}) {
  const fieldCtx: FormFieldContext = {
    values,
    setValue: onChange,
    isEdit,
    context,
  };

  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.title}>
          <SectionTitle>{section.title}</SectionTitle>
          {section.description && <HelpText>{section.description}</HelpText>}
          <div
            className={`mt-4 ${
              section.columns === 2
                ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
                : 'space-y-4'
            }`}
          >
            {section.fields.map((field, index) =>
              renderField({ ...field, name: field.name || `field-${index}` }, fieldCtx),
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

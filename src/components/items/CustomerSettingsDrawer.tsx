import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { FormDrawer } from '../form-drawer/FormDrawer';
import { CustomDate } from '../CustomDate';
import { orderService } from '../../services/order';
import { useOutletId } from '../../hooks/useBillingData';
import {
  extrasFromDraft,
  saveCustomerProfileExtras,
} from '../../utils/customerProfile';
import type { CustomerDraft } from './CustomerDetails';

const ALLERGEN_OPTIONS = [
  'Dairy',
  'Gluten',
  'Nuts',
  'Peanuts',
  'Eggs',
  'Soy',
  'Shellfish',
  'Fish',
  'Sesame',
] as const;

const COOKING_PREFERENCE_OPTIONS = [
  'Less Spicy',
  'Extra Spicy',
  'No Oil',
  'Less Oil',
  'Well Done',
  'Medium',
  'No Onion',
  'No Garlic',
] as const;

const labelClass = 'text-[12px] font-semibold text-gray-700';
const inputClass =
  'w-full h-10 px-3 border border-gray-200 rounded-lg text-[13px] text-gray-800 bg-white placeholder:text-gray-400 shadow-xs focus:outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/30 transition-colors';

interface CustomerSettingsDrawerProps {
  open: boolean;
  value: CustomerDraft;
  onClose: () => void;
  onSave: (patch: Partial<CustomerDraft>) => void;
}

function draftToForm(value: CustomerDraft) {
  return {
    phone: value.phone,
    name: value.name,
    address: value.address,
    email: value.email,
    dob: value.dob,
    anniversary: value.anniversary,
    allergens: value.allergens,
    cookingPreference: value.cookingPreference,
    doNotSendUpdate: value.doNotSendUpdate,
    markAsFavorite: value.markAsFavorite,
    tags: value.tags,
    remark: value.remark,
  };
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

function ThemeCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2.5 text-[13px] text-gray-800 cursor-pointer select-none text-left w-full"
    >
      <span
        className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
          checked
            ? 'bg-[#7B1125] border-[#7B1125] text-white'
            : 'bg-white border-gray-300 hover:border-[#7B1125]/50'
        }`}
        aria-hidden
      >
        {checked && <Check className="w-3 h-3 stroke-[3]" />}
      </span>
      <span>{label}</span>
    </button>
  );
}

/** Shared themed dropdown used for both allergens (multi) and cooking preference (single). */
function ThemeSelect({
  options,
  value,
  placeholder,
  multiple = false,
  onChange,
}: {
  options: readonly string[];
  value: string | string[];
  placeholder: string;
  multiple?: boolean;
  onChange: (next: string | string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = multiple
    ? (Array.isArray(value) ? value : [])
    : value
      ? [String(value)]
      : [];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !menuRef.current?.contains(t)) {
        setOpen(false);
      }
    };
    const updateCoords = () => {
      if (!rootRef.current) return;
      const rect = rootRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + window.scrollY + 6,
        left: rect.left + window.scrollX,
        width: rect.width,
      });
    };
    updateCoords();
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [open]);

  const toggle = (option: string) => {
    if (multiple) {
      const next = selected.includes(option)
        ? selected.filter((a) => a !== option)
        : [...selected, option];
      onChange(next);
      return;
    }
    onChange(option === value ? '' : option);
    setOpen(false);
  };

  const display = selected.length ? selected.join(', ') : placeholder;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => {
          if (!open && rootRef.current) {
            const rect = rootRef.current.getBoundingClientRect();
            setCoords({
              top: rect.bottom + window.scrollY + 6,
              left: rect.left + window.scrollX,
              width: rect.width,
            });
          }
          setOpen((o) => !o);
        }}
        className={`relative w-full h-10 flex items-center justify-between gap-2 pl-3 pr-9 text-left border rounded-lg text-[13px] shadow-xs bg-white transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125] ${
          open
            ? 'border-[#7B1125] ring-1 ring-[#7B1125]'
            : 'border-gray-200 hover:border-gray-300'
        }`}
      >
        <span
          className={`truncate font-normal ${selected.length ? 'text-gray-800' : 'text-gray-400'}`}
        >
          {display}
        </span>
        <ChevronDown
          className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#7B1125]' : 'text-gray-400'
          }`}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            className="absolute z-[9999] bg-white border border-gray-200 rounded-lg shadow-[0_4px_20px_-4px_rgba(0,0,0,0.12)] overflow-hidden max-h-52 flex flex-col"
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
          >
            <ul className="p-1 overflow-y-auto">
              {options.map((option) => {
                const isSelected = selected.includes(option);
                return (
                  <li key={option}>
                    <button
                      type="button"
                      onClick={() => toggle(option)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 mb-0.5 last:mb-0 rounded-md text-[13px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FAF0F1] text-[#7B1125] font-semibold'
                          : 'text-gray-700 hover:bg-[#FAF0F1]/60 font-medium'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#7B1125] border-[#7B1125] text-white'
                            : 'bg-white border-gray-300'
                        }`}
                        aria-hidden
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span className="truncate">{option}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}

export function CustomerSettingsDrawer({
  open,
  value,
  onClose,
  onSave,
}: CustomerSettingsDrawerProps) {
  const outletId = useOutletId();
  const [form, setForm] = useState(() => draftToForm(value));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setForm(draftToForm(value));
  }, [open, value]);

  const set =
    <K extends keyof typeof form>(key: K) =>
    (next: (typeof form)[K]) =>
      setForm((prev) => ({ ...prev, [key]: next }));

  const handleSave = async () => {
    const phone = form.phone.trim();
    const name = form.name.trim();
    const address = form.address.trim();
    const email = form.email.trim();
    const patch: Partial<CustomerDraft> = {
      phone,
      name,
      address,
      email,
      dob: form.dob.trim(),
      anniversary: form.anniversary.trim(),
      allergens: form.allergens,
      cookingPreference: form.cookingPreference,
      doNotSendUpdate: form.doNotSendUpdate,
      markAsFavorite: form.markAsFavorite,
      tags: form.tags.trim(),
      remark: form.remark.trim(),
      customerId:
        value.customerId &&
        phone === value.phone.trim() &&
        name === value.name.trim()
          ? value.customerId
          : null,
    };

    if (!phone && !name && !address && !email) {
      toast.error('Enter mobile number or customer name');
      return;
    }

    setSaving(true);
    try {
      if (phone) {
        const res = await orderService.customerUpsert(
          {
            phone,
            name: name || undefined,
            email: email || undefined,
            address: address || undefined,
          },
          outletId,
        );
        const saved = (res?.data ?? res) as {
          id?: string;
          phone?: string;
          name?: string | null;
          email?: string | null;
          address?: string | null;
        };
        if (saved?.id) {
          patch.customerId = saved.id;
          patch.phone = saved.phone || phone;
          patch.name = saved.name || name;
          patch.email = saved.email || email;
          patch.address = saved.address || address;
        }
      }

      saveCustomerProfileExtras(
        outletId,
        patch.phone || phone,
        extrasFromDraft({
          dob: patch.dob || '',
          anniversary: patch.anniversary || '',
          allergens: patch.allergens || [],
          cookingPreference: patch.cookingPreference || '',
          doNotSendUpdate: Boolean(patch.doNotSendUpdate),
          markAsFavorite: Boolean(patch.markAsFavorite),
          tags: patch.tags || '',
          remark: patch.remark || '',
        }),
      );

      onSave(patch);
      toast.success('Customer details saved');
      onClose();
    } catch {
      toast.error('Could not save customer details');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Customer Details"
      submitLabel="Save"
      cancelLabel="Cancel"
      saving={saving}
      onSubmit={handleSave}
    >
      <p className="text-[13px] font-medium text-gray-600 mb-4">
        Enter below information:
      </p>

      <div className="flex flex-col gap-3.5">
        <Field label="Mobile Number">
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => set('phone')(e.target.value.replace(/[^0-9+]/g, ''))}
            placeholder="Enter mobile number"
            inputMode="tel"
            autoComplete="tel"
            className={inputClass}
          />
        </Field>

        <Field label="Customer Name">
          <input
            type="text"
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
            placeholder="Enter customer name"
            autoComplete="name"
            className={inputClass}
          />
        </Field>

        <Field label="Address">
          <input
            type="text"
            value={form.address}
            onChange={(e) => set('address')(e.target.value)}
            placeholder="Enter address"
            autoComplete="street-address"
            className={inputClass}
          />
        </Field>

        <Field label="Email">
          <input
            type="email"
            value={form.email}
            onChange={(e) => set('email')(e.target.value)}
            placeholder="Enter email"
            autoComplete="email"
            className={inputClass}
          />
        </Field>

        <CustomDate
          label="Date of Birth"
          pickerStyle="custom"
          value={form.dob}
          onChange={(val) => set('dob')(val)}
          height="40px"
          icon={<Calendar className="w-4 h-4 text-gray-400" />}
        />

        <CustomDate
          label="Date of Anniversary"
          pickerStyle="custom"
          value={form.anniversary}
          onChange={(val) => set('anniversary')(val)}
          height="40px"
          icon={<Calendar className="w-4 h-4 text-gray-400" />}
        />

        <Field label="Allergens">
          <ThemeSelect
            multiple
            options={ALLERGEN_OPTIONS}
            value={form.allergens}
            placeholder="Select Allergens"
            onChange={(next) => set('allergens')(next as string[])}
          />
        </Field>

        <Field label="Cooking Preference">
          <ThemeSelect
            options={COOKING_PREFERENCE_OPTIONS}
            value={form.cookingPreference}
            placeholder="Select Cooking Preference"
            onChange={(next) => set('cookingPreference')(String(next))}
          />
        </Field>

        <div className="flex flex-col gap-2.5 pt-0.5">
          <ThemeCheckbox
            checked={form.doNotSendUpdate}
            onChange={set('doNotSendUpdate')}
            label="Do not send any Update"
          />
          <ThemeCheckbox
            checked={form.markAsFavorite}
            onChange={set('markAsFavorite')}
            label="Mark as Favorite"
          />
        </div>

        <Field label="Customer Tags">
          <input
            type="text"
            value={form.tags}
            onChange={(e) => set('tags')(e.target.value)}
            placeholder="Enter customer tags"
            className={inputClass}
          />
        </Field>

        <Field label="Customer Remark">
          <textarea
            value={form.remark}
            onChange={(e) => set('remark')(e.target.value)}
            placeholder="Enter customer remark"
            rows={4}
            className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 bg-white placeholder:text-gray-400 shadow-xs focus:outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/30 transition-colors resize-none"
          />
        </Field>
      </div>
    </FormDrawer>
  );
}

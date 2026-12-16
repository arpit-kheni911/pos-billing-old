import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { OPERATIONS_BASE, sectionPath } from '../utils/sectionPath';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ChevronLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../components/button/Button';
import { CustomInput } from '../components/CustomInput';
import { CustomSelect } from '../components/CustomSelect';
import {
  useCategories,
  useDineInMenu,
  useMenus,
  useOutletId,
} from '../hooks/useBillingData';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchSubMastersList } from '../store/slices/subMasterSlice';
import { itemService, type ItemRecord } from '../services/item';
import { createBillingItemAcrossMenus } from '../utils/createBillingItem';
import { masterSlabPercent } from '../utils/gst';

const DIETARY_MASTER = 'Dietary';
const TAX_MASTER = 'GST_Slab';
const DEFAULT_TAX_PERCENT = 5;

type ChoiceKey = 'veg' | 'nonveg' | 'egg';

type FormState = {
  name: string;
  categoryId: string;
  shortCode: string;
  shortCode2: string;
  choice: ChoiceKey;
  orderTypes: string[];
  price: string;
  description: string;
  taxCode: string;
};

const EMPTY_FORM: FormState = {
  name: '',
  categoryId: '',
  shortCode: '',
  shortCode2: '',
  choice: 'veg',
  orderTypes: ['delivery', 'dine'],
  price: '',
  description: '',
  taxCode: '',
};

function FieldLabel({
  children,
  required,
}: {
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block text-[11px] font-semibold text-gray-800 mb-1">
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function matchDietaryCode(
  rows: { code?: string; name?: string; isDefault?: boolean; is_default?: boolean }[],
  key: ChoiceKey,
) {
  const needle =
    key === 'veg' ? ['veg'] : key === 'egg' ? ['egg'] : ['non', 'nonveg', 'non-veg'];

  const hit = rows.find((row) => {
    const hay = `${row.code || ''} ${row.name || ''}`.toLowerCase();
    if (key === 'veg') {
      return hay.includes('veg') && !hay.includes('non') && !hay.includes('egg');
    }
    return needle.some((n) => hay.includes(n));
  });

  if (hit) return hit.code || hit.name || '';
  if (key === 'veg') return 'Veg';
  if (key === 'egg') return 'Egg';
  return 'Non-Veg';
}

function choiceFromDietary(dietary?: string | null): ChoiceKey {
  const hay = String(dietary || '').toLowerCase();
  if (hay.includes('egg')) return 'egg';
  if (hay.includes('non')) return 'nonveg';
  return 'veg';
}

function orderTypesFromItem(item: ItemRecord): string[] {
  const types: string[] = [];
  if (item.expose_online) types.push('delivery');
  if (item.expose_kiosk) types.push('dine');
  return types.length ? types : ['delivery', 'dine'];
}

export function AddItemPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { itemId } = useParams<{ itemId?: string }>();
  const isEdit = Boolean(itemId);
  const itemsListPath = sectionPath(pathname, 'menu-configuration/items');
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const outletId = useOutletId();

  const { data: dineIn, isLoading: menuLoading } = useDineInMenu();
  const { data: menus = [] } = useMenus();
  const menuId = dineIn?.menu?.id;

  const { data: categories = [], isLoading: categoriesLoading } = useCategories(menuId);

  const dietaryRows = useAppSelector((s) => s.subMasters.byCode[DIETARY_MASTER] || []);
  const taxRows = useAppSelector((s) => s.subMasters.byCode[TAX_MASTER] || []);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [loadingItem, setLoadingItem] = useState(false);

  useEffect(() => {
    if (!outletId) return;
    void dispatch(
      fetchSubMastersList({
        masterCode: DIETARY_MASTER,
        params: { pageSize: 100, outlet_id: outletId },
        cache: true,
      }),
    );
    void dispatch(
      fetchSubMastersList({
        masterCode: TAX_MASTER,
        params: { pageSize: 100, outlet_id: outletId },
        cache: true,
      }),
    );
  }, [dispatch, outletId]);

  useEffect(() => {
    if (isEdit || form.taxCode || !taxRows.length) return;
    const tax5 = taxRows.find((r) => masterSlabPercent(r) === DEFAULT_TAX_PERCENT);
    const markedDefault = taxRows.find(
      (r) => r.isDefault || (r as { is_default?: boolean }).is_default,
    );
    const pick = tax5 || markedDefault;
    if (pick) {
      setForm((prev) => ({ ...prev, taxCode: pick.code || pick.name }));
    }
  }, [taxRows, form.taxCode, isEdit]);

  useEffect(() => {
    if (!isEdit || !itemId || !outletId || !menuId) return;
    let cancelled = false;
    setLoadingItem(true);
    void itemService
      .getDetails(itemId, outletId, menuId)
      .then((res) => {
        if (cancelled) return;
        const item = res.data as ItemRecord | undefined;
        if (!item) {
          toast.error('Item not found');
          navigate(itemsListPath, { replace: true });
          return;
        }
        setForm({
          name: item.name || '',
          categoryId: item.category_id || '',
          shortCode: item.short_code || '',
          shortCode2: '',
          choice: choiceFromDietary(item.dietary),
          orderTypes: orderTypesFromItem(item),
          price: item.price != null ? String(item.price) : '',
          description: item.description || '',
          taxCode: item.tax_codes?.[0] || item.tax_ids?.[0] || '',
        });
      })
      .catch(() => {
        if (cancelled) return;
        toast.error('Failed to load item');
        navigate(itemsListPath, { replace: true });
      })
      .finally(() => {
        if (!cancelled) setLoadingItem(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isEdit, itemId, outletId, menuId, navigate]);

  const categoryOptions = useMemo(
    () => [
      { label: 'Select Category', value: '' },
      ...categories.map((c) => ({ label: c.name, value: c.id })),
    ],
    [categories],
  );

  const taxOptions = useMemo(
    () => [
      { label: 'Select Tax', value: '' },
      ...taxRows.map((t) => ({
        label: t.display_value || t.name,
        value: t.code || t.name,
      })),
    ],
    [taxRows],
  );

  const patch = (partial: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...partial }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(partial).forEach((key) => {
        delete next[key];
      });
      return next;
    });
  };

  const toggleOrderType = (value: string) => {
    setForm((prev) => {
      const exists = prev.orderTypes.includes(value);
      const orderTypes = exists
        ? prev.orderTypes.filter((t) => t !== value)
        : [...prev.orderTypes, value];
      return { ...prev, orderTypes };
    });
    setErrors((prev) => {
      if (!prev.orderTypes) return prev;
      const next = { ...prev };
      delete next.orderTypes;
      return next;
    });
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Name is required';
    if (!form.categoryId) next.categoryId = 'Category is required';
    if (!form.shortCode.trim()) next.shortCode = 'Short code is required';
    if (!form.choice) next.choice = 'Choice is required';
    if (!form.orderTypes.length) next.orderTypes = 'Select at least one order type';
    const price = Number(form.price);
    if (form.price === '' || !Number.isFinite(price) || price < 0) {
      next.price = 'Valid price is required';
    }
    if (!form.taxCode) next.taxCode = 'Item wise tax is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      toast.error('Please fix highlighted fields');
      return;
    }
    if (!outletId) {
      toast.error('Outlet is not ready');
      return;
    }

    const dietary = matchDietaryCode(dietaryRows, form.choice);
    const taxCodes = form.taxCode ? [form.taxCode] : [];
    const normalized = form.orderTypes.map((t) => t.toLowerCase());
    const expose_online = normalized.some(
      (t) => t.includes('online') || t.includes('delivery'),
    );
    const expose_kiosk = normalized.some(
      (t) => t.includes('dine') || t.includes('kiosk'),
    );

    setSaving(true);
    try {
      if (isEdit && itemId) {
        await itemService.update(
          itemId,
          {
            category_id: form.categoryId,
            name: form.name.trim(),
            short_code: form.shortCode.trim() || null,
            online_display_name: form.name.trim() || null,
            price: Number(form.price) || 0,
            description: form.description.trim() || null,
            dietary,
            tax_codes: taxCodes,
            expose_online,
            expose_kiosk,
          },
          outletId,
          menuId,
        );
        toast.success('Item updated');
      } else {
        const menuSource = menus.length
          ? menus
          : dineIn?.menu
            ? [dineIn.menu]
            : [];

        const result = await createBillingItemAcrossMenus({
          outletId,
          categoryId: form.categoryId,
          name: form.name,
          shortCode: form.shortCode,
          shortCode2: form.shortCode2,
          price: Number(form.price) || 0,
          description: form.description,
          dietary,
          taxCodes,
          orderTypes: form.orderTypes,
          menus: menuSource,
        });

        if (result.failedCount > 0) {
          toast.success(
            `Item created on ${result.createdCount} menu(s). ${result.failedCount} channel(s) failed.`,
          );
        } else {
          toast.success(
            `Item created on ${result.createdCount} menus (On for Offline only).`,
          );
        }
      }

      await queryClient.invalidateQueries({ queryKey: ['billing-items'] });
      await queryClient.invalidateQueries({ queryKey: ['billing-categories'] });
      navigate(itemsListPath, { replace: true });
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(
        e.response?.data?.message ||
          e.message ||
          (isEdit ? 'Failed to update item' : 'Failed to create item'),
      );
    } finally {
      setSaving(false);
    }
  };

  const choiceButtons: { key: ChoiceKey; label: string; dot: string; active: string }[] = [
    {
      key: 'veg',
      label: 'Veg',
      dot: 'bg-emerald-500',
      active: 'border-emerald-500 bg-emerald-50 text-emerald-800',
    },
    {
      key: 'nonveg',
      label: 'Non-Veg',
      dot: 'bg-red-500',
      active: 'border-red-400 bg-red-50 text-red-800',
    },
    {
      key: 'egg',
      label: 'Egg',
      dot: 'bg-amber-400',
      active: 'border-amber-400 bg-amber-50 text-amber-900',
    },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-124px)] overflow-hidden bg-white">
      <div className="shrink-0 px-4 md:px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">
          {isEdit ? 'Edit Item' : 'Add Item'}
        </h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(OPERATIONS_BASE)}
          leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
          className="cursor-pointer"
          title="Back to Operations"
        >
          Back
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#F7F7F8]">
        {!isEdit && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-[12px] text-amber-900 leading-relaxed">
              <p className="font-bold mb-0.5">Available for offline billing only</p>
              <p>
                Items added here are <strong>On for Offline</strong> only. Online, DineIn QR,
                and other channels are created as <strong>Off / Inactive</strong> — turn them
                on later from Item On/Off or Area-wise pricing.
              </p>
            </div>
          </div>
        )}

        {loadingItem && (
          <div className="mb-4 text-sm text-gray-500">Loading item…</div>
        )}

        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 md:p-5">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#7B1125] text-white text-[11px] font-bold">
              1
            </span>
            <h2 className="text-sm font-bold text-gray-900">Items 1</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Name</FieldLabel>
              <CustomInput
                value={form.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder="Item name"
                height="36px"
                className={errors.name ? '!border-red-400' : ''}
              />
              {errors.name && (
                <p className="text-[10px] text-red-500 mt-1">{errors.name}</p>
              )}
            </div>

            <div>
              <FieldLabel required>Category</FieldLabel>
              <CustomSelect
                options={categoryOptions}
                value={form.categoryId}
                onChange={(e) => patch({ categoryId: String(e.target.value) })}
                height="36px"
                disabled={menuLoading || categoriesLoading}
                isSearch
                className={errors.categoryId ? '!border-red-400' : ''}
              />
              {errors.categoryId && (
                <p className="text-[10px] text-red-500 mt-1">{errors.categoryId}</p>
              )}
            </div>

            <div>
              <FieldLabel required>Short Code</FieldLabel>
              <CustomInput
                value={form.shortCode}
                onChange={(e) => patch({ shortCode: e.target.value })}
                placeholder="Short code"
                height="36px"
                className={errors.shortCode ? '!border-red-400' : ''}
              />
              {errors.shortCode && (
                <p className="text-[10px] text-red-500 mt-1">{errors.shortCode}</p>
              )}
            </div>

            <div>
              <FieldLabel>Short Code 2</FieldLabel>
              <CustomInput
                value={form.shortCode2}
                onChange={(e) => patch({ shortCode2: e.target.value })}
                placeholder="Optional"
                height="36px"
              />
            </div>

            <div>
              <FieldLabel required>Choice</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {choiceButtons.map((opt) => {
                  const selected = form.choice === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => patch({ choice: opt.key })}
                      className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-[12px] font-semibold cursor-pointer transition-colors ${
                        selected
                          ? opt.active
                          : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {errors.choice && (
                <p className="text-[10px] text-red-500 mt-1">{errors.choice}</p>
              )}
            </div>

            <div>
              <FieldLabel required>Order Type</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'delivery', label: 'Delivery' },
                  { value: 'dine', label: 'Dine In' },
                ].map((opt) => {
                  const selected = form.orderTypes.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleOrderType(opt.value)}
                      className={`h-9 px-4 rounded-lg border text-[12px] font-semibold cursor-pointer transition-colors ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-emerald-500 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {errors.orderTypes && (
                <p className="text-[10px] text-red-500 mt-1">{errors.orderTypes}</p>
              )}
            </div>

            <div>
              <FieldLabel required>Price (₹)</FieldLabel>
              <CustomInput
                type="number"
                min={0}
                step="0.01"
                value={form.price}
                onChange={(e) => patch({ price: e.target.value })}
                placeholder="0.00"
                height="36px"
                className={errors.price ? '!border-red-400' : ''}
              />
              {errors.price && (
                <p className="text-[10px] text-red-500 mt-1">{errors.price}</p>
              )}
            </div>

            <div>
              <FieldLabel>Description</FieldLabel>
              <textarea
                value={form.description}
                onChange={(e) => patch({ description: e.target.value })}
                rows={3}
                placeholder="Optional description"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-[11px] font-medium text-gray-700 shadow-xs focus:outline-none focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125] placeholder:text-gray-400 resize-y min-h-[72px]"
              />
            </div>

            <div className="md:col-span-2">
              <FieldLabel required>Item wise Tax</FieldLabel>
              <CustomSelect
                options={taxOptions}
                value={form.taxCode}
                onChange={(e) => patch({ taxCode: String(e.target.value) })}
                height="36px"
                isSearch
                className={errors.taxCode ? '!border-red-400' : ''}
              />
              {errors.taxCode && (
                <p className="text-[10px] text-red-500 mt-1">{errors.taxCode}</p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(itemsListPath)}
            className="cursor-pointer !border-[#7B1125]/40 !text-[#7B1125]"
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleSave()}
            isLoading={saving}
            disabled={saving || loadingItem || !outletId}
            className="cursor-pointer min-w-[88px]"
          >
            {isEdit ? 'Update' : 'Save'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default AddItemPage;

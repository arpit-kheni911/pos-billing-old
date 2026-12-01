import { useEffect, useMemo, useRef, useState } from 'react';
import Joi from 'joi';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { FormDrawer } from '../form-drawer/FormDrawer';
import { CustomInput } from '../CustomInput';
import { CustomSelect } from '../CustomSelect';
import { Button } from '../button/Button';
import {
  tableAreaService,
  type AreaType,
  type TableAreaRecord,
} from '../../services/table';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchSubMastersList } from '../../store/slices/subMasterSlice';
import { getToastErrorMessage } from '../../utils/toastError';

const AREA_TYPE_MASTER_CODE = 'AREA_TYPE';

type Props = {
  open: boolean;
  editId?: string | null;
  outletId: string;
  onClose: () => void;
  onSaved: () => void;
};

const FALLBACK_AREA_TYPE_OPTIONS = [
  { value: '', label: 'Select Area Type' },
  { value: 'dine_in', label: 'Dine In' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'takeaway', label: 'Takeaway' },
  { value: 'aggregator', label: 'Aggregator' },
  { value: 'other', label: 'Other' },
];

const DEFAULT_FORM = {
  name: '',
  discountPercent: '',
  areaType: '' as AreaType,
  sequence: '0',
  status: true,
};

function recordToForm(record: TableAreaRecord) {
  return {
    name: record.name,
    discountPercent: record.discount_percent != null ? String(record.discount_percent) : '',
    areaType: record.area_type || '',
    sequence: String(record.sequence ?? 0),
    status: record.is_active ?? true,
  };
}

function getErrorMessage(err: unknown, fallback: string) {
  return getToastErrorMessage(err, fallback);
}

export function AreaFormDrawer({
  open,
  editId,
  outletId,
  onClose,
  onSaved,
}: Props) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const isEdit = Boolean(editId);

  const areaTypeRows = useAppSelector(
    (state) => state.subMasters.byCode[AREA_TYPE_MASTER_CODE] || [],
  );

  const [form, setForm] = useState(DEFAULT_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open || !outletId) return;
    void dispatch(
      fetchSubMastersList({
        masterCode: AREA_TYPE_MASTER_CODE,
        params: { pageSize: 100, outlet_id: outletId },
        cache: true,
      }),
    );
  }, [open, outletId, dispatch]);

  const areaTypeOptions = useMemo(() => {
    if (!areaTypeRows.length) return FALLBACK_AREA_TYPE_OPTIONS;
    return [
      { value: '', label: 'Select Area Type' },
      ...areaTypeRows.map((row) => ({
        value: row.code || row.name,
        label: row.name,
      })),
    ];
  }, [areaTypeRows]);

  const defaultAreaType = useMemo(() => {
    const row = areaTypeRows.find((r) => r.isDefault || (r as { is_default?: boolean }).is_default);
    return row ? row.code || row.name : '';
  }, [areaTypeRows]);

  useEffect(() => {
    if (!open) {
      initKeyRef.current = null;
      setForm(DEFAULT_FORM);
      setErrors({});
      return;
    }

    const initKey = editId ?? '__create__';
    if (initKeyRef.current === initKey) return;
    initKeyRef.current = initKey;
    setErrors({});

    if (!editId) {
      setForm({
        ...DEFAULT_FORM,
        areaType: defaultAreaType || '',
      });
      return;
    }

    void tableAreaService.getDetails(editId, outletId).then((res) => {
      const record = res.data as TableAreaRecord | undefined;
      if (record) setForm(recordToForm(record));
    });
  }, [open, editId, outletId, defaultAreaType]);

  useEffect(() => {
    if (!open || isEdit || !defaultAreaType) return;
    setForm((prev) => (prev.areaType ? prev : { ...prev, areaType: defaultAreaType }));
  }, [open, isEdit, defaultAreaType]);

  const schema = Joi.object({
    name: Joi.string().trim().required().messages({ 'string.empty': 'Area name is required' }),
    discountPercent: Joi.string().allow(''),
    areaType: Joi.string().trim().required().messages({
      'string.empty': 'Area type is required',
    }),
    sequence: Joi.string().allow(''),
    status: Joi.boolean(),
  });

  const handleSubmit = async () => {
    const { error, value } = schema.validate(form, { abortEarly: false });
    if (error) {
      const next: Record<string, string> = {};
      error.details.forEach((d) => {
        next[d.path.join('.')] = d.message;
      });
      setErrors(next);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: value.name.trim(),
        discount_percent: value.discountPercent ? Number(value.discountPercent) : 0,
        area_type: value.areaType as AreaType,
        sequence: value.sequence ? Number(value.sequence) : 0,
        is_active: value.status,
      };

      if (isEdit && editId) {
        await tableAreaService.update(editId, payload, outletId);
        toast.success('Area updated');
      } else {
        await tableAreaService.create({ ...payload, outlet_id: outletId });
        toast.success('Area created');
      }

      await queryClient.invalidateQueries({ queryKey: ['billing-table-areas'] });
      await queryClient.invalidateQueries({ queryKey: ['billing-area-dropdown'] });
      onSaved();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to save area'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDrawer
      open={open}
      title={isEdit ? 'Edit Area' : 'Add Area'}
      onClose={onClose}
      onSubmit={() => void handleSubmit()}
      saving={saving}
      submitLabel={isEdit ? 'Update' : 'Create'}
      width="max-w-[500px]"
      footer={
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="w-full sm:w-auto font-semibold px-6 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void handleSubmit()}
            isLoading={saving}
            disabled={saving}
            className="w-full sm:w-auto font-semibold px-6 cursor-pointer"
          >
            {isEdit ? 'Update' : 'Create'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 font-sans text-gray-800 pb-4">
        <h3 className="text-xs font-semibold text-gray-600 border-b border-gray-100 pb-2">
          Area Details
        </h3>

        <div className="space-y-1">
          <CustomInput
            label="Area Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={errors.name ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''}
            height="32px"
          />
          {errors.name && <p className="text-[11px] text-red-500">{errors.name}</p>}
        </div>

        <div className="space-y-1">
          <CustomInput
            label="Discount (%)"
            type="number"
            value={form.discountPercent}
            onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
            placeholder="0"
            height="32px"
          />
        </div>

        <div className="space-y-1">
          <CustomSelect
            label="Area Type *"
            value={form.areaType}
            onChange={(e) => setForm({ ...form, areaType: String(e.target.value) })}
            options={areaTypeOptions}
            height="32px"
            className={errors.areaType ? 'border-red-500' : ''}
          />
          {errors.areaType && <p className="text-[11px] text-red-500">{errors.areaType}</p>}
        </div>

        <div className="space-y-1">
          <CustomInput
            label="Sequence"
            type="number"
            value={form.sequence}
            onChange={(e) => setForm({ ...form, sequence: e.target.value })}
            height="32px"
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer w-fit">
          <input
            type="checkbox"
            checked={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.checked })}
            className="rounded border-gray-300 text-[#7B1125] accent-[#7B1125] focus:ring-[#7B1125] h-4 w-4 cursor-pointer"
          />
          <span className="text-[13px] font-semibold text-gray-800">Active</span>
        </label>
      </div>
    </FormDrawer>
  );
}

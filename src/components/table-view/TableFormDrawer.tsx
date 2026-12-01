import { useState, useEffect, useRef } from 'react';
import Joi from 'joi';
import { toast } from 'react-hot-toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FormDrawer } from '../form-drawer/FormDrawer';
import { CustomInput } from '../CustomInput';
import { CustomSelect } from '../CustomSelect';
import { Button } from '../button/Button';
import {
  tableService,
  tableAreaService,
  type OutletTableRecord,
  type TableAreaDropdown,
} from '../../services/table';
import { getToastErrorMessage } from '../../utils/toastError';

type Props = {
  open: boolean;
  editId?: string | null;
  outletId: string;
  defaultAreaId?: string;
  onClose: () => void;
  onSaved: () => void;
};

const DEFAULT_FORM = {
  tableNo: '',
  areaId: '',
  capacity: '',
  extraInfo: '',
  sequence: '0',
  status: true,
};

function recordToForm(record: OutletTableRecord) {
  return {
    tableNo: record.table_no,
    areaId: record.area_id || '',
    capacity: record.capacity != null ? String(record.capacity) : '',
    extraInfo: record.extra_info || '',
    sequence: String(record.sequence ?? 0),
    status: record.is_active ?? true,
  };
}

function getErrorMessage(err: unknown, fallback: string) {
  return getToastErrorMessage(err, fallback);
}

export function TableFormDrawer({
  open,
  editId,
  outletId,
  defaultAreaId,
  onClose,
  onSaved,
}: Props) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(editId);

  const [form, setForm] = useState(DEFAULT_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  const { data: areaDropdown = [] } = useQuery({
    queryKey: ['billing-area-dropdown', outletId],
    enabled: open && !!outletId,
    queryFn: async () => {
      const res = await tableAreaService.getDropdown(outletId);
      return (res.data ?? []) as TableAreaDropdown[];
    },
  });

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
      setForm({ ...DEFAULT_FORM, areaId: defaultAreaId || '' });
      return;
    }

    if (outletId) {
      void tableService.getDetails(editId, outletId).then((res) => {
        const record = res.data as OutletTableRecord | undefined;
        if (record) setForm(recordToForm(record));
      });
    }
  }, [open, editId, outletId, defaultAreaId]);

  const otherAreaId =
    areaDropdown.find((area) => area.name.trim().toLowerCase() === 'other')?.id || '';

  useEffect(() => {
    if (!open || editId || defaultAreaId) return;
    if (!otherAreaId) return;
    setForm((current) => (current.areaId ? current : { ...current, areaId: otherAreaId }));
  }, [open, editId, defaultAreaId, otherAreaId]);

  const areaOptions = areaDropdown.map((a) => ({ value: a.id, label: a.name }));

  const schema = Joi.object({
    tableNo: Joi.string().trim().required().messages({ 'string.empty': 'Table number is required' }),
    areaId: Joi.string().allow(''),
    capacity: Joi.string().allow(''),
    extraInfo: Joi.string().allow(''),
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
        table_no: value.tableNo.trim(),
        area_id: value.areaId || null,
        capacity: value.capacity ? Number(value.capacity) : null,
        extra_info: value.extraInfo || null,
        sequence: value.sequence ? Number(value.sequence) : 0,
        is_active: value.status,
      };

      if (isEdit && editId) {
        await tableService.update(editId, payload, outletId);
        toast.success('Table updated');
      } else {
        await tableService.create({ ...payload, outlet_id: outletId });
        toast.success('Table created');
      }

      await queryClient.invalidateQueries({ queryKey: ['billing-tables'] });
      await queryClient.invalidateQueries({ queryKey: ['billing-table-areas'] });
      onSaved();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Failed to save table'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDrawer
      open={open}
      title={isEdit ? 'Edit Table' : 'Add Table'}
      onClose={onClose}
      onSubmit={() => void handleSubmit()}
      saving={saving}
      submitLabel={isEdit ? 'Update' : 'Create'}
      width="max-w-[560px]"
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
      <div className="flex flex-col gap-6 font-sans text-gray-800 pb-8">
        <div className="space-y-4">
          <h3 className="text-[13px] font-bold text-gray-700 border-b border-gray-100 pb-2">
            Table Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <CustomInput
                label="Table No *"
                value={form.tableNo}
                onChange={(e) => setForm({ ...form, tableNo: e.target.value })}
                className={errors.tableNo ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''}
              />
              {errors.tableNo && <p className="text-red-500 text-[11px]">{errors.tableNo}</p>}
            </div>

            <div className="space-y-1">
              <CustomInput
                label="No. Of Persons"
                type="number"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                placeholder="Capacity"
              />
            </div>
          </div>

          <div className="space-y-1">
            <CustomSelect
              label="Area *"
              value={form.areaId}
              onChange={(e) => setForm({ ...form, areaId: e.target.value })}
              options={areaOptions}
              height="38px"
              className={errors.areaId ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''}
            />
            {errors.areaId && <p className="text-red-500 text-[11px]">{errors.areaId}</p>}
          </div>

          <div className="space-y-1">
            <CustomInput
              label="Extra Information"
              value={form.extraInfo}
              onChange={(e) => setForm({ ...form, extraInfo: e.target.value })}
              placeholder="e.g. AC, Terrace"
            />
          </div>

          <div className="space-y-1">
            <CustomInput
              label="Sequence"
              type="number"
              value={form.sequence}
              onChange={(e) => setForm({ ...form, sequence: e.target.value })}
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
      </div>
    </FormDrawer>
  );
}

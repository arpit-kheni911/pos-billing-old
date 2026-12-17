import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Button } from '../components/button/Button';
import { CustomSelect } from '../components/CustomSelect';
import { useCategories, useDineInMenu, useItems, useMenus } from '../hooks/useBillingData';
import { usePrintBridgeQueues, useSystemPrinterDiscovery } from '../hooks/usePrintBridge';
import {
  applySystemDeviceToForm,
  deviceDropdownLabel,
  formDeviceSelectValue,
  linkKindLabel,
} from '../utils/printerDevice';
import {
  useBillingStations,
  usePrinters,
  useSavePrinter,
} from '../hooks/usePrinters';
import type {
  PrinterHardwareKind,
  PrinterPrintSettings,
  PrinterRecord,
  PrinterType,
  SavePrinterPayload,
} from '../services/printer';
import {
  isBillOnlyPrinterType,
  isKotMappingPrinterType,
} from '../utils/printerRouting';
import { playToggleSound } from '../utils/uiSounds';
import { OPERATIONS_BASE, sectionPath } from '../utils/sectionPath';

const BASE_SETTINGS: PrinterPrintSettings = {
  header_text: '',
  footer_text: '',
  restaurant_name: '',
  address: '',
  phone: '',
  gst_no: '',
  fssai_lic_no: '',
  customer_message: '',
  font_family: 'Arial',
  main_width: 250,
  paper_size: '80mm',
  restaurant_font_size: 14,
  header_footer_font_size: 13,
  item_font_size: 13,
  total_font_size: 14,
  addon_font_size: 11,
  quantity_decimals: 0,
  date_format: 'DD/MM/YY',
  time_format: '24h',
  margin_top: 0,
  margin_right: 0,
  margin_bottom: 0,
  margin_left: 0,
  show_restaurant_name: true,
  restaurant_name_bold: true,
  show_header_bold: true,
  show_footer_bold: true,
  show_serial_number: false,
  show_captain_name: true,
  show_customer_information: false,
  show_customer_notes: true,
  show_masked_phone: false,
  show_addon_group: true,
  show_addon_price: true,
  show_addons_separate: true,
  show_special_notes: true,
  show_no_of_persons: true,
  show_discount: true,
  show_tax: true,
  show_subtotal: true,
  show_delivery_charge: true,
  show_service_charge: true,
  show_round_off: true,
  show_hsn: true,
  hide_zero_price_items: false,
  show_payment_status: true,
  item_name_mode: 'name',
  order_type_mode: 'order_type',
};

const emptyForm = (): SavePrinterPayload => ({
  name: '',
  printer_type: 'both',
  connection_type: 'network',
  connection_config: { paper_width: 80, device_name: '', device_id: '' },
  hardware_kind: 'general',
  direct_print: true,
  print_settings: { ...BASE_SETTINGS },
  is_active: true,
  is_default_kot: false,
  is_default_bill: false,
  is_default_kot_pickup: false,
  is_default_pickup_bill: false,
  ask_before_print: false,
  sort_order: 0,
  category_ids: [],
  item_ids: [],
  station_device_ids: [],
});

function toForm(printer: PrinterRecord): SavePrinterPayload {
  return {
    name: printer.name,
    printer_type: printer.printer_type,
    connection_type: printer.connection_type,
    connection_config: printer.connection_config || { paper_width: 80 },
    hardware_kind: printer.hardware_kind || 'general',
    direct_print: printer.direct_print || false,
    print_settings: { ...BASE_SETTINGS, ...(printer.print_settings || {}) },
    is_active: printer.is_active,
    is_default_kot: printer.is_default_kot,
    is_default_bill: printer.is_default_bill,
    is_default_kot_pickup: Boolean(printer.is_default_kot_pickup),
    is_default_pickup_bill: Boolean(printer.is_default_pickup_bill),
    ask_before_print: false,
    sort_order: printer.sort_order,
    category_ids: printer.categories?.map((c) => c.id) ?? [],
    item_ids: printer.items?.map((item) => item.id) ?? [],
    station_device_ids: printer.stations?.map((station) => station.id) ?? [],
  };
}

function TriStateCheckbox({
  checked,
  indeterminate,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className="w-4 h-4 accent-[#7B1125]"
    />
  );
}

const BILL_TOGGLES: Array<[string, string]> = [
  ['show_restaurant_name', 'Show restaurant name'],
  ['restaurant_name_bold', 'Restaurant name bold'],
  ['show_serial_number', 'Show serial number in item listing'],
  ['show_captain_name', 'Show biller / captain name'],
  ['show_no_of_persons', 'Show number of persons'],
  ['show_customer_information', 'Show customer information'],
  ['show_masked_phone', 'Mask customer phone'],
  ['show_customer_notes', 'Show customer notes'],
  ['show_addon_price', 'Show addon prices'],
  ['show_addons_separate', 'Show addons on separate rows'],
  ['show_addon_group', 'Show addon group name'],
  ['show_special_notes', 'Show special notes'],
  ['show_subtotal', 'Show subtotal'],
  ['show_discount', 'Show discounts'],
  ['show_tax', 'Show taxes'],
  ['show_delivery_charge', 'Show delivery charge'],
  ['show_service_charge', 'Show service charge'],
  ['show_round_off', 'Show round off'],
  ['show_hsn', 'Show HSN code'],
  ['hide_zero_price_items', 'Do not print zero-price items'],
  ['show_payment_status', 'Show payment status'],
];

const KOT_TOGGLES: Array<[string, string]> = [
  ['show_restaurant_name', 'Show restaurant name'],
  ['show_header_bold', 'Header text bold'],
  ['show_footer_bold', 'Footer text bold'],
  ['show_serial_number', 'Show serial number'],
  ['show_customer_information', 'Show customer information'],
  ['show_masked_phone', 'Mask customer phone'],
  ['show_captain_name', 'Show biller / captain name'],
  ['quantity_before_name', 'Show quantity before item name'],
  ['show_item_quantity_total', 'Show item quantity total'],
  ['show_addon_group', 'Show addon group name'],
  ['show_customer_notes', 'Show customer notes'],
  ['special_notes_bold', 'Print special notes in bold'],
  ['optional_addons_bold', 'Print optional addons in bold'],
  ['show_ready_timing', 'Print suggested food-ready timing'],
  ['show_payment_status', 'Show online payment status'],
  ['print_cancellation_reason', 'Print cancellation reason'],
];

/** Match CustomSelect: fontSize 11.5px, fontWeight 500, height 36px */
const FIELD_INPUT =
  'mt-1 w-full h-9 px-3 border border-gray-300 rounded-md text-gray-800 placeholder:text-gray-400 bg-white shadow-xs outline-none transition-all hover:border-gray-400 focus:outline-none focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125]';
const FIELD_FONT_STYLE = { fontSize: '11.5px', fontWeight: 500 as const };
const labelClass = 'text-[11px] font-semibold text-gray-700';

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col min-w-0 w-full">
      <label className={labelClass}>
        {label}
        {required ? <span className="text-[#7B1125] ml-0.5">*</span> : null}
      </label>
      {children}
      {hint ? (
        <p className="mt-1 text-[10px] text-gray-400 leading-snug">{hint}</p>
      ) : null}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: 'text' | 'number';
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={FIELD_INPUT}
      style={FIELD_FONT_STYLE}
    />
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="w-full flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-3.5 py-3 cursor-pointer hover:border-gray-300">
      <span className="min-w-0">
        <span className="block text-[12px] font-semibold text-gray-800">{label}</span>
        {description ? (
          <span className="block text-[10px] text-gray-500 mt-0.5">{description}</span>
        ) : null}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          playToggleSound();
          onChange(e.target.checked);
        }}
        className="w-4 h-4 accent-[#7B1125] shrink-0"
      />
    </label>
  );
}

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white shadow-sm p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="text-[14px] font-extrabold text-gray-900">{title}</h2>
        {subtitle ? (
          <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">{subtitle}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function PrinterFormPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { printerId } = useParams<{ printerId?: string }>();
  const isEdit = Boolean(printerId);
  const printersPath = sectionPath(pathname, 'printers');

  const { data: printers = [], isLoading: printersLoading } = usePrinters();
  const { data: dineIn } = useDineInMenu();
  const { data: menus = [] } = useMenus();
  const { data: stations = [] } = useBillingStations();
  const savePrinter = useSavePrinter();

  const [form, setForm] = useState<SavePrinterPayload>(emptyForm);
  const itemMenuKind =
    form.printer_type === 'kot-pickup' ? 'parcel' : 'dine_in';
  const itemMenuId = useMemo(() => {
    const activeMenus = menus.filter((menu) => menu.is_active !== false);
    if (form.printer_type === 'kot-pickup') {
      return activeMenus.find((menu) => menu.menu_kind === 'parcel')?.id;
    }
    if (form.printer_type === 'kot' || form.printer_type === 'both') {
      return (
        activeMenus.find((menu) => menu.menu_kind === 'dine_in')?.id ||
        dineIn?.menu?.id
      );
    }
    return undefined;
  }, [form.printer_type, menus, dineIn]);
  const { data: categories = [] } = useCategories(itemMenuId, true, false);
  const { data: items = [] } = useItems({
    menuId: itemMenuId,
    activeOnly: false,
    onlyAvailable: false,
    limit: 2000,
  });
  const [hydrated, setHydrated] = useState(!isEdit);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );
  const [preset, setPreset] = useState<'thermal58' | 'thermal80' | 'dotMatrix'>(
    'thermal80',
  );
  const itemMenuPoolRef = useRef<string | null>(null);
  const discovery = useSystemPrinterDiscovery(true);
  const queues = usePrintBridgeQueues(discovery.bridgeOnline);

  useEffect(() => {
    if (!isEdit) {
      setForm(emptyForm());
      setExpandedCategories(new Set());
      setHydrated(true);
      return;
    }
    if (printersLoading) return;
    const printer = printers.find((p) => p.id === printerId);
    if (!printer) {
      toast.error('Printer not found');
      navigate(printersPath, { replace: true });
      return;
    }
    setForm(toForm(printer));
    setExpandedCategories(
      new Set(printer.categories?.map((category) => category.id) || []),
    );
    setHydrated(true);
  }, [isEdit, printerId, printers, printersLoading, navigate]);

  useEffect(() => {
    if (
      isBillOnlyPrinterType(form.printer_type) &&
      (form.category_ids.length || form.item_ids.length)
    ) {
      setForm((prev) => ({
        ...prev,
        category_ids: [],
        item_ids: [],
        is_default_kot: false,
        is_default_kot_pickup: false,
      }));
    }
    if (form.printer_type === 'kot') {
      setForm((prev) => ({
        ...prev,
        is_default_bill: false,
        is_default_pickup_bill: false,
        is_default_kot_pickup: false,
      }));
    }
    if (form.printer_type === 'kot-pickup') {
      setForm((prev) => ({
        ...prev,
        is_default_kot: false,
        is_default_bill: false,
        is_default_pickup_bill: false,
      }));
    }
    if (form.printer_type === 'pickup-bill') {
      setForm((prev) => ({
        ...prev,
        is_default_kot: false,
        is_default_kot_pickup: false,
        is_default_bill: false,
      }));
    }
    if (form.printer_type === 'bill') {
      setForm((prev) => ({
        ...prev,
        is_default_kot: false,
        is_default_kot_pickup: false,
        is_default_pickup_bill: false,
      }));
    }
  }, [form.printer_type, form.category_ids.length, form.item_ids.length]);

  useEffect(() => {
    if (!hydrated) return;
    if (itemMenuPoolRef.current === null) {
      itemMenuPoolRef.current = itemMenuKind;
      return;
    }
    if (itemMenuPoolRef.current === itemMenuKind) return;
    itemMenuPoolRef.current = itemMenuKind;
    setForm((prev) => ({
      ...prev,
      item_ids: [],
      category_ids: [],
    }));
    setExpandedCategories(new Set());
  }, [itemMenuKind, hydrated]);

  const availableItems = items;
  const visibleCategories = useMemo(
    () =>
      categories.filter((category) =>
        availableItems.some((item) => item.category_id === category.id),
      ),
    [categories, availableItems],
  );
  const showMapping = isKotMappingPrinterType(form.printer_type);

  const valid = useMemo(() => {
    if (!form.name.trim()) return false;
    const cfg = form.connection_config;
    return Boolean(cfg.device_id || cfg.queue || cfg.host?.trim());
  }, [form]);

  const deviceOptions = useMemo(() => {
    const options: Array<{ label: string; value: string }> = [
      {
        label: discovery.isFetching
          ? 'Scanning connected printers…'
          : 'Select printer (name, type, IP or USB)',
        value: '',
      },
    ];
    const currentValue = formDeviceSelectValue(form);
    const devices = discovery.data?.devices ?? [];
    if (
      currentValue &&
      !devices.some((device) => device.id === form.connection_config.device_id)
    ) {
      options.push({
        value: currentValue,
        label: deviceDropdownLabel({
          name: form.connection_config.device_name || form.name || 'Saved',
          kind: form.connection_config.kind,
          connection_type: form.connection_type,
          host: form.connection_config.host,
          port: form.connection_config.port ?? undefined,
          queue: form.connection_config.queue,
        }),
      });
    }
    for (const device of devices) {
      options.push({ value: device.id, label: deviceDropdownLabel(device) });
    }
    return options;
  }, [discovery.data?.devices, discovery.isFetching, form]);

  const handleSave = async () => {
    if (!valid) return;
    try {
      await savePrinter.mutateAsync({ id: printerId, data: form });
      toast.success(isEdit ? 'Printer updated' : 'Printer added');
      navigate(printersPath);
    } catch {
      toast.error('Could not save printer');
    }
  };

  const toggleCategory = (categoryId: string) => {
    const categoryItemIds = availableItems
      .filter((item) => item.category_id === categoryId)
      .map((item) => item.id);
    setForm((prev) => {
      const selected = new Set(prev.item_ids);
      const allSelected =
        categoryItemIds.length > 0 &&
        categoryItemIds.every((itemId) => selected.has(itemId));
      categoryItemIds.forEach((itemId) =>
        allSelected ? selected.delete(itemId) : selected.add(itemId),
      );
      const selectedIds = [...selected];
      const fullySelectedCategories = categories
        .filter((category) => {
          const ids = availableItems
            .filter((item) => item.category_id === category.id)
            .map((item) => item.id);
          return ids.length > 0 && ids.every((id) => selected.has(id));
        })
        .map((category) => category.id);
      return {
        ...prev,
        item_ids: selectedIds,
        category_ids: fullySelectedCategories,
      };
    });
  };

  const toggleItem = (itemId: string) => {
    setForm((prev) => {
      const selected = new Set(prev.item_ids);
      selected.has(itemId) ? selected.delete(itemId) : selected.add(itemId);
      const fullySelectedCategories = categories
        .filter((category) => {
          const ids = availableItems
            .filter((item) => item.category_id === category.id)
            .map((item) => item.id);
          return ids.length > 0 && ids.every((id) => selected.has(id));
        })
        .map((category) => category.id);
      return {
        ...prev,
        item_ids: [...selected],
        category_ids: fullySelectedCategories,
      };
    });
  };

  const setPrintSetting = (
    key: string,
    value: string | number | boolean,
  ) => {
    setForm((prev) => ({
      ...prev,
      print_settings: { ...prev.print_settings, [key]: value },
    }));
  };

  const applyPreset = (next: 'thermal58' | 'thermal80' | 'dotMatrix') => {
    const width = next === 'thermal58' ? 58 : 80;
    setPreset(next);
    setForm((prev) => ({
      ...prev,
      hardware_kind: next === 'dotMatrix' ? 'dot_matrix_roll' : 'general',
      connection_config: {
        ...prev.connection_config,
        paper_width: width,
        port: prev.connection_config.port || 9100,
      },
      print_settings: {
        ...prev.print_settings,
        paper_size: `${width}mm`,
        main_width: width === 58 ? 180 : 250,
        item_font_size: next === 'dotMatrix' ? 12 : 13,
      },
    }));
  };

  const goBack = () => navigate(OPERATIONS_BASE);

  if (!hydrated || (isEdit && printersLoading)) {
    return (
      <div className="flex flex-col h-[calc(100vh-124px)] items-center justify-center bg-[#F7F7F8]">
        <p className="text-[12px] text-gray-400">Loading printer…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-124px)] overflow-hidden bg-[#F3F4F6]">
      <div className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-gray-200 bg-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={goBack}
            className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 cursor-pointer"
            aria-label="Back to Operations"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-8 h-8 rounded-lg bg-[#7B1125]/10 flex items-center justify-center shrink-0">
            <Printer className="w-4 h-4 text-[#7B1125]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[16px] font-extrabold text-gray-900 truncate">
              {isEdit ? 'Edit Printer' : 'Add Printer'}
            </h1>
            <p className="text-[11px] text-gray-500 truncate">
              Hardware, routing, stations, and receipt layout on one page.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={goBack}
            className="!text-[11px] !h-9 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleSave()}
            isLoading={savePrinter.isPending}
            disabled={!valid}
            className="!text-[11px] !h-9 cursor-pointer"
          >
            {isEdit ? 'Save Changes' : 'Add Printer'}
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-4 pb-6">
          <SectionCard
            title="Printer details"
            subtitle="Name this printer and choose what it prints."
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Printer name" required>
                <TextInput
                  value={form.name}
                  placeholder="e.g. Kitchen Epson"
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, name: value }))
                  }
                />
              </Field>

              <Field label="Print type" required>
                <div className="mt-1">
                  <CustomSelect
                    value={form.printer_type}
                    height="36px"
                    width="w-full"
                    options={[
                      { label: 'KOT', value: 'kot' },
                      { label: 'Bill', value: 'bill' },
                      { label: 'Bill + KOT', value: 'both' },
                      { label: 'KOT Pickup', value: 'kot-pickup' },
                      { label: 'Pickup Bill', value: 'pickup-bill' },
                    ]}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        printer_type: String(e.target.value) as PrinterType,
                      }))
                    }
                  />
                </div>
              </Field>

              <Field label="Printer hardware">
                <div className="mt-1">
                  <CustomSelect
                    value={form.hardware_kind}
                    height="36px"
                    width="w-full"
                    options={[
                      { label: 'General thermal', value: 'general' },
                      {
                        label: 'Dot matrix with roll paper',
                        value: 'dot_matrix_roll',
                      },
                    ]}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hardware_kind: String(
                          e.target.value,
                        ) as PrinterHardwareKind,
                      }))
                    }
                  />
                </div>
              </Field>

              <Field label="Receipt preset" hint="Applies paper width and font defaults">
                <div className="mt-1 flex gap-2 items-center">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      value={preset}
                      height="36px"
                      width="w-full"
                      options={[
                        { label: 'Thermal 58 mm', value: 'thermal58' },
                        { label: 'Thermal 80 mm', value: 'thermal80' },
                        { label: 'Dot matrix roll', value: 'dotMatrix' },
                      ]}
                      onChange={(e) =>
                        setPreset(
                          String(e.target.value) as
                            | 'thermal58'
                            | 'thermal80'
                            | 'dotMatrix',
                        )
                      }
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="shrink-0 h-9 px-4 rounded-lg bg-[#7B1125] text-white text-[10px] font-bold hover:bg-[#65101f] cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </Field>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
              <ToggleRow
                label="Active"
                description="Inactive printers are skipped while printing"
                checked={form.is_active}
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, is_active: next }))
                }
              />
              <ToggleRow
                label="Direct print"
                description="Send via print bridge without browser dialog"
                checked={form.direct_print}
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, direct_print: next }))
                }
              />
              {(form.printer_type === 'kot' || form.printer_type === 'both') && (
                <ToggleRow
                  label="Default KOT fallback"
                  checked={form.is_default_kot}
                  onChange={(next) =>
                    setForm((prev) => ({ ...prev, is_default_kot: next }))
                  }
                />
              )}
              {(form.printer_type === 'bill' || form.printer_type === 'both') && (
                <ToggleRow
                  label="Outlet default bill printer"
                  checked={form.is_default_bill}
                  onChange={(next) =>
                    setForm((prev) => ({ ...prev, is_default_bill: next }))
                  }
                />
              )}
              {form.printer_type === 'kot-pickup' && (
                <ToggleRow
                  label="Default pickup KOT fallback"
                  checked={form.is_default_kot_pickup}
                  onChange={(next) =>
                    setForm((prev) => ({
                      ...prev,
                      is_default_kot_pickup: next,
                    }))
                  }
                />
              )}
              {form.printer_type === 'pickup-bill' && (
                <ToggleRow
                  label="Default pickup bill printer"
                  checked={form.is_default_pickup_bill}
                  onChange={(next) =>
                    setForm((prev) => ({
                      ...prev,
                      is_default_pickup_bill: next,
                    }))
                  }
                />
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Connected printer"
            subtitle="Pick a USB, Bluetooth, Wi‑Fi, or LAN printer on this PC."
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-[9px] font-bold px-2.5 py-1 rounded-full ${
                  discovery.bridgeOnline
                    ? 'bg-emerald-100 text-emerald-700'
                    : discovery.bridgeOffline
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-gray-200 text-gray-600'
                }`}
              >
                {discovery.bridgeOnline
                  ? `Bridge online${discovery.bridgeStatus?.version ? ` · v${discovery.bridgeStatus.version}` : ''}`
                  : discovery.bridgeOffline
                    ? 'Bridge offline'
                    : 'Checking bridge…'}
              </span>
              <button
                type="button"
                onClick={() => void discovery.refresh()}
                disabled={discovery.isFetching || discovery.bridgeStatusLoading}
                className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white text-[11px] font-bold text-gray-700 disabled:opacity-50 cursor-pointer hover:bg-gray-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${discovery.isFetching ? 'animate-spin' : ''}`}
                />
                Refresh
              </button>
            </div>

            {discovery.bridgeOffline && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] text-amber-900">
                Run <span className="font-bold">npm run setup:autostart</span> in{' '}
                <span className="font-bold">pos-print-bridge</span> once on this billing PC.
              </div>
            )}

            {discovery.bridgeOnline && (queues.data?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-gray-100 bg-[#F8F8F9] px-3.5 py-3 space-y-1.5">
                <p className="text-[11px] font-bold text-gray-700">System print queues</p>
                {queues.data!.map((q) => (
                  <div
                    key={q.name}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="font-semibold text-gray-800 truncate">{q.name}</span>
                    <span className="shrink-0 text-gray-500">
                      {q.state}
                      {q.pending_count > 0 ? ` · ${q.pending_count} waiting` : ' · idle'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Field
              label="Select printer"
              required
              hint="Shows name, type, and IP or USB"
            >
              <div className="mt-1">
                <CustomSelect
                  value={formDeviceSelectValue(form)}
                  height="36px"
                  width="w-full"
                  isSearch
                  disabled={!discovery.bridgeOnline}
                  options={deviceOptions}
                  onChange={(e) => {
                    const id = String(e.target.value);
                    if (!id) return;
                    const device = discovery.data?.devices.find(
                      (candidate) => candidate.id === id,
                    );
                    if (!device) return;
                    setForm((prev) => applySystemDeviceToForm(device, prev));
                  }}
                />
              </div>
            </Field>

            {form.connection_config.device_id || form.connection_config.queue ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[11px] text-emerald-900 flex items-start gap-2">
                <Check className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  Print via{' '}
                  <span className="font-bold">
                    {linkKindLabel(form.connection_config.kind, form.connection_type)}
                  </span>
                  {form.connection_config.queue
                    ? ` · queue: ${form.connection_config.queue}`
                    : ''}
                  {form.connection_config.host
                    ? ` · ${form.connection_config.host}:${form.connection_config.port || 9100}`
                    : ''}
                </div>
              </div>
            ) : null}

            {!discovery.isFetching &&
              discovery.data &&
              !discovery.data.devices.length &&
              discovery.bridgeOnline && (
                <p className="text-[11px] text-amber-700">
                  No printers found. Connect a USB/Bluetooth printer or ensure the LAN
                  printer is on, then click Refresh.
                </p>
              )}
            {discovery.isError && (
              <p className="text-[11px] text-red-600">
                Could not list printers. Check that pos-print-bridge is running and try
                Refresh.
              </p>
            )}
          </SectionCard>

          <SectionCard
            title="Billing stations"
            subtitle={
              form.printer_type === 'kot-pickup'
                ? 'Pickup KOT: prefer the logged-in station if selected; failover to other selected online stations. Leave empty for local print.'
                : form.printer_type === 'pickup-bill'
                  ? 'Pickup bill: prefer the logged-in station if selected; failover to other selected online stations. Leave empty for local print.'
                  : form.printer_type === 'kot'
                    ? 'Billing KOT / captain punch: prefer the logged-in station if selected; on print error, send to other selected online stations. Leave empty for local print.'
                    : form.printer_type === 'both'
                      ? 'Bill + KOT: prefer the logged-in billing station when selected; failover to other selected online stations. Leave empty for local print.'
                      : 'Bill print: prefer the logged-in station if selected; on error, relay to other selected online stations. Leave empty for local print.'
            }
          >
            <div className="grid sm:grid-cols-2 gap-2.5">
              {stations.map((station) => {
                const selected = form.station_device_ids.includes(station.id);
                return (
                  <button
                    key={station.id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        station_device_ids: selected
                          ? prev.station_device_ids.filter((id) => id !== station.id)
                          : [...prev.station_device_ids, station.id],
                      }))
                    }
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[#7B1125]/40 bg-[#7B1125]/5'
                        : 'border-gray-200 bg-white hover:border-gray-300'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#7B1125] border-[#7B1125] text-white'
                          : 'border-gray-300 bg-white'
                      }`}
                    >
                      {selected ? <Check className="w-3 h-3" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="block text-[12px] font-bold text-gray-800 truncate">
                          {station.name || station.username}
                        </span>
                        <span
                          className={`shrink-0 text-[9px] font-bold ${
                            station.online ? 'text-emerald-600' : 'text-gray-400'
                          }`}
                        >
                          {station.online ? 'Online' : 'Offline'}
                        </span>
                      </span>
                      <span className="block text-[10px] text-gray-400 truncate mt-0.5">
                        {[station.username, station.code].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </button>
                );
              })}
              {!stations.length && (
                <p className="text-[11px] text-gray-400 sm:col-span-2">
                  No billing stations found. Create them under Device Management.
                </p>
              )}
            </div>
          </SectionCard>

          {showMapping && (
            <SectionCard
              title={
                form.printer_type === 'kot-pickup'
                  ? 'Pickup KOT categories & items'
                  : 'KOT categories & items'
              }
              subtitle={
                form.printer_type === 'kot-pickup'
                  ? 'Parcel menu items. The same item can be assigned to multiple printers.'
                  : 'Dine-in menu items. The same item can be assigned to multiple printers.'
              }
            >
              <div className="flex justify-end">
                <span className="text-[11px] font-bold text-[#7B1125] bg-[#7B1125]/10 px-2.5 py-1 rounded-full">
                  {form.item_ids.length} selected
                </span>
              </div>
              {!itemMenuId ? (
                <p className="text-[11px] text-gray-400">
                  {form.printer_type === 'kot-pickup'
                    ? 'No parcel menu found for this outlet.'
                    : 'No dine-in menu found for this outlet.'}
                </p>
              ) : (
              <div className="max-h-[360px] overflow-y-auto rounded-xl border border-gray-200 divide-y">
                {visibleCategories.map((category) => {
                  const categoryItems = availableItems.filter(
                    (item) => item.category_id === category.id,
                  );
                  const selectedCount = categoryItems.filter((item) =>
                    form.item_ids.includes(item.id),
                  ).length;
                  const allSelected =
                    categoryItems.length > 0 &&
                    selectedCount === categoryItems.length;
                  const partial = selectedCount > 0 && !allSelected;
                  const expanded = expandedCategories.has(category.id);
                  return (
                    <div key={category.id}>
                      <div className="flex items-center gap-2 px-3 py-2.5 bg-gray-50">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCategories((prev) => {
                              const next = new Set(prev);
                              next.has(category.id)
                                ? next.delete(category.id)
                                : next.add(category.id);
                              return next;
                            })
                          }
                          className="text-gray-500 cursor-pointer"
                        >
                          {expanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                        <TriStateCheckbox
                          checked={allSelected}
                          indeterminate={partial}
                          onChange={() => toggleCategory(category.id)}
                        />
                        <button
                          type="button"
                          onClick={() => toggleCategory(category.id)}
                          className="flex-1 text-left text-[12px] font-bold text-gray-700 cursor-pointer"
                        >
                          {category.name}
                        </button>
                        <span className="text-[10px] text-gray-400 font-medium">
                          {selectedCount}/{categoryItems.length}
                        </span>
                      </div>
                      {expanded && (
                        <div className="grid sm:grid-cols-2 gap-x-3 px-4 py-2">
                          {categoryItems.map((item) => (
                            <label
                              key={item.id}
                              className="flex items-center gap-2 py-1.5 text-[11px] text-gray-700 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={form.item_ids.includes(item.id)}
                                onChange={() => toggleItem(item.id)}
                                className="w-3.5 h-3.5 accent-[#7B1125]"
                              />
                              <span>{item.name}</span>
                            </label>
                          ))}
                          {!categoryItems.length && (
                            <p className="py-2 text-[11px] text-gray-400">
                              No items in this category.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {!visibleCategories.length && (
                  <p className="px-4 py-6 text-center text-[11px] text-gray-400">
                    No categories in this menu.
                  </p>
                )}
              </div>
              )}
            </SectionCard>
          )}

          <SectionCard
            title={
              form.printer_type === 'kot' || form.printer_type === 'kot-pickup'
                ? form.printer_type === 'kot-pickup'
                  ? 'Pickup KOT print settings'
                  : 'KOT print settings'
                : form.printer_type === 'bill' || form.printer_type === 'pickup-bill'
                  ? form.printer_type === 'pickup-bill'
                    ? 'Pickup bill print settings'
                    : 'Bill print settings'
                  : 'Bill and KOT print settings'
            }
            subtitle="Header, footer, fonts, and receipt display options."
          >
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                ['header_text', 'Header text'],
                ['footer_text', 'Footer text'],
                ['phone', 'Phone line (bill header)'],
                ['customer_message', 'New customer message'],
              ].map(([key, label]) => (
                <Field key={key} label={label}>
                  <TextInput
                    value={String(form.print_settings[key] || '')}
                    onChange={(value) => setPrintSetting(key, value)}
                  />
                </Field>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                ['main_width', 'Main width'],
                ['header_footer_font_size', 'Header/footer font'],
                ['item_font_size', 'Item font'],
                ['total_font_size', 'Total font'],
                ['addon_font_size', 'Addon/note font'],
                ['margin_top', 'Top margin'],
                ['margin_right', 'Right margin'],
                ['margin_bottom', 'Bottom margin'],
                ['margin_left', 'Left margin'],
              ].map(([key, label]) => (
                <Field key={key} label={label}>
                  <TextInput
                    type="number"
                    value={Number(form.print_settings[key] || 0)}
                    onChange={(value) => setPrintSetting(key, Number(value))}
                  />
                </Field>
              ))}
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <Field label="Font family">
                <div className="mt-1">
                  <CustomSelect
                    value={String(form.print_settings.font_family || 'Verdana')}
                    height="36px"
                    width="w-full"
                    options={[
                      { label: 'Verdana', value: 'Verdana' },
                      { label: 'Arial', value: 'Arial' },
                      { label: 'Courier New', value: 'Courier New' },
                      { label: 'monospace', value: 'monospace' },
                    ]}
                    onChange={(e) =>
                      setPrintSetting('font_family', String(e.target.value))
                    }
                  />
                </div>
              </Field>
              <Field label="Paper size">
                <div className="mt-1">
                  <CustomSelect
                    value={String(form.print_settings.paper_size || '80mm')}
                    height="36px"
                    width="w-full"
                    options={[
                      { label: '58 mm', value: '58mm' },
                      { label: '80 mm', value: '80mm' },
                      { label: 'A4', value: 'A4' },
                    ]}
                    onChange={(e) =>
                      setPrintSetting('paper_size', String(e.target.value))
                    }
                  />
                </div>
              </Field>
              <Field label="Quantity decimals">
                <div className="mt-1">
                  <CustomSelect
                    value={Number(form.print_settings.quantity_decimals || 0)}
                    height="36px"
                    width="w-full"
                    options={[0, 1, 2, 3].map((value) => ({
                      label: String(value),
                      value,
                    }))}
                    onChange={(e) =>
                      setPrintSetting('quantity_decimals', Number(e.target.value))
                    }
                  />
                </div>
              </Field>
            </div>

            <div className="pt-1">
              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-2.5">
                Display toggles
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {(form.printer_type === 'kot' || form.printer_type === 'kot-pickup'
                  ? KOT_TOGGLES
                  : form.printer_type === 'bill' || form.printer_type === 'pickup-bill'
                    ? BILL_TOGGLES
                    : [...BILL_TOGGLES, ...KOT_TOGGLES].filter(
                        ([key], index, rows) =>
                          rows.findIndex(([candidate]) => candidate === key) === index,
                      )
                ).map(([key, label]) => (
                  <ToggleRow
                    key={key}
                    label={label}
                    checked={Boolean(form.print_settings[key])}
                    onChange={(next) => setPrintSetting(key, next)}
                  />
                ))}
              </div>
            </div>
          </SectionCard>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={goBack}
              className="!text-[11px] !h-9 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSave()}
              isLoading={savePrinter.isPending}
              disabled={!valid}
              className="!text-[11px] !h-9 cursor-pointer"
            >
              {isEdit ? 'Save Changes' : 'Add Printer'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

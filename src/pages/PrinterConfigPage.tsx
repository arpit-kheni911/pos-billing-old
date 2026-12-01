import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  Edit3,
  Network,
  Plus,
  Printer,
  Receipt,
  Star,
  Trash2,
  Usb,
  UtensilsCrossed,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Button } from '../components/button/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { linkKindLabel } from '../utils/printerDevice';
import { useDeletePrinter, usePrinters } from '../hooks/usePrinters';
import type { PrinterRecord, PrinterType } from '../services/printer';
import { isKotMappingPrinterType } from '../utils/printerRouting';
import { OPERATIONS_BASE, sectionPath } from '../utils/sectionPath';

/** Display order for type summary + sections. */
const PRINTER_TYPE_SECTIONS: Array<{
  type: PrinterType;
  label: string;
  hint: string;
}> = [
  { type: 'kot', label: 'KOT', hint: 'Kitchen order tickets' },
  { type: 'bill', label: 'Bill', hint: 'Dine-in / counter bills' },
  { type: 'pickup-bill', label: 'Pickup Bill', hint: 'Takeaway bill receipts' },
  { type: 'kot-pickup', label: 'KOT Pickup', hint: 'Pickup kitchen tickets' },
  { type: 'both', label: 'Bill + KOT', hint: 'Shared bill and KOT printer' },
];

function typeSectionIcon(type: PrinterType) {
  if (type === 'bill' || type === 'pickup-bill') return Receipt;
  if (type === 'kot' || type === 'kot-pickup') return UtensilsCrossed;
  return Printer;
}

function connectionIcon(kind?: string | null, connectionType?: string | null) {
  const key = (kind || connectionType || '').toLowerCase();
  if (key.includes('usb')) return Usb;
  if (key.includes('bluetooth')) return Bluetooth;
  if (key.includes('network') || key.includes('wifi') || key.includes('lan')) return Network;
  return Printer;
}

export function PrinterConfigPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data: printers = [], isLoading } = usePrinters();
  const deletePrinter = useDeletePrinter();
  const [deleteTarget, setDeleteTarget] = useState<PrinterRecord | null>(null);

  const printersByType = useMemo(() => {
    const grouped = new Map<PrinterType, PrinterRecord[]>();
    for (const section of PRINTER_TYPE_SECTIONS) {
      grouped.set(section.type, []);
    }
    for (const printer of printers) {
      const list = grouped.get(printer.printer_type);
      if (list) list.push(printer);
      else grouped.set(printer.printer_type, [printer]);
    }
    for (const list of grouped.values()) {
      list.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    }
    return grouped;
  }, [printers]);

  const typeCounts = useMemo(
    () =>
      PRINTER_TYPE_SECTIONS.map((section) => ({
        ...section,
        count: printersByType.get(section.type)?.length ?? 0,
      })),
    [printersByType],
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePrinter.mutateAsync(deleteTarget.id);
      toast.success('Printer deleted');
      setDeleteTarget(null);
    } catch {
      toast.error(
        deleteTarget.is_default_kot ||
          deleteTarget.is_default_bill ||
          deleteTarget.is_default_kot_pickup ||
          deleteTarget.is_default_pickup_bill
          ? 'Change the default printer before deleting it'
          : 'Could not delete printer',
      );
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-124px)] overflow-hidden bg-white">
      <div className="shrink-0 px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate(OPERATIONS_BASE)}
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
            aria-label="Back to operations"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Printer className="w-5 h-5 text-[#7B1125] shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[15px] font-extrabold text-gray-900">Bill / KOT Printers</h1>
            <p className="text-[10px] text-gray-500">
              Configure hardware, automatic routing, stations, and receipt layouts.
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate(sectionPath(pathname, 'printers/new'))}
          leftIcon={<Plus className="w-3.5 h-3.5" />}
          className="shrink-0 !text-[10px] cursor-pointer"
        >
          Add Printer
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F7F7F8]">
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[10px] text-sky-800 space-y-1">
          <p>
            Select a printer connected to this billing PC (USB, Bluetooth, Wi‑Fi, or LAN). The
            print bridge sends KOT/Bill directly — no browser popup.
          </p>
          <p className="text-[9px] text-sky-700">
            Run once: <code className="bg-white/70 px-1 rounded">cd pos-print-bridge && npm run setup:autostart</code>
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
          <div className="rounded-xl bg-white border border-gray-100 shadow-sm px-3 py-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7B1125]/10 flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5 text-[#7B1125]" />
            </div>
            <div className="min-w-0">
              <p className="text-[18px] font-extrabold text-gray-900 leading-none">
                {isLoading ? '—' : printers.length}
              </p>
              <p className="text-[10px] text-gray-500 mt-1 font-medium">Total Printers</p>
            </div>
          </div>
          {typeCounts.map((section) => {
            const Icon = typeSectionIcon(section.type);
            return (
              <div
                key={section.type}
                className="rounded-xl bg-white border border-gray-100 shadow-sm px-3 py-3 flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-lg bg-[#7B1125]/10 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#7B1125]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[18px] font-extrabold text-gray-900 leading-none">
                    {isLoading ? '—' : section.count}
                  </p>
                  <p className="text-[10px] text-gray-500 mt-1 font-medium truncate">
                    {section.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {isLoading ? (
          <p className="text-center text-[12px] text-gray-400 py-12">Loading printers…</p>
        ) : printers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl bg-white border border-gray-100 shadow-sm">
            <Printer className="w-10 h-10 text-gray-300" />
            <p className="text-[13px] font-bold text-gray-600 mt-2">No printers configured</p>
            <p className="text-[10px] text-gray-400 mt-1">Add a bill or KOT printer to begin.</p>
          </div>
        ) : (
          <div className="space-y-4 pb-2">
            {typeCounts.map((section) => {
              const sectionPrinters = printersByType.get(section.type) ?? [];
              const SectionIcon = typeSectionIcon(section.type);
              return (
                <section
                  key={section.type}
                  className="rounded-xl bg-white border border-gray-100 shadow-sm overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-100 bg-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#7B1125]/10 flex items-center justify-center shrink-0">
                        <SectionIcon className="w-4 h-4 text-[#7B1125]" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[13px] font-extrabold text-gray-900">
                          {section.label}
                        </h2>
                        <p className="text-[10px] text-gray-500 truncate">{section.hint}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#7B1125]/10 text-[#7B1125]">
                      {section.count} {section.count === 1 ? 'printer' : 'printers'}
                    </span>
                  </div>

                  {sectionPrinters.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <p className="text-[11px] text-gray-400">
                        No {section.label} printers yet
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
                      {sectionPrinters.map((printer) => {
                        const ConnIcon = connectionIcon(
                          printer.connection_config?.kind,
                          printer.connection_type,
                        );
                        const deviceLabel =
                          printer.connection_config?.device_name ||
                          printer.connection_config?.host ||
                          printer.connection_config?.queue ||
                          'No device';
                        const linkLabel = linkKindLabel(
                          printer.connection_config?.kind,
                          printer.connection_type,
                        );
                        return (
                          <article
                            key={printer.id}
                            className={`rounded-xl border bg-white p-3.5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md ${
                              printer.is_active
                                ? 'border-gray-200'
                                : 'border-gray-200 bg-gray-50/80 opacity-75'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="text-[13px] font-extrabold text-gray-900 truncate uppercase tracking-wide">
                                  {printer.name}
                                </h3>
                                <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-gray-500">
                                  <ConnIcon className="w-3 h-3 shrink-0 text-[#7B1125]" />
                                  <span className="truncate">
                                    {linkLabel} · {deviceLabel} ·{' '}
                                    {printer.connection_config?.paper_width || 80}mm
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`shrink-0 text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                  printer.is_active
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-gray-200 text-gray-500'
                                }`}
                              >
                                {printer.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>

                            {(printer.is_default_kot ||
                              printer.is_default_bill ||
                              printer.is_default_kot_pickup ||
                              printer.is_default_pickup_bill) && (
                              <div className="flex flex-wrap gap-1">
                                {printer.is_default_kot && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                                    <Star className="w-2.5 h-2.5 fill-current" /> Default KOT
                                  </span>
                                )}
                                {printer.is_default_bill && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                                    <Star className="w-2.5 h-2.5 fill-current" /> Default Bill
                                  </span>
                                )}
                                {printer.is_default_kot_pickup && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-md bg-violet-50 text-violet-700 border border-violet-200">
                                    <Star className="w-2.5 h-2.5 fill-current" /> Default Pickup KOT
                                  </span>
                                )}
                                {printer.is_default_pickup_bill && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-md bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200">
                                    <Star className="w-2.5 h-2.5 fill-current" /> Default Pickup Bill
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="rounded-lg bg-[#F7F7F8] px-2.5 py-2 space-y-1.5 flex-1">
                              {isKotMappingPrinterType(printer.printer_type) && (
                                <div>
                                  <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wide">
                                    {printer.printer_type === 'kot-pickup'
                                      ? 'Pickup KOT categories'
                                      : 'KOT categories'}
                                  </p>
                                  <p className="text-[10px] text-gray-700 mt-0.5 line-clamp-2">
                                    {printer.categories?.length
                                      ? `${printer.items?.length || 0} items · ${printer.categories
                                          .map((c) => c.name)
                                          .join(', ')}`
                                      : 'Unmapped — default fallback only'}
                                  </p>
                                </div>
                              )}
                              <div>
                                <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wide">
                                  Billing stations
                                </p>
                                <p className="text-[10px] text-gray-700 mt-0.5 line-clamp-2">
                                  {printer.stations?.length
                                    ? printer.stations
                                        .map(
                                          (station) =>
                                            station.name ||
                                            station.username ||
                                            station.code ||
                                            'Station',
                                        )
                                        .join(', ')
                                    : 'Outlet default only'}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                  navigate(sectionPath(pathname, `printers/${printer.id}/edit`))
                                }
                                leftIcon={<Edit3 className="w-3 h-3" />}
                                className="w-full !text-[9px] cursor-pointer"
                              >
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => setDeleteTarget(printer)}
                                leftIcon={<Trash2 className="w-3 h-3" />}
                                className="w-full !text-[9px] text-red-600 border-red-200 hover:bg-red-50 cursor-pointer"
                              >
                                Delete
                              </Button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete printer"
        message={
          deleteTarget
            ? `Delete printer "${deleteTarget.name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deletePrinter.isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

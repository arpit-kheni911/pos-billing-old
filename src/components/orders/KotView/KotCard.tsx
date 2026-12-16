import { User, Loader2, Printer, FileText } from 'lucide-react';
import { Button } from '../../button/Button';

export interface KotItem {
  id: string;
  name: string;
  qty: number;
  note?: string;
}

export type KotStatus = 'new' | 'printed' | 'preparing' | 'ready' | 'served' | 'cancelled';

export interface KotData {
  id: string;
  orderId: string;
  orderType: string;
  subType: string;
  kotNo: string;
  time: string;
  status: KotStatus;
  customerName?: string;
  phone?: string;
  biller: string;
  items: KotItem[];
  specialNote?: {
    old?: string;
    new?: string;
  };
}

const STATUS_BADGE: Record<KotStatus, { label: string; className: string }> = {
  new: { label: 'New', className: 'bg-white/20 text-white' },
  printed: { label: 'New', className: 'bg-white/20 text-white' },
  preparing: { label: 'Preparing', className: 'bg-amber-400 text-amber-950' },
  ready: { label: 'Ready', className: 'bg-emerald-400 text-emerald-950' },
  served: { label: 'Served', className: 'bg-white/25 text-white' },
  cancelled: { label: 'Cancelled', className: 'bg-red-400 text-red-950' },
};

interface KotCardProps {
  data: KotData;
  onOpenKot?: () => void;
  onPrintKot?: () => void;
  busy?: boolean;
  printing?: boolean;
}

export function KotCard({ data, onOpenKot, onPrintKot, busy, printing }: KotCardProps) {
  const badge = STATUS_BADGE[data.status] ?? STATUS_BADGE.new;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden flex flex-col h-full">
      <div className="flex items-stretch bg-[#7B1125] text-white divide-x divide-white/20 border-b border-[#5f0d1c]">
        <div className="flex flex-col justify-center px-3 py-1.5 flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-bold uppercase truncate leading-tight">{data.orderType}</span>
            <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0 ${badge.className}`}>{badge.label}</span>
          </div>
          <span className="text-[10px] font-medium uppercase text-red-100 truncate leading-tight">{data.subType}</span>
        </div>
        <div className="flex flex-col items-center justify-center px-3 py-1.5 shrink-0">
          <span className="text-sm font-bold leading-tight">{data.kotNo}</span>
          <span className="text-[9px] font-medium text-red-100 leading-tight">KOT No.</span>
        </div>
        <div className="flex flex-col items-end justify-center px-3 py-1.5 shrink-0">
          <span className="text-sm font-bold leading-tight">{data.time}</span>
          <span className="text-[9px] font-medium text-red-100 leading-tight">MM : SS</span>
        </div>
      </div>

      {(data.customerName || data.phone) && (
        <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 bg-gray-50/50">
          <span className="text-[13px] font-bold text-gray-800 uppercase">{data.customerName}</span>
          <span className="text-[12px] font-medium text-gray-600">{data.phone}</span>
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-0 bg-white">
        <div className="flex items-center justify-between px-3 py-1.5 bg-gray-50/80 border-b border-gray-100 text-[11px] font-medium text-gray-500">
          <span>Item</span>
          <span>Qty.</span>
        </div>

        <div className="px-3 py-2 border-b border-gray-100">
          <div className="flex items-center gap-1.5 text-gray-700">
            <User className="w-4 h-4 text-gray-400" />
            <span className="text-[13px] font-bold">{data.biller}</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3 custom-scrollbar">
          {data.items.map((item) => (
            <div key={item.id} className="flex flex-col">
              <div className="flex justify-between items-start gap-4">
                <span className="text-[13px] font-medium text-gray-800 leading-snug">{item.name}</span>
                <span className="text-[13px] font-bold text-gray-800">{item.qty}</span>
              </div>
              {item.note && (
                <span className="text-[11px] text-gray-500 italic mt-0.5">[Note] {item.note}</span>
              )}
            </div>
          ))}

          {data.specialNote && (
            <div className="mt-4 p-2 bg-gray-50 rounded border border-gray-100">
              <span className="text-[12px] font-bold text-gray-700 block mb-1.5">Note</span>
              <div className="space-y-1 text-[11px]">
                {data.specialNote.old && (
                  <div className="flex items-center gap-2">
                    <span className="w-8 font-medium text-gray-500">Old</span>
                    <span className="text-gray-400">:</span>
                    <span className="text-gray-600 italic">{data.specialNote.old}</span>
                  </div>
                )}
                {data.specialNote.new && (
                  <div className="flex items-center gap-2">
                    <span className="w-8 font-medium text-blue-500">New</span>
                    <span className="text-blue-400">:</span>
                    <span className="text-blue-600 italic bg-blue-50 px-1 rounded">{data.specialNote.new}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 p-2 border-t border-gray-100 bg-gray-50/50 shrink-0">
        <Button
          variant="outline"
          disabled={busy}
          onClick={onOpenKot}
          className="flex-1 h-8 text-[11.5px] font-bold gap-1 border-[#7B1125] text-[#7B1125] hover:bg-[#FAF0F1]"
        >
          <FileText className="w-3.5 h-3.5" />
          KOT
        </Button>
        <Button
          variant="primary"
          disabled={busy || printing}
          onClick={onPrintKot}
          className="flex-1 h-8 text-[11.5px] font-bold gap-1 bg-[#7B1125] hover:bg-[#5f0d1c]"
        >
          {printing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
          KOT Print
        </Button>
      </div>
    </div>
  );
}

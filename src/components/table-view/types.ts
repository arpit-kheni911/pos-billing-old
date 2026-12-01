export type TableStatus = 'blank' | 'running' | 'printed' | 'paid' | 'running_kot';

export interface TableViewItem {
  id: string;
  name: string;
  kind?: 'table' | 'parcel' | 'temp';
  status: TableStatus;
  elapsedMinutes?: number;
  /** Full order total shown on the table card. */
  amount?: number;
  subtotal?: number;
  discountAmount?: number;
  discountType?: 'flat' | 'percentage';
  discountValue?: number;
  areaDiscountPercent?: number;
  paidAmount?: number;
  remainingAmount?: number;
  paymentStatus?: 'unpaid' | 'partial' | 'paid';
  customerName?: string;
  customerPhone?: string;
  captainName?: string;
  captainId?: string;
  orderId?: string;
  orderCode?: string;
  capacity?: number | null;
  areaName?: string;
  extraInfo?: string | null;
  /** Guest placed or appended this check from the table QR site. */
  isGuestQr?: boolean;
}

export interface TableViewSection {
  id: string;
  name: string;
  tables: TableViewItem[];
}

export interface TableStatusStyle {
  label: string;
  swatchClass: string;
  cardClass: string;
  borderClass: string;
  timeBadgeClass: string;
  amountPillClass: string;
}

export const TABLE_STATUS_META: Record<TableStatus, TableStatusStyle> = {
  blank: {
    label: 'Blank Table',
    swatchClass: 'bg-white border border-gray-300',
    cardClass: 'bg-white hover:bg-gray-50/50',
    borderClass: 'border-gray-200',
    timeBadgeClass: '',
    amountPillClass: '',
  },
  running: {
    label: 'Running Table',
    swatchClass: 'bg-[#3B82F6]',
    cardClass: 'bg-[#F0F7FF]/50',
    borderClass: 'border-[#3B82F6]/60',
    timeBadgeClass: 'bg-red-50 text-red-600 border-red-100',
    amountPillClass: 'text-[#7B1125] font-bold',
  },
  printed: {
    label: 'Printed Table',
    swatchClass: 'bg-[#10B981]',
    cardClass: 'bg-[#ECFDF5]/50',
    borderClass: 'border-[#10B981]/60',
    timeBadgeClass: 'bg-red-50 text-red-600 border-red-100',
    amountPillClass: 'text-[#7B1125] font-bold',
  },
  paid: {
    label: 'Paid Table',
    swatchClass: 'bg-[#F97316]',
    cardClass: 'bg-[#FFF7ED]/50',
    borderClass: 'border-[#F97316]/60',
    timeBadgeClass: 'bg-red-50 text-red-600 border-red-100',
    amountPillClass: 'text-[#7B1125] font-bold',
  },
  running_kot: {
    label: 'Running KOT Table',
    swatchClass: 'bg-[#F59E0B]',
    cardClass: 'bg-[#FFFCEB]',
    borderClass: 'border-[#FCD34D]',
    timeBadgeClass: 'bg-red-50 text-red-600 border-red-100',
    amountPillClass: 'text-[#7B1125] font-bold',
  },
};

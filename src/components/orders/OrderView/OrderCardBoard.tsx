import { useEffect, useState } from 'react';
import type { OrderRecord } from '../../../services/order';
import { OrderEmptyState } from './OrderEmptyState';
import { OrderLiveCard } from './OrderLiveCard';
import type { Order } from './orderMockData';

interface OrderCardBoardProps {
  orders: Order[];
  recordsById: Map<string, OrderRecord>;
  outletName: string;
  viewDetails: boolean;
  markingReadyId?: string | null;
  onFoodReady: (order: Order) => void;
  onSettle: (order: Order) => void;
  onInfo: (order: Order) => void;
  onDismiss: (order: Order) => void;
  onOutOfStock: () => void;
}

export function OrderCardBoard({
  orders,
  recordsById,
  outletName,
  viewDetails,
  markingReadyId,
  onFoodReady,
  onSettle,
  onInfo,
  onDismiss,
  onOutOfStock,
}: OrderCardBoardProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (orders.length === 0) {
    return (
      <div className="p-4 sm:p-6">
        <OrderEmptyState />
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center px-4 pb-1 pt-3 sm:px-6">
        <h2 className="text-[15px] font-semibold text-gray-800">
          Total Orders
          <span className="mx-2 font-normal text-gray-300">|</span>
          <span className="font-bold text-[#E11D48]">{orders.length}</span>
        </h2>
      </div>

      <div className="flex justify-center px-4 pb-3 sm:px-6">
        <p className="max-w-3xl text-center text-[12.5px] leading-snug text-gray-600">
          <span className="mr-1.5 inline-flex items-center rounded bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold text-white">
            OOS
          </span>
          Mark the unavailable item out of stock immediately. Please call the customer to suggest
          alternate items and avoid order cancellation.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 px-4 pb-6 md:grid-cols-2 xl:grid-cols-3 sm:px-6">
        {orders.map((order) => {
          const record = order.id ? recordsById.get(order.id) : undefined;
          return (
            <OrderLiveCard
              key={order.id || order.orderNo}
              order={order}
              record={record}
              outletName={outletName}
              now={now}
              viewDetails={viewDetails}
              markingReady={!!order.id && markingReadyId === order.id}
              onFoodReady={onFoodReady}
              onSettle={onSettle}
              onInfo={onInfo}
              onDismiss={onDismiss}
              onOutOfStock={onOutOfStock}
            />
          );
        })}
      </div>
    </div>
  );
}

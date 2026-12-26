import type { ElementType } from 'react';
import {
  ClipboardCheck,
  Cog,
  Truck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { OrderStatus } from '@/lib/orderTypes';

export const ORDER_STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  processing: 'bg-amber-50 text-amber-700 border-amber-200',
  partially_delivered: 'bg-purple-50 text-purple-700 border-purple-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const ORDER_STATUS_ICONS: Record<OrderStatus, ElementType> = {
  confirmed: ClipboardCheck,
  processing: Cog,
  partially_delivered: Truck,
  delivered: CheckCircle2,
  cancelled: XCircle,
};

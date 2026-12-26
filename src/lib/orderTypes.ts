export type OrderStatus =
  | 'confirmed'
  | 'processing'
  | 'partially_delivered'
  | 'delivered'
  | 'cancelled';

export const ORDER_STATUSES: OrderStatus[] = [
  'confirmed',
  'processing',
  'partially_delivered',
  'delivered',
  'cancelled',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  confirmed: 'Confirmed',
  processing: 'Processing',
  partially_delivered: 'Partially Delivered',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export interface IOrderHistory {
  _id?: string;
  status: OrderStatus;
  remark: string;
  updatedBy?: string;
  updatedAt: string | Date;
}

export interface IOrder {
  _id?: string;
  orderNo: string;
  orderDate: string | Date;

  // Optional source Enquiry link
  enquiryId?: string;
  enquiryNo?: string;
  quotationNo?: string;

  // PO reference
  poNumber?: string;
  poDate?: string | Date;

  // Party snapshot
  partyId?: string;
  customerName: string;
  contactPerson?: string;
  phone?: string;
  department?: string;

  subject: string;
  amount?: number;
  assignedTo?: string;
  expectedDeliveryDate?: string | Date;

  status: OrderStatus;
  latestRemark?: string;
  statusHistory: IOrderHistory[];
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface IOrderSummary {
  total: number;
  confirmed: number;
  processing: number;
  partially_delivered: number;
  delivered: number;
  cancelled: number;
}

export const isValidOrderStatus = (value: unknown): value is OrderStatus =>
  typeof value === 'string' && ORDER_STATUSES.includes(value as OrderStatus);

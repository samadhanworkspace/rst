import { Order } from '@/models/Order';

export async function generateOrderNo(): Promise<string> {
  const existing = await Order.find({}, { orderNo: 1 }).lean();
  let maxNumber = 0;
  for (const doc of existing) {
    const match = /^ORD-(\d+)$/i.exec(doc.orderNo || '');
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNumber) maxNumber = num;
    }
  }
  return `ORD-${String(maxNumber + 1).padStart(3, '0')}`;
}

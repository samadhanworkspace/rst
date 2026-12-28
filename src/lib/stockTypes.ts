export const STOCK_UNITS = ['Nos', 'Pcs', 'Pack', 'Bottle', 'Box', 'Set'] as const;
export type StockUnit = (typeof STOCK_UNITS)[number];

export const LOOSE_UNITS = [
  'Pcs',
  'Nos',
  'Bottle',
  'Strip',
  'Pack',
  'Vial',
  'Ampoule',
  'Tube',
  'Set',
] as const;

export type StockMovementType = 'IN' | 'OUT';

export interface IStockItem {
  _id?: string;
  itemCode: string;
  name: string;
  brand: string;
  catalogNo?: string;
  unit: string;
  hasLoose: boolean;
  looseUnit?: string;
  packSize: number; // 1 when hasLoose is false; e.g. 10 when 1 Box = 10 Pcs
  currentQty: number; // Always stored in smallest unit (baseQty integer)
  minStock?: number; // Low-stock alert threshold in main unit
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface IStockMovement {
  _id?: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  brand: string;
  type: StockMovementType;
  enteredQty: number;
  enteredUnit: string;
  isLoose: boolean;
  baseQty: number;
  balanceAfter: number;
  date: string | Date;
  partyOrSupplier?: string;
  refNo?: string;
  remark?: string;
  updatedBy?: string;
  createdAt?: string | Date;
}

export interface IStockSummary {
  totalItems: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
}

export function formatStockBalance(
  baseQty: number,
  unit: string,
  hasLoose?: boolean,
  looseUnit?: string,
  packSize?: number
): string {
  const qty = Math.max(0, Math.round(Number(baseQty) || 0));
  const size = hasLoose && packSize && packSize > 1 ? Math.round(packSize) : 1;

  if (size <= 1 || !looseUnit) {
    return `${qty} ${unit}`;
  }

  const main = Math.floor(qty / size);
  const loose = qty % size;

  if (main === 0 && loose === 0) return `0 ${unit}`;
  if (main > 0 && loose > 0) return `${main} ${unit} + ${loose} ${looseUnit}`;
  if (main > 0) return `${main} ${unit}`;
  return `${loose} ${looseUnit}`;
}

export function isItemLowStock(item: Pick<IStockItem, 'currentQty' | 'minStock' | 'hasLoose' | 'packSize'>): boolean {
  if (!item.minStock || item.minStock <= 0) return false;
  if (item.currentQty <= 0) return false;
  const size = item.hasLoose && item.packSize > 1 ? item.packSize : 1;
  return item.currentQty <= item.minStock * size;
}

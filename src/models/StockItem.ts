import mongoose, { Schema, Document, Model } from 'mongoose';
import { IStockItem } from '@/lib/stockTypes';

export interface StockItemDocument extends Omit<IStockItem, '_id'>, Document {}

const StockItemSchema = new Schema<StockItemDocument>(
  {
    itemCode: {
      type: String,
      required: [true, 'Item code is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
    },
    brand: {
      type: String,
      required: [true, 'Brand is required'],
      trim: true,
    },
    catalogNo: {
      type: String,
      trim: true,
      default: '',
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
      default: 'Nos',
    },
    hasLoose: {
      type: Boolean,
      default: false,
    },
    looseUnit: {
      type: String,
      trim: true,
      default: '',
    },
    packSize: {
      type: Number,
      min: 1,
      default: 1,
    },
    currentQty: {
      type: Number,
      min: 0,
      default: 0,
    },
    minStock: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: 'stock_items',
  }
);

StockItemSchema.index({ name: 1 });
StockItemSchema.index({ brand: 1 });

export const StockItem: Model<StockItemDocument> =
  mongoose.models.StockItem || mongoose.model<StockItemDocument>('StockItem', StockItemSchema);

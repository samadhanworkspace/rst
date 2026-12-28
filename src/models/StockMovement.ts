import mongoose, { Schema, Document, Model } from 'mongoose';
import { IStockMovement } from '@/lib/stockTypes';

export interface StockMovementDocument extends Omit<IStockMovement, '_id'>, Document {}

const StockMovementSchema = new Schema<StockMovementDocument>(
  {
    itemId: {
      type: String,
      required: true,
      index: true,
    },
    itemCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    itemName: {
      type: String,
      required: true,
      trim: true,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['IN', 'OUT'],
      required: true,
    },
    enteredQty: {
      type: Number,
      required: true,
      min: 1,
    },
    enteredUnit: {
      type: String,
      required: true,
      trim: true,
    },
    isLoose: {
      type: Boolean,
      default: false,
    },
    baseQty: {
      type: Number,
      required: true,
      min: 1,
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    partyOrSupplier: {
      type: String,
      trim: true,
      default: '',
    },
    refNo: {
      type: String,
      trim: true,
      default: '',
    },
    remark: {
      type: String,
      trim: true,
      default: '',
    },
    updatedBy: {
      type: String,
      trim: true,
      default: 'Admin',
    },
  },
  {
    timestamps: true,
    collection: 'stock_movements',
  }
);

StockMovementSchema.index({ date: -1, createdAt: -1 });
StockMovementSchema.index({ itemId: 1, date: -1, createdAt: -1 });

export const StockMovement: Model<StockMovementDocument> =
  mongoose.models.StockMovement ||
  mongoose.model<StockMovementDocument>('StockMovement', StockMovementSchema);

import mongoose, { Schema, Document, Model } from 'mongoose';
import { IOrder, ORDER_STATUSES } from '@/lib/orderTypes';

export interface OrderDocument extends Omit<IOrder, '_id'>, Document {}

const OrderHistorySchema = new Schema(
  {
    status: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
    },
    remark: {
      type: String,
      required: true,
      trim: true,
    },
    updatedBy: {
      type: String,
      trim: true,
      default: 'Admin',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const OrderSchema = new Schema<OrderDocument>(
  {
    orderNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    orderDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    enquiryId: {
      type: String,
      trim: true,
      default: '',
    },
    enquiryNo: {
      type: String,
      trim: true,
      default: '',
    },
    quotationNo: {
      type: String,
      trim: true,
      default: '',
    },
    poNumber: {
      type: String,
      trim: true,
      default: '',
    },
    poDate: {
      type: Date,
    },
    partyId: {
      type: String,
      trim: true,
      default: '',
    },
    customerName: {
      type: String,
      required: [true, 'Customer / Party name is required'],
      trim: true,
    },
    contactPerson: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      trim: true,
      default: '',
    },
    subject: {
      type: String,
      required: [true, 'Order subject / summary is required'],
      trim: true,
    },
    amount: {
      type: Number,
      min: 0,
      default: 0,
    },
    assignedTo: {
      type: String,
      trim: true,
      default: '',
    },
    expectedDeliveryDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'confirmed',
    },
    latestRemark: {
      type: String,
      trim: true,
      default: '',
    },
    statusHistory: {
      type: [OrderHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

OrderSchema.index({ status: 1, updatedAt: -1 });
OrderSchema.index({ assignedTo: 1, status: 1 });
OrderSchema.index({ enquiryId: 1 });

export const Order: Model<OrderDocument> =
  mongoose.models.Order || mongoose.model<OrderDocument>('Order', OrderSchema);

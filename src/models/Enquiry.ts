import mongoose, { Schema, Document, Model } from 'mongoose';
import {
  ENQUIRY_SOURCES,
  ENQUIRY_STATUSES,
  IEnquiry,
} from '@/lib/enquiryTypes';

export interface EnquiryDocument extends Omit<IEnquiry, '_id'>, Document {}

const EnquiryHistorySchema = new Schema(
  {
    status: {
      type: String,
      enum: ENQUIRY_STATUSES,
      required: true,
    },
    remark: {
      type: String,
      required: true,
      trim: true,
    },
    quotationNo: {
      type: String,
      trim: true,
    },
    amount: {
      type: Number,
      min: 0,
    },
    nextFollowUpDate: {
      type: Date,
    },
    poNumber: {
      type: String,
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

const EnquirySchema = new Schema<EnquiryDocument>(
  {
    enquiryNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    enquiryDate: {
      type: Date,
      required: true,
      default: Date.now,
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
      required: [true, 'Subject / requirement is required'],
      trim: true,
    },
    source: {
      type: String,
      enum: ENQUIRY_SOURCES,
      default: 'phone',
    },
    quoteDeadline: {
      type: Date,
    },
    quotationNo: {
      type: String,
      trim: true,
      default: '',
    },
    quotationDate: {
      type: Date,
    },
    amount: {
      type: Number,
      min: 0,
      default: 0,
    },
    nextFollowUpDate: {
      type: Date,
    },
    poNumber: {
      type: String,
      trim: true,
      default: '',
    },
    poDate: {
      type: Date,
    },
    orderId: {
      type: String,
      trim: true,
      default: '',
    },
    orderNo: {
      type: String,
      trim: true,
      default: '',
    },
    assignedTo: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: 'enquiry',
    },
    latestRemark: {
      type: String,
      trim: true,
      default: '',
    },
    statusHistory: {
      type: [EnquiryHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

EnquirySchema.index({ status: 1, updatedAt: -1 });
EnquirySchema.index({ assignedTo: 1, status: 1 });
EnquirySchema.index({ nextFollowUpDate: 1, status: 1 });

export const Enquiry: Model<EnquiryDocument> =
  mongoose.models.Enquiry || mongoose.model<EnquiryDocument>('Enquiry', EnquirySchema);

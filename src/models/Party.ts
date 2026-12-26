import mongoose, { Schema, Document, Model } from 'mongoose';
import { IParty } from '@/lib/partyTypes';

export interface PartyDocument extends Omit<IParty, '_id'>, Document {}

const PartyContactSchema = new Schema(
  {
    department: {
      type: String,
      trim: true,
      default: '',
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
    email: {
      type: String,
      trim: true,
      default: '',
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const PartySchema = new Schema<PartyDocument>(
  {
    partyCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Party name is required'],
      trim: true,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    gstNo: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    contacts: {
      type: [PartyContactSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

PartySchema.index({ name: 1 });

export const Party: Model<PartyDocument> =
  mongoose.models.Party || mongoose.model<PartyDocument>('Party', PartySchema);

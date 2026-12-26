import mongoose, { Schema, Document, Model } from 'mongoose';
import { ITodo, TODO_PRIORITIES, TODO_STATUSES } from '@/lib/types';

export interface TodoDocument extends Omit<ITodo, '_id'>, Document {}

const TodoStatusHistorySchema = new Schema(
  {
    status: {
      type: String,
      enum: TODO_STATUSES,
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

const TodoSchema = new Schema<TodoDocument>(
  {
    todoNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    priority: {
      type: String,
      enum: TODO_PRIORITIES,
      default: 'medium',
    },
    status: {
      type: String,
      enum: TODO_STATUSES,
      default: 'pending',
    },
    latestRemark: {
      type: String,
      trim: true,
      default: '',
    },
    assignedTo: {
      type: String,
      trim: true,
      default: '',
    },
    relatedRef: {
      type: String,
      trim: true,
      default: '',
    },
    dueDate: {
      type: Date,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedBy: {
      type: String,
      trim: true,
      default: '',
    },
    statusHistory: {
      type: [TodoStatusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

TodoSchema.index({ isArchived: 1, updatedAt: -1 });
TodoSchema.index({ status: 1, createdAt: -1 });
TodoSchema.index({ priority: 1, createdAt: -1 });

export const Todo: Model<TodoDocument> =
  mongoose.models.Todo || mongoose.model<TodoDocument>('Todo', TodoSchema);

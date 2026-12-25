import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Todo } from '@/models/Todo';
import {
  TODO_PRIORITIES,
  TODO_STATUSES,
  isValidPriority,
  isValidStatus,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid task ID' }, { status: 400 });
    }

    const todo = await Todo.findById(id).lean();
    if (!todo) {
      return NextResponse.json({ success: false, message: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: todo });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching task' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid task ID' }, { status: 400 });
    }

    const existing = await Todo.findById(id);
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Task not found' }, { status: 404 });
    }

    const body = await req.json();
    const {
      title,
      description,
      priority,
      status,
      remark,
      assignedTo,
      relatedRef,
      dueDate,
      updatedBy,
    } = body;

    const setFields: Record<string, unknown> = {};
    let historyEntry: Record<string, unknown> | null = null;

    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return NextResponse.json(
          { success: false, message: 'Task title cannot be empty' },
          { status: 400 }
        );
      }
      setFields.title = title.trim();
    }

    if (description !== undefined) {
      setFields.description = typeof description === 'string' ? description.trim() : '';
    }

    if (priority !== undefined) {
      if (!isValidPriority(priority)) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid priority. Allowed values: ${TODO_PRIORITIES.join(', ')}`,
          },
          { status: 400 }
        );
      }
      setFields.priority = priority;
    }

    if (assignedTo !== undefined) {
      setFields.assignedTo = typeof assignedTo === 'string' ? assignedTo.trim() : '';
    }

    if (relatedRef !== undefined) {
      setFields.relatedRef = typeof relatedRef === 'string' ? relatedRef.trim() : '';
    }

    if (dueDate !== undefined) {
      if (dueDate === '' || dueDate === null) {
        setFields.dueDate = null;
      } else {
        const d = new Date(dueDate);
        if (isNaN(d.getTime())) {
          return NextResponse.json(
            { success: false, message: 'Invalid due date' },
            { status: 400 }
          );
        }
        setFields.dueDate = d;
      }
    }

    if (status !== undefined) {
      if (!isValidStatus(status)) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid status. Allowed values: ${TODO_STATUSES.join(', ')}`,
          },
          { status: 400 }
        );
      }
      const trimmedRemark = typeof remark === 'string' ? remark.trim() : '';
      if (status !== existing.status || trimmedRemark) {
        const finalRemark = trimmedRemark || `Status updated to ${status.replace('_', ' ')}`;
        setFields.status = status;
        setFields.latestRemark = finalRemark;
        historyEntry = {
          status,
          remark: finalRemark,
          updatedBy:
            typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin',
          updatedAt: new Date(),
        };
      }
    } else if (typeof remark === 'string' && remark.trim()) {
      const trimmedRemark = remark.trim();
      setFields.latestRemark = trimmedRemark;
      historyEntry = {
        status: existing.status,
        remark: trimmedRemark,
        updatedBy:
          typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin',
        updatedAt: new Date(),
      };
    }

    const updateQuery: Record<string, unknown> = { $set: setFields };
    if (historyEntry) {
      updateQuery.$push = { statusHistory: historyEntry };
    }

    const updated = await Todo.findByIdAndUpdate(id, updateQuery, {
      new: true,
      runValidators: true,
    });

    return NextResponse.json({
      success: true,
      message: 'Task updated successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update task' },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid task ID' }, { status: 400 });
    }

    const todo = await Todo.findByIdAndDelete(id);
    if (!todo) {
      return NextResponse.json({ success: false, message: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Task deleted successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to delete task' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Todo } from '@/models/Todo';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid task ID' }, { status: 400 });
    }

    const body = await req.json();
    const { isArchived, updatedBy } = body;

    if (typeof isArchived !== 'boolean') {
      return NextResponse.json(
        { success: false, message: 'isArchived boolean field is required' },
        { status: 400 }
      );
    }

    const existing = await Todo.findById(id);
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Task not found' }, { status: 404 });
    }

    const actor =
      typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin';

    const update = isArchived
      ? {
          $set: {
            isArchived: true,
            archivedAt: new Date(),
            archivedBy: actor,
          },
          $push: {
            statusHistory: {
              status: existing.status,
              remark: 'Task archived',
              updatedBy: actor,
              updatedAt: new Date(),
            },
          },
        }
      : {
          $set: {
            isArchived: false,
            archivedAt: null,
            archivedBy: '',
          },
          $push: {
            statusHistory: {
              status: existing.status,
              remark: 'Task restored to active list',
              updatedBy: actor,
              updatedAt: new Date(),
            },
          },
        };

    const updated = await Todo.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });

    return NextResponse.json({
      success: true,
      message: isArchived ? 'Task archived successfully' : 'Task restored successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update archive state' },
      { status: 400 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Todo } from '@/models/Todo';
import { TODO_STATUSES, isValidStatus } from '@/lib/types';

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
    const { status, remark, updatedBy } = body;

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
    if (!trimmedRemark) {
      return NextResponse.json(
        { success: false, message: 'Remark is required when updating status' },
        { status: 400 }
      );
    }

    const actor =
      typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin';

    const todo = await Todo.findByIdAndUpdate(
      id,
      {
        $set: {
          status,
          latestRemark: trimmedRemark,
        },
        $push: {
          statusHistory: {
            status,
            remark: trimmedRemark,
            updatedBy: actor,
            updatedAt: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    );

    if (!todo) {
      return NextResponse.json({ success: false, message: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Task status and remark updated successfully',
      data: todo,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update task status' },
      { status: 400 }
    );
  }
}

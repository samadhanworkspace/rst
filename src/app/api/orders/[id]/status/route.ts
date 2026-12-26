import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Order } from '@/models/Order';
import { ORDER_STATUSES, isValidOrderStatus } from '@/lib/orderTypes';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid order ID' }, { status: 400 });
    }

    const body = await req.json();
    const { status, remark, updatedBy } = body;

    if (!isValidOrderStatus(status)) {
      return NextResponse.json(
        { success: false, message: `Invalid status. Allowed: ${ORDER_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const trimmedRemark = typeof remark === 'string' ? remark.trim() : '';
    if (!trimmedRemark) {
      return NextResponse.json(
        { success: false, message: 'Remark is required when updating order status' },
        { status: 400 }
      );
    }

    const actor =
      typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin';

    const updated = await Order.findByIdAndUpdate(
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

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Order status updated successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update order status' },
      { status: 400 }
    );
  }
}

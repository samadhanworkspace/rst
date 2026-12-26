import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Order } from '@/models/Order';
import { ORDER_STATUSES, isValidOrderStatus } from '@/lib/orderTypes';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

function parseNullableDate(value: unknown): Date | null | 'invalid' {
  if (value === null || value === '') return null;
  const d = new Date(String(value));
  return isNaN(d.getTime()) ? 'invalid' : d;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid order ID' }, { status: 400 });
    }

    const doc = await Order.findById(id).lean();
    if (!doc) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: doc });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching order' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid order ID' }, { status: 400 });
    }

    const existing = await Order.findById(id);
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }

    const body = await req.json();
    const setFields: Record<string, unknown> = {};

    if (body.customerName !== undefined) {
      if (typeof body.customerName !== 'string' || !body.customerName.trim()) {
        return NextResponse.json(
          { success: false, message: 'Customer / Party name cannot be empty' },
          { status: 400 }
        );
      }
      setFields.customerName = body.customerName.trim();
    }

    if (body.subject !== undefined) {
      if (typeof body.subject !== 'string' || !body.subject.trim()) {
        return NextResponse.json(
          { success: false, message: 'Subject cannot be empty' },
          { status: 400 }
        );
      }
      setFields.subject = body.subject.trim();
    }

    for (const field of [
      'partyId',
      'contactPerson',
      'phone',
      'department',
      'quotationNo',
      'poNumber',
      'assignedTo',
    ] as const) {
      if (body[field] !== undefined) {
        setFields[field] = typeof body[field] === 'string' ? body[field].trim() : '';
      }
    }

    if (body.amount !== undefined) {
      setFields.amount =
        body.amount === '' || body.amount === null ? 0 : Math.max(0, Number(body.amount) || 0);
    }

    for (const dateField of ['orderDate', 'poDate', 'expectedDeliveryDate'] as const) {
      if (body[dateField] !== undefined) {
        const parsed = parseNullableDate(body[dateField]);
        if (parsed === 'invalid') {
          return NextResponse.json(
            { success: false, message: `Invalid date for ${dateField}` },
            { status: 400 }
          );
        }
        setFields[dateField] = parsed;
      }
    }

    let historyEntry: Record<string, unknown> | null = null;
    const trimmedRemark = typeof body.remark === 'string' ? body.remark.trim() : '';
    const actor =
      typeof body.updatedBy === 'string' && body.updatedBy.trim() ? body.updatedBy.trim() : 'Admin';

    if (body.status !== undefined) {
      if (!isValidOrderStatus(body.status)) {
        return NextResponse.json(
          { success: false, message: `Invalid status. Allowed: ${ORDER_STATUSES.join(', ')}` },
          { status: 400 }
        );
      }
      if (body.status !== existing.status || trimmedRemark) {
        const finalRemark = trimmedRemark || `Status updated to ${body.status.replace('_', ' ')}`;
        setFields.status = body.status;
        setFields.latestRemark = finalRemark;
        historyEntry = {
          status: body.status,
          remark: finalRemark,
          updatedBy: actor,
          updatedAt: new Date(),
        };
      }
    } else if (trimmedRemark) {
      setFields.latestRemark = trimmedRemark;
      historyEntry = {
        status: existing.status,
        remark: trimmedRemark,
        updatedBy: actor,
        updatedAt: new Date(),
      };
    }

    const updateQuery: Record<string, unknown> = { $set: setFields };
    if (historyEntry) {
      updateQuery.$push = { statusHistory: historyEntry };
    }

    const updated = await Order.findByIdAndUpdate(id, updateQuery, {
      new: true,
      runValidators: true,
    });

    return NextResponse.json({
      success: true,
      message: 'Order updated successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update order' },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid order ID' }, { status: 400 });
    }

    const doc = await Order.findByIdAndDelete(id);
    if (!doc) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Order deleted successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to delete order' },
      { status: 500 }
    );
  }
}

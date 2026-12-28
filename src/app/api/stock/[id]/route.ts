import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { StockItem } from '@/models/StockItem';
import { StockMovement } from '@/models/StockMovement';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid item ID' }, { status: 400 });
    }

    const [item, movements] = await Promise.all([
      StockItem.findById(id).lean(),
      StockMovement.find({ itemId: id }).sort({ date: -1, createdAt: -1 }).limit(200).lean(),
    ]);

    if (!item) {
      return NextResponse.json({ success: false, message: 'Stock item not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: item, movements });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching stock item' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid item ID' }, { status: 400 });
    }

    const existing = await StockItem.findById(id);
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Stock item not found' }, { status: 404 });
    }

    const body = await req.json();
    const setFields: Record<string, unknown> = {};

    if (body.itemCode !== undefined) {
      if (typeof body.itemCode !== 'string' || !body.itemCode.trim()) {
        return NextResponse.json({ success: false, message: 'Item code cannot be empty' }, { status: 400 });
      }
      const code = body.itemCode.trim().toUpperCase();
      if (code !== existing.itemCode) {
        const dup = await StockItem.findOne({ itemCode: code }).lean();
        if (dup) {
          return NextResponse.json(
            { success: false, message: `Item code "${code}" already exists.` },
            { status: 400 }
          );
        }
      }
      setFields.itemCode = code;
    }

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        return NextResponse.json({ success: false, message: 'Item name cannot be empty' }, { status: 400 });
      }
      setFields.name = body.name.trim();
    }

    if (body.brand !== undefined) {
      if (typeof body.brand !== 'string' || !body.brand.trim()) {
        return NextResponse.json({ success: false, message: 'Brand cannot be empty' }, { status: 400 });
      }
      setFields.brand = body.brand.trim();
    }

    if (body.catalogNo !== undefined) {
      setFields.catalogNo = typeof body.catalogNo === 'string' ? body.catalogNo.trim() : '';
    }

    if (body.unit !== undefined && typeof body.unit === 'string' && body.unit.trim()) {
      setFields.unit = body.unit.trim();
    }

    if (body.minStock !== undefined) {
      setFields.minStock = Math.max(0, Number(body.minStock) || 0);
    }

    if (body.hasLoose !== undefined) {
      const enableLoose = Boolean(body.hasLoose);
      if (enableLoose) {
        const looseUnit = typeof body.looseUnit === 'string' ? body.looseUnit.trim() : '';
        const packSize = Math.max(1, Math.round(Number(body.packSize) || 1));
        if (!looseUnit || packSize < 2) {
          return NextResponse.json(
            {
              success: false,
              message: 'Please provide a Loose Unit and Pack Size (at least 2).',
            },
            { status: 400 }
          );
        }
        setFields.hasLoose = true;
        setFields.looseUnit = looseUnit;
        setFields.packSize = packSize;
      } else {
        setFields.hasLoose = false;
        setFields.looseUnit = '';
        setFields.packSize = 1;
      }
    }

    const updated = await StockItem.findByIdAndUpdate(
      id,
      { $set: setFields },
      { new: true, runValidators: true }
    );

    return NextResponse.json({
      success: true,
      message: 'Stock item updated successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update stock item' },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid item ID' }, { status: 400 });
    }

    const deleted = await StockItem.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Stock item not found' }, { status: 404 });
    }

    await StockMovement.deleteMany({ itemId: id });
    return NextResponse.json({ success: true, message: 'Stock item deleted successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to delete stock item' },
      { status: 500 }
    );
  }
}

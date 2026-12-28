import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { StockItem } from '@/models/StockItem';
import { StockMovement } from '@/models/StockMovement';
import { formatStockBalance } from '@/lib/stockTypes';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid item ID' }, { status: 400 });
    }

    const body = await req.json();
    const { type, qty, unitMode, date, partyOrSupplier, refNo, remark, updatedBy } = body;

    if (type !== 'IN' && type !== 'OUT') {
      return NextResponse.json(
        { success: false, message: 'Movement type must be IN or OUT' },
        { status: 400 }
      );
    }

    const enteredQty = Math.round(Number(qty));
    if (!Number.isFinite(enteredQty) || enteredQty <= 0) {
      return NextResponse.json(
        { success: false, message: 'Quantity must be a positive whole number' },
        { status: 400 }
      );
    }

    const item = await StockItem.findById(id);
    if (!item) {
      return NextResponse.json({ success: false, message: 'Stock item not found' }, { status: 404 });
    }

    const isLoose = Boolean(item.hasLoose && item.looseUnit && item.packSize > 1 && unitMode === 'loose');
    const baseQty = isLoose ? enteredQty : enteredQty * (item.hasLoose && item.packSize > 1 ? item.packSize : 1);
    const enteredUnit = isLoose ? item.looseUnit || item.unit : item.unit;

    let moveDate = new Date();
    if (date) {
      const parsed = new Date(String(date));
      if (isNaN(parsed.getTime())) {
        return NextResponse.json({ success: false, message: 'Invalid date' }, { status: 400 });
      }
      moveDate = parsed;
    }

    // Atomic balance update — prevents negative stock on concurrent OUT requests
    let updatedItem;
    if (type === 'IN') {
      updatedItem = await StockItem.findByIdAndUpdate(
        id,
        { $inc: { currentQty: baseQty } },
        { new: true }
      );
    } else {
      updatedItem = await StockItem.findOneAndUpdate(
        { _id: id, currentQty: { $gte: baseQty } },
        { $inc: { currentQty: -baseQty } },
        { new: true }
      );
      if (!updatedItem) {
        const available = formatStockBalance(
          item.currentQty,
          item.unit,
          item.hasLoose,
          item.looseUnit,
          item.packSize
        );
        return NextResponse.json(
          {
            success: false,
            message: `Insufficient stock! Available: ${available}.`,
          },
          { status: 400 }
        );
      }
    }

    if (!updatedItem) {
      return NextResponse.json({ success: false, message: 'Stock item not found' }, { status: 404 });
    }

    const movement = await StockMovement.create({
      itemId: String(updatedItem._id),
      itemCode: updatedItem.itemCode,
      itemName: updatedItem.name,
      brand: updatedItem.brand,
      type,
      enteredQty,
      enteredUnit,
      isLoose,
      baseQty,
      balanceAfter: updatedItem.currentQty,
      date: moveDate,
      partyOrSupplier: typeof partyOrSupplier === 'string' ? partyOrSupplier.trim() : '',
      refNo: typeof refNo === 'string' ? refNo.trim() : '',
      remark: typeof remark === 'string' ? remark.trim() : '',
      updatedBy: typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin',
    });

    return NextResponse.json({
      success: true,
      message:
        type === 'IN'
          ? `Added ${enteredQty} ${enteredUnit} to ${updatedItem.itemCode}.`
          : `Deducted ${enteredQty} ${enteredUnit} from ${updatedItem.itemCode}.`,
      data: updatedItem,
      movement,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to record stock movement' },
      { status: 400 }
    );
  }
}

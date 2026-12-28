import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Party } from '@/models/Party';
import { StockMovement } from '@/models/StockMovement';
import { escapeRegex } from '@/lib/partyHelpers';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid party ID' }, { status: 400 });
    }

    const party = await Party.findById(id).lean();
    if (!party) {
      return NextResponse.json({ success: false, message: 'Party not found' }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const search = searchParams.get('search');
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit')) || 50));
    const skip = (page - 1) * limit;

    const basePartyFilter: Record<string, unknown> = {
      partyOrSupplier: {
        $regex: `^\\s*${escapeRegex(party.name.trim())}\\s*$`,
        $options: 'i',
      },
    };

    const filter: Record<string, unknown> = { ...basePartyFilter };

    if (type === 'IN' || type === 'OUT') {
      filter.type = type;
    }

    if (search && search.trim()) {
      const q = escapeRegex(search.trim());
      filter.$or = [
        { itemCode: { $regex: q, $options: 'i' } },
        { itemName: { $regex: q, $options: 'i' } },
        { brand: { $regex: q, $options: 'i' } },
        { refNo: { $regex: q, $options: 'i' } },
        { remark: { $regex: q, $options: 'i' } },
      ];
    }

    const [movements, total, summaryRows] = await Promise.all([
      StockMovement.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StockMovement.countDocuments(filter),
      StockMovement.aggregate([
        { $match: basePartyFilter },
        {
          $group: {
            _id: null,
            totalEntries: { $sum: 1 },
            outCount: { $sum: { $cond: [{ $eq: ['$type', 'OUT'] }, 1, 0] } },
            inCount: { $sum: { $cond: [{ $eq: ['$type', 'IN'] }, 1, 0] } },
            itemSet: { $addToSet: '$itemCode' },
          },
        },
      ]),
    ]);

    const agg = summaryRows[0];
    const summary = {
      totalEntries: agg?.totalEntries || 0,
      outCount: agg?.outCount || 0,
      inCount: agg?.inCount || 0,
      uniqueItems: Array.isArray(agg?.itemSet) ? agg.itemSet.length : 0,
    };

    return NextResponse.json({
      success: true,
      party: {
        _id: String(party._id),
        partyCode: party.partyCode,
        name: party.name,
        phone: party.phone || '',
        gstNo: party.gstNo || '',
        address: party.address || '',
      },
      summary,
      count: movements.length,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: movements,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching party stock movements' },
      { status: 500 }
    );
  }
}

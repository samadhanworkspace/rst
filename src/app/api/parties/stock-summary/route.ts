import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Party } from '@/models/Party';
import { StockMovement } from '@/models/StockMovement';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search');

    const filter: Record<string, unknown> = {};
    if (search && search.trim()) {
      const q = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { partyCode: { $regex: q, $options: 'i' } },
        { name: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { gstNo: { $regex: q, $options: 'i' } },
      ];
    }

    const [parties, movementAgg] = await Promise.all([
      Party.find(filter, { partyCode: 1, name: 1, phone: 1, gstNo: 1, address: 1 })
        .sort({ name: 1 })
        .lean(),
      StockMovement.aggregate([
        {
          $match: {
            partyOrSupplier: { $exists: true, $ne: '' },
          },
        },
        {
          $group: {
            _id: { $toLower: { $trim: { input: '$partyOrSupplier' } } },
            totalCount: { $sum: 1 },
            outCount: {
              $sum: { $cond: [{ $eq: ['$type', 'OUT'] }, 1, 0] },
            },
            inCount: {
              $sum: { $cond: [{ $eq: ['$type', 'IN'] }, 1, 0] },
            },
            lastDate: { $max: '$date' },
          },
        },
      ]),
    ]);

    const aggMap = new Map<
      string,
      { totalCount: number; outCount: number; inCount: number; lastDate: Date | null }
    >();
    for (const row of movementAgg) {
      if (typeof row._id === 'string' && row._id) {
        aggMap.set(row._id, {
          totalCount: row.totalCount || 0,
          outCount: row.outCount || 0,
          inCount: row.inCount || 0,
          lastDate: row.lastDate || null,
        });
      }
    }

    const data = parties.map((p) => {
      const stats = aggMap.get(p.name.trim().toLowerCase()) || {
        totalCount: 0,
        outCount: 0,
        inCount: 0,
        lastDate: null,
      };
      return {
        _id: String(p._id),
        partyCode: p.partyCode,
        name: p.name,
        phone: p.phone || '',
        gstNo: p.gstNo || '',
        address: p.address || '',
        totalCount: stats.totalCount,
        outCount: stats.outCount,
        inCount: stats.inCount,
        lastDate: stats.lastDate,
      };
    });

    return NextResponse.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching party stock summary' },
      { status: 500 }
    );
  }
}

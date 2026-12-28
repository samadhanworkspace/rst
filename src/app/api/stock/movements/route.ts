import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { StockMovement } from '@/models/StockMovement';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const search = searchParams.get('search');
    const page = searchParams.get('page');
    const limit = searchParams.get('limit');

    const filter: Record<string, unknown> = {};
    if (type === 'IN' || type === 'OUT') {
      filter.type = type;
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { itemCode: { $regex: q, $options: 'i' } },
        { itemName: { $regex: q, $options: 'i' } },
        { brand: { $regex: q, $options: 'i' } },
        { partyOrSupplier: { $regex: q, $options: 'i' } },
        { refNo: { $regex: q, $options: 'i' } },
        { remark: { $regex: q, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (pageNum - 1) * limitNum;

    const [movements, total] = await Promise.all([
      StockMovement.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      StockMovement.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      count: movements.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
      data: movements,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching stock movements' },
      { status: 500 }
    );
  }
}

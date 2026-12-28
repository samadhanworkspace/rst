import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { StockItem } from '@/models/StockItem';
import { StockMovement } from '@/models/StockMovement';
import { IStockSummary } from '@/lib/stockTypes';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);

    // Lightweight endpoint for Excel import preview duplicate check
    if (searchParams.get('codesOnly') === 'true') {
      const codes = await StockItem.distinct('itemCode');
      return NextResponse.json({ success: true, codes });
    }

    const search = searchParams.get('search');
    const brand = searchParams.get('brand');
    const stockState = searchParams.get('stockState'); // all | in_stock | low_stock | out_of_stock
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit')) || 25));

    const filter: Record<string, unknown> = {};

    if (brand && brand !== 'all') {
      filter.brand = brand;
    }

    if (stockState === 'out_of_stock') {
      filter.currentQty = { $lte: 0 };
    } else if (stockState === 'in_stock') {
      filter.currentQty = { $gt: 0 };
    } else if (stockState === 'low_stock') {
      filter.currentQty = { $gt: 0 };
      filter.minStock = { $gt: 0 };
      filter.$expr = {
        $lte: [
          '$currentQty',
          {
            $multiply: [
              '$minStock',
              {
                $cond: [
                  { $and: ['$hasLoose', { $gt: ['$packSize', 1] }] },
                  '$packSize',
                  1,
                ],
              },
            ],
          },
        ],
      };
    }

    if (search && search.trim()) {
      const q = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { itemCode: { $regex: q, $options: 'i' } },
        { name: { $regex: q, $options: 'i' } },
        { brand: { $regex: q, $options: 'i' } },
        { catalogNo: { $regex: q, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [data, total, brandList, summaryAgg] = await Promise.all([
      StockItem.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
      StockItem.countDocuments(filter),
      StockItem.distinct('brand'),
      StockItem.aggregate([
        {
          $group: {
            _id: null,
            totalItems: { $sum: 1 },
            outOfStock: {
              $sum: { $cond: [{ $lte: ['$currentQty', 0] }, 1, 0] },
            },
            inStock: {
              $sum: { $cond: [{ $gt: ['$currentQty', 0] }, 1, 0] },
            },
            lowStock: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: ['$currentQty', 0] },
                      { $gt: ['$minStock', 0] },
                      {
                        $lte: [
                          '$currentQty',
                          {
                            $multiply: [
                              '$minStock',
                              {
                                $cond: [
                                  { $and: ['$hasLoose', { $gt: ['$packSize', 1] }] },
                                  '$packSize',
                                  1,
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const aggRow = summaryAgg[0];
    const summary: IStockSummary = {
      totalItems: aggRow?.totalItems || 0,
      inStock: aggRow?.inStock || 0,
      lowStock: aggRow?.lowStock || 0,
      outOfStock: aggRow?.outOfStock || 0,
    };

    const brands = (brandList as string[])
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return NextResponse.json({
      success: true,
      count: data.length,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary,
      brands,
      data,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching stock items' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const {
      itemCode,
      name,
      brand,
      catalogNo,
      unit,
      hasLoose,
      looseUnit,
      packSize,
      minStock,
      openingMainQty,
      openingLooseQty,
      updatedBy,
    } = body;

    if (!itemCode || typeof itemCode !== 'string' || !itemCode.trim()) {
      return NextResponse.json(
        { success: false, message: 'Item code is required' },
        { status: 400 }
      );
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json(
        { success: false, message: 'Item name is required' },
        { status: 400 }
      );
    }

    if (!brand || typeof brand !== 'string' || !brand.trim()) {
      return NextResponse.json(
        { success: false, message: 'Brand is required' },
        { status: 400 }
      );
    }

    const normalizedCode = itemCode.trim().toUpperCase();
    const existing = await StockItem.findOne({ itemCode: normalizedCode }).lean();
    if (existing) {
      return NextResponse.json(
        { success: false, message: `Item code "${normalizedCode}" already exists.` },
        { status: 400 }
      );
    }

    const finalUnit = typeof unit === 'string' && unit.trim() ? unit.trim() : 'Nos';
    const enableLoose = Boolean(hasLoose);
    const finalLooseUnit =
      enableLoose && typeof looseUnit === 'string' && looseUnit.trim() ? looseUnit.trim() : '';
    const finalPackSize = enableLoose ? Math.max(1, Math.round(Number(packSize) || 1)) : 1;

    if (enableLoose && (!finalLooseUnit || finalPackSize < 2)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Please provide a Loose Unit and Pack Size (at least 2) when loose is enabled.',
        },
        { status: 400 }
      );
    }

    const openMain = Math.max(0, Math.round(Number(openingMainQty) || 0));
    const openLoose = enableLoose ? Math.max(0, Math.round(Number(openingLooseQty) || 0)) : 0;
    const totalOpeningBaseQty = openMain * finalPackSize + openLoose;

    const item = await StockItem.create({
      itemCode: normalizedCode,
      name: name.trim(),
      brand: brand.trim(),
      catalogNo: typeof catalogNo === 'string' ? catalogNo.trim() : '',
      unit: finalUnit,
      hasLoose: enableLoose,
      looseUnit: finalLooseUnit,
      packSize: finalPackSize,
      currentQty: totalOpeningBaseQty,
      minStock: Math.max(0, Number(minStock) || 0),
    });

    const actor =
      typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin';

    // Log opening stock as IN movement(s)
    if (openMain > 0) {
      await StockMovement.create({
        itemId: String(item._id),
        itemCode: item.itemCode,
        itemName: item.name,
        brand: item.brand,
        type: 'IN',
        enteredQty: openMain,
        enteredUnit: item.unit,
        isLoose: false,
        baseQty: openMain * finalPackSize,
        balanceAfter: openMain * finalPackSize,
        date: new Date(),
        remark: 'Opening stock',
        updatedBy: actor,
      });
    }

    if (openLoose > 0) {
      await StockMovement.create({
        itemId: String(item._id),
        itemCode: item.itemCode,
        itemName: item.name,
        brand: item.brand,
        type: 'IN',
        enteredQty: openLoose,
        enteredUnit: finalLooseUnit,
        isLoose: true,
        baseQty: openLoose,
        balanceAfter: totalOpeningBaseQty,
        date: new Date(),
        remark: 'Opening stock (loose)',
        updatedBy: actor,
      });
    }

    return NextResponse.json(
      { success: true, message: 'Stock item created successfully', data: item },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to create stock item' },
      { status: 400 }
    );
  }
}

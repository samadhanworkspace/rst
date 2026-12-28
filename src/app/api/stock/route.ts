import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { StockItem } from '@/models/StockItem';
import { StockMovement } from '@/models/StockMovement';
import { IStockSummary, isItemLowStock } from '@/lib/stockTypes';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search');
    const brand = searchParams.get('brand');
    const stockState = searchParams.get('stockState'); // all | in_stock | low_stock | out_of_stock

    const allItems = await StockItem.find({}).sort({ name: 1 }).lean();

    const summary: IStockSummary = {
      totalItems: allItems.length,
      inStock: 0,
      lowStock: 0,
      outOfStock: 0,
    };

    const brandSet = new Set<string>();
    for (const item of allItems) {
      if (item.brand) brandSet.add(item.brand);
      if (item.currentQty <= 0) {
        summary.outOfStock += 1;
      } else if (isItemLowStock(item)) {
        summary.lowStock += 1;
        summary.inStock += 1;
      } else {
        summary.inStock += 1;
      }
    }

    let filtered = allItems;

    if (brand && brand !== 'all') {
      filtered = filtered.filter((i) => i.brand.toLowerCase() === brand.toLowerCase());
    }

    if (stockState === 'out_of_stock') {
      filtered = filtered.filter((i) => i.currentQty <= 0);
    } else if (stockState === 'low_stock') {
      filtered = filtered.filter((i) => isItemLowStock(i));
    } else if (stockState === 'in_stock') {
      filtered = filtered.filter((i) => i.currentQty > 0);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
        (i) =>
          i.itemCode.toLowerCase().includes(q) ||
          i.name.toLowerCase().includes(q) ||
          i.brand.toLowerCase().includes(q) ||
          (i.catalogNo || '').toLowerCase().includes(q)
      );
    }

    return NextResponse.json({
      success: true,
      count: filtered.length,
      summary,
      brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b)),
      data: filtered,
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

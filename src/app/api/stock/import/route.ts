import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { StockItem } from '@/models/StockItem';
import { StockMovement } from '@/models/StockMovement';

export const dynamic = 'force-dynamic';

type DuplicateMode = 'skip' | 'add_in' | 'replace';

interface ImportRowInput {
  itemCode?: string;
  brand?: string;
  name?: string;
  unit?: string;
  qty?: number | string;
  catalogNo?: string;
  looseUnit?: string;
  packSize?: number | string;
  minStock?: number | string;
}

interface ExistingItemRef {
  _id: unknown;
  itemCode: string;
  hasLoose: boolean;
  packSize: number;
  currentQty: number;
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const rows: ImportRowInput[] = Array.isArray(body?.rows) ? body.rows : [];
    const duplicateMode: DuplicateMode =
      body?.duplicateMode === 'skip' || body?.duplicateMode === 'replace'
        ? body.duplicateMode
        : 'add_in';
    const actor =
      typeof body?.updatedBy === 'string' && body.updatedBy.trim()
        ? body.updatedBy.trim()
        : 'Admin';

    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'No rows provided for import.' },
        { status: 400 }
      );
    }

    if (rows.length > 2000) {
      return NextResponse.json(
        { success: false, message: 'Please import up to 2000 rows per file.' },
        { status: 400 }
      );
    }

    // Load all existing items once for fast in-memory lookup
    const existingList = await StockItem.find({}).lean();
    const existingMap = new Map<string, ExistingItemRef>();
    for (const item of existingList) {
      existingMap.set(item.itemCode.toUpperCase(), {
        _id: item._id,
        itemCode: item.itemCode,
        hasLoose: Boolean(item.hasLoose),
        packSize: item.packSize || 1,
        currentQty: item.currentQty || 0,
      });
    }

    // Track codes created in this same Excel upload so repeated rows ALWAYS add as Stock IN
    const createdInThisBatch = new Set<string>();

    let added = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;
    const errors: { row: number; code?: string; message: string }[] = [];
    const now = new Date();

    for (let idx = 0; idx < rows.length; idx++) {
      const r = rows[idx];
      const rowNum = idx + 2; // 1-indexed header + row
      const itemCode = typeof r?.itemCode === 'string' ? r.itemCode.trim().toUpperCase() : '';
      const brand = typeof r?.brand === 'string' ? r.brand.trim() : '';
      const name = typeof r?.name === 'string' ? r.name.trim() : '';
      const unit = typeof r?.unit === 'string' && r.unit.trim() ? r.unit.trim() : 'Pcs';
      const catalogNo = typeof r?.catalogNo === 'string' ? r.catalogNo.trim() : '';
      const looseUnit = typeof r?.looseUnit === 'string' ? r.looseUnit.trim() : '';
      const rawPackSize = Math.round(Number(r?.packSize) || 0);
      const hasLoose = Boolean(looseUnit && rawPackSize >= 2);
      const packSize = hasLoose ? rawPackSize : 1;
      const minStock = Math.max(0, Number(r?.minStock) || 0);
      const qtyRaw = r?.qty === '' || r?.qty === undefined || r?.qty === null ? 0 : Number(r.qty);

      if (!itemCode) {
        failed++;
        errors.push({ row: rowNum, message: 'Missing Item Code' });
        continue;
      }
      if (!brand) {
        failed++;
        errors.push({ row: rowNum, code: itemCode, message: 'Missing Company / Brand' });
        continue;
      }
      if (!name) {
        failed++;
        errors.push({ row: rowNum, code: itemCode, message: 'Missing Item Name' });
        continue;
      }
      if (!Number.isFinite(qtyRaw) || qtyRaw < 0) {
        failed++;
        errors.push({ row: rowNum, code: itemCode, message: 'Invalid Qty (must be >= 0)' });
        continue;
      }

      const qty = Math.round(qtyRaw);
      const existing = existingMap.get(itemCode);

      try {
        if (!existing) {
          const baseQty = qty * packSize;
          const created = await StockItem.create({
            itemCode,
            name,
            brand,
            catalogNo,
            unit,
            hasLoose,
            looseUnit: hasLoose ? looseUnit : '',
            packSize,
            currentQty: baseQty,
            minStock,
          });

          if (qty > 0) {
            await StockMovement.create({
              itemId: String(created._id),
              itemCode: created.itemCode,
              itemName: created.name,
              brand: created.brand,
              type: 'IN',
              enteredQty: qty,
              enteredUnit: created.unit,
              isLoose: false,
              baseQty,
              balanceAfter: baseQty,
              date: now,
              remark: 'Opening stock (Excel import)',
              updatedBy: actor,
            });
          }

          existingMap.set(itemCode, {
            _id: created._id,
            itemCode: created.itemCode,
            hasLoose: Boolean(created.hasLoose),
            packSize: created.packSize || 1,
            currentQty: created.currentQty || 0,
          });
          createdInThisBatch.add(itemCode);
          added++;
        } else {
          // If the same Code appears multiple times inside this Excel sheet, always IN the extra Qty
          const isRepeatInSameBatch = createdInThisBatch.has(itemCode);
          const effectiveMode: DuplicateMode = isRepeatInSameBatch ? 'add_in' : duplicateMode;

          if (effectiveMode === 'skip') {
            skipped++;
            continue;
          }

          const effectivePack = existing.hasLoose && existing.packSize > 1 ? existing.packSize : 1;

          if (effectiveMode === 'add_in') {
            if (qty <= 0) {
              skipped++;
              continue;
            }
            const baseDelta = qty * effectivePack;
            const updatedDoc = await StockItem.findByIdAndUpdate(
              existing._id,
              {
                $inc: { currentQty: baseDelta },
                $set: {
                  ...(catalogNo ? { catalogNo } : {}),
                },
              },
              { new: true }
            );
            if (updatedDoc) {
              await StockMovement.create({
                itemId: String(updatedDoc._id),
                itemCode: updatedDoc.itemCode,
                itemName: updatedDoc.name,
                brand: updatedDoc.brand,
                type: 'IN',
                enteredQty: qty,
                enteredUnit: updatedDoc.unit,
                isLoose: false,
                baseQty: baseDelta,
                balanceAfter: updatedDoc.currentQty,
                date: now,
                remark: 'Bulk Stock IN (Excel import)',
                updatedBy: actor,
              });
              existingMap.set(itemCode, {
                _id: updatedDoc._id,
                itemCode: updatedDoc.itemCode,
                hasLoose: Boolean(updatedDoc.hasLoose),
                packSize: updatedDoc.packSize || 1,
                currentQty: updatedDoc.currentQty || 0,
              });
              updated++;
            }
          } else {
            // replace mode
            const newBaseQty = qty * packSize;
            const prevQty = existing.currentQty;
            const updatedDoc = await StockItem.findByIdAndUpdate(
              existing._id,
              {
                $set: {
                  name,
                  brand,
                  catalogNo,
                  unit,
                  hasLoose,
                  looseUnit: hasLoose ? looseUnit : '',
                  packSize,
                  minStock,
                  currentQty: newBaseQty,
                },
              },
              { new: true }
            );

            if (updatedDoc) {
              const diff = newBaseQty - prevQty;
              if (diff !== 0) {
                await StockMovement.create({
                  itemId: String(updatedDoc._id),
                  itemCode: updatedDoc.itemCode,
                  itemName: updatedDoc.name,
                  brand: updatedDoc.brand,
                  type: diff > 0 ? 'IN' : 'OUT',
                  enteredQty: Math.abs(diff),
                  enteredUnit: updatedDoc.hasLoose && updatedDoc.looseUnit ? updatedDoc.looseUnit : updatedDoc.unit,
                  isLoose: Boolean(updatedDoc.hasLoose && updatedDoc.packSize > 1),
                  baseQty: Math.abs(diff),
                  balanceAfter: newBaseQty,
                  date: now,
                  remark: 'Stock replaced (Excel import)',
                  updatedBy: actor,
                });
              }
              existingMap.set(itemCode, {
                _id: updatedDoc._id,
                itemCode: updatedDoc.itemCode,
                hasLoose: Boolean(updatedDoc.hasLoose),
                packSize: updatedDoc.packSize || 1,
                currentQty: updatedDoc.currentQty || 0,
              });
              updated++;
            }
          }
        }
      } catch (rowErr: any) {
        failed++;
        errors.push({
          row: rowNum,
          code: itemCode,
          message: rowErr?.message || 'Database error',
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Import complete: ${added} added, ${updated} updated, ${skipped} skipped${failed > 0 ? `, ${failed} failed` : ''}.`,
      summary: { added, updated, skipped, failed },
      errors: errors.slice(0, 50),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to import stock items' },
      { status: 500 }
    );
  }
}

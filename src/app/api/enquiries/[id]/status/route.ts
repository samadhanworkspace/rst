import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Enquiry } from '@/models/Enquiry';
import { ENQUIRY_STATUSES, isValidEnquiryStatus } from '@/lib/enquiryTypes';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

function parseNullableDate(value: unknown): Date | null | 'invalid' {
  if (value === null || value === '') return null;
  const d = new Date(String(value));
  return isNaN(d.getTime()) ? 'invalid' : d;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid enquiry ID' }, { status: 400 });
    }

    const body = await req.json();
    const {
      status,
      remark,
      quotationNo,
      quotationDate,
      amount,
      nextFollowUpDate,
      poNumber,
      poDate,
      updatedBy,
    } = body;

    if (!isValidEnquiryStatus(status)) {
      return NextResponse.json(
        { success: false, message: `Invalid status. Allowed: ${ENQUIRY_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const trimmedRemark = typeof remark === 'string' ? remark.trim() : '';
    if (!trimmedRemark) {
      return NextResponse.json(
        { success: false, message: 'Remark is required when updating status' },
        { status: 400 }
      );
    }

    const setFields: Record<string, unknown> = {
      status,
      latestRemark: trimmedRemark,
    };

    const historyEntry: Record<string, unknown> = {
      status,
      remark: trimmedRemark,
      updatedBy:
        typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin',
      updatedAt: new Date(),
    };

    if (quotationNo !== undefined) {
      const q = typeof quotationNo === 'string' ? quotationNo.trim() : '';
      setFields.quotationNo = q;
      if (q) historyEntry.quotationNo = q;
    }

    if (quotationDate !== undefined) {
      const parsed = parseNullableDate(quotationDate);
      if (parsed === 'invalid') {
        return NextResponse.json({ success: false, message: 'Invalid quotation date' }, { status: 400 });
      }
      setFields.quotationDate = parsed;
    }

    if (amount !== undefined && amount !== '') {
      const parsedAmount = Math.max(0, Number(amount) || 0);
      setFields.amount = parsedAmount;
      if (parsedAmount > 0) historyEntry.amount = parsedAmount;
    }

    if (nextFollowUpDate !== undefined) {
      const parsed = parseNullableDate(nextFollowUpDate);
      if (parsed === 'invalid') {
        return NextResponse.json({ success: false, message: 'Invalid follow-up date' }, { status: 400 });
      }
      setFields.nextFollowUpDate = parsed;
      if (parsed) historyEntry.nextFollowUpDate = parsed;
    }

    if (poNumber !== undefined) {
      const p = typeof poNumber === 'string' ? poNumber.trim() : '';
      setFields.poNumber = p;
      if (p) historyEntry.poNumber = p;
    }

    if (poDate !== undefined) {
      const parsed = parseNullableDate(poDate);
      if (parsed === 'invalid') {
        return NextResponse.json({ success: false, message: 'Invalid PO date' }, { status: 400 });
      }
      setFields.poDate = parsed;
    }

    const updated = await Enquiry.findByIdAndUpdate(
      id,
      {
        $set: setFields,
        $push: { statusHistory: historyEntry },
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Enquiry not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Enquiry updated successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update enquiry status' },
      { status: 400 }
    );
  }
}

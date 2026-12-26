import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Party } from '@/models/Party';
import { sanitizeContacts } from '@/lib/partyHelpers';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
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

    return NextResponse.json({ success: true, data: party });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching party' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid party ID' }, { status: 400 });
    }

    const body = await req.json();
    const setFields: Record<string, unknown> = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        return NextResponse.json(
          { success: false, message: 'Party name cannot be empty' },
          { status: 400 }
        );
      }
      setFields.name = body.name.trim();
    }

    for (const field of ['address', 'phone', 'email', 'notes'] as const) {
      if (body[field] !== undefined) {
        setFields[field] = typeof body[field] === 'string' ? body[field].trim() : '';
      }
    }

    if (body.gstNo !== undefined) {
      setFields.gstNo = typeof body.gstNo === 'string' ? body.gstNo.trim().toUpperCase() : '';
    }

    if (body.contacts !== undefined) {
      setFields.contacts = sanitizeContacts(body.contacts);
    }

    const updated = await Party.findByIdAndUpdate(
      id,
      { $set: setFields },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Party not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Party updated successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update party' },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid party ID' }, { status: 400 });
    }

    const deleted = await Party.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Party not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Party deleted successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to delete party' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Party } from '@/models/Party';
import { escapeRegex, generatePartyCode, sanitizeContacts } from '@/lib/partyHelpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search');

    const filter: Record<string, unknown> = {};
    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { partyCode: { $regex: q, $options: 'i' } },
        { name: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { gstNo: { $regex: q, $options: 'i' } },
        { address: { $regex: q, $options: 'i' } },
        { 'contacts.department': { $regex: q, $options: 'i' } },
        { 'contacts.contactPerson': { $regex: q, $options: 'i' } },
        { 'contacts.phone': { $regex: q, $options: 'i' } },
      ];
    }

    const parties = await Party.find(filter).sort({ name: 1 }).lean();

    return NextResponse.json({
      success: true,
      count: parties.length,
      data: parties,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching parties' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { name, address, gstNo, phone, email, notes, contacts } = body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json(
        { success: false, message: 'Party name is required' },
        { status: 400 }
      );
    }

    const trimmedName = name.trim();
    const existing = await Party.findOne({
      name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' },
    }).lean();

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: `Party "${existing.name}" already exists (${existing.partyCode}).`,
        },
        { status: 400 }
      );
    }

    const partyCode = await generatePartyCode();
    const sanitizedContacts = sanitizeContacts(contacts);

    const party = await Party.create({
      partyCode,
      name: trimmedName,
      address: typeof address === 'string' ? address.trim() : '',
      gstNo: typeof gstNo === 'string' ? gstNo.trim().toUpperCase() : '',
      phone: typeof phone === 'string' ? phone.trim() : '',
      email: typeof email === 'string' ? email.trim() : '',
      notes: typeof notes === 'string' ? notes.trim() : '',
      contacts: sanitizedContacts,
    });

    return NextResponse.json(
      { success: true, message: 'Party created successfully', data: party },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to create party' },
      { status: 400 }
    );
  }
}

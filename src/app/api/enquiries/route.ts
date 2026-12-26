import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Enquiry } from '@/models/Enquiry';
import { Party } from '@/models/Party';
import { escapeRegex, generatePartyCode } from '@/lib/partyHelpers';
import {
  ENQUIRY_SOURCES,
  ENQUIRY_STATUSES,
  EnquirySource,
  EnquiryStatus,
  IEnquirySummary,
  isValidEnquirySource,
  isValidEnquiryStatus,
} from '@/lib/enquiryTypes';
import { IAssigneeCount } from '@/lib/types';

export const dynamic = 'force-dynamic';

async function generateEnquiryNo(): Promise<string> {
  const existing = await Enquiry.find({}, { enquiryNo: 1 }).lean();
  let maxNumber = 0;
  for (const doc of existing) {
    const match = /^ENQ-(\d+)$/i.exec(doc.enquiryNo || '');
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNumber) maxNumber = num;
    }
  }
  return `ENQ-${String(maxNumber + 1).padStart(3, '0')}`;
}

async function getSummary(baseFilter: Record<string, unknown>): Promise<IEnquirySummary> {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const [statusRows, dueTodayOrOverdue] = await Promise.all([
    Enquiry.aggregate([
      ...(Object.keys(baseFilter).length > 0 ? [{ $match: baseFilter }] : []),
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: { $ifNull: ['$amount', 0] } },
        },
      },
    ]),
    Enquiry.countDocuments({
      ...baseFilter,
      status: { $nin: ['won', 'lost'] },
      nextFollowUpDate: { $lte: endOfToday },
    }),
  ]);

  const summary: IEnquirySummary = {
    total: 0,
    enquiry: 0,
    preparing: 0,
    quoted: 0,
    follow_up: 0,
    won: 0,
    lost: 0,
    pipelineAmount: 0,
    wonAmount: 0,
    dueTodayOrOverdue,
  };

  for (const row of statusRows) {
    const status = row._id;
    if (isValidEnquiryStatus(status)) {
      summary[status] = row.count;
      summary.total += row.count;
      if (status === 'quoted' || status === 'follow_up') {
        summary.pipelineAmount += row.totalAmount || 0;
      } else if (status === 'won') {
        summary.wonAmount += row.totalAmount || 0;
      }
    }
  }

  return summary;
}

async function getAssigneeCounts(): Promise<{ assignees: IAssigneeCount[]; unassignedCount: number }> {
  const rows = await Enquiry.aggregate([
    {
      $group: {
        _id: { $trim: { input: { $ifNull: ['$assignedTo', ''] } } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const assignees: IAssigneeCount[] = [];
  let unassignedCount = 0;

  for (const row of rows) {
    const name = typeof row._id === 'string' ? row._id.trim() : '';
    if (!name) {
      unassignedCount += row.count;
    } else {
      assignees.push({ name, count: row.count });
    }
  }

  return { assignees, unassignedCount };
}

function parseOptionalDate(value: unknown): Date | undefined | 'invalid' {
  if (value === undefined || value === null || value === '') return undefined;
  const d = new Date(String(value));
  return isNaN(d.getTime()) ? 'invalid' : d;
}

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const source = searchParams.get('source');
    const assignedTo = searchParams.get('assignedTo');
    const followUp = searchParams.get('followUp');
    const search = searchParams.get('search');
    const page = searchParams.get('page');
    const limit = searchParams.get('limit');

    const filter: Record<string, unknown> = {};
    const summaryFilter: Record<string, unknown> = {};

    if (assignedTo && assignedTo !== 'all') {
      if (assignedTo === '__unassigned__') {
        const cond = { $in: ['', null] };
        filter.assignedTo = cond;
        summaryFilter.assignedTo = cond;
      } else {
        const trimmed = assignedTo.trim();
        filter.assignedTo = trimmed;
        summaryFilter.assignedTo = trimmed;
      }
    }

    if (status && status !== 'all') {
      if (!isValidEnquiryStatus(status)) {
        return NextResponse.json(
          { success: false, message: `Invalid status. Allowed: ${ENQUIRY_STATUSES.join(', ')}` },
          { status: 400 }
        );
      }
      filter.status = status;
    }

    if (source && source !== 'all') {
      if (!isValidEnquirySource(source)) {
        return NextResponse.json(
          { success: false, message: `Invalid source. Allowed: ${ENQUIRY_SOURCES.join(', ')}` },
          { status: 400 }
        );
      }
      filter.source = source;
    }

    if (followUp === 'due') {
      const endOfToday = new Date();
      endOfToday.setHours(23, 59, 59, 999);
      filter.nextFollowUpDate = { $lte: endOfToday };
      if (!filter.status) {
        filter.status = { $nin: ['won', 'lost'] };
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { enquiryNo: { $regex: q, $options: 'i' } },
        { quotationNo: { $regex: q, $options: 'i' } },
        { poNumber: { $regex: q, $options: 'i' } },
        { customerName: { $regex: q, $options: 'i' } },
        { contactPerson: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { department: { $regex: q, $options: 'i' } },
        { subject: { $regex: q, $options: 'i' } },
        { latestRemark: { $regex: q, $options: 'i' } },
        { assignedTo: { $regex: q, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [items, total, summary, assigneeData] = await Promise.all([
      Enquiry.find(filter).sort({ updatedAt: -1, createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      Enquiry.countDocuments(filter),
      getSummary(summaryFilter),
      getAssigneeCounts(),
    ]);

    return NextResponse.json({
      success: true,
      count: items.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
      summary,
      assignees: assigneeData.assignees,
      unassignedCount: assigneeData.unassignedCount,
      data: items,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching enquiries' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const {
      enquiryDate,
      partyId,
      customerName,
      contactPerson,
      phone,
      department,
      subject,
      source,
      quoteDeadline,
      quotationNo,
      quotationDate,
      amount,
      nextFollowUpDate,
      poNumber,
      poDate,
      assignedTo,
      status,
      remark,
      updatedBy,
      saveToPartyMaster,
    } = body;

    if (!customerName || typeof customerName !== 'string' || !customerName.trim()) {
      return NextResponse.json(
        { success: false, message: 'Customer / Party name is required' },
        { status: 400 }
      );
    }

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return NextResponse.json(
        { success: false, message: 'Subject / requirement is required' },
        { status: 400 }
      );
    }

    const finalSource: EnquirySource = source === undefined ? 'phone' : source;
    if (!isValidEnquirySource(finalSource)) {
      return NextResponse.json(
        { success: false, message: `Invalid source. Allowed: ${ENQUIRY_SOURCES.join(', ')}` },
        { status: 400 }
      );
    }

    const trimmedQuoteNo = typeof quotationNo === 'string' ? quotationNo.trim() : '';
    const defaultStatus: EnquiryStatus = trimmedQuoteNo ? 'quoted' : 'enquiry';
    const finalStatus: EnquiryStatus = status === undefined ? defaultStatus : status;
    if (!isValidEnquiryStatus(finalStatus)) {
      return NextResponse.json(
        { success: false, message: `Invalid status. Allowed: ${ENQUIRY_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const parsedEnquiryDate = parseOptionalDate(enquiryDate);
    const parsedDeadline = parseOptionalDate(quoteDeadline);
    const parsedQuoteDate = parseOptionalDate(quotationDate);
    const parsedFollowUp = parseOptionalDate(nextFollowUpDate);
    const parsedPoDate = parseOptionalDate(poDate);

    if (
      parsedEnquiryDate === 'invalid' ||
      parsedDeadline === 'invalid' ||
      parsedQuoteDate === 'invalid' ||
      parsedFollowUp === 'invalid' ||
      parsedPoDate === 'invalid'
    ) {
      return NextResponse.json(
        { success: false, message: 'One or more date values are invalid' },
        { status: 400 }
      );
    }

    const parsedAmount = amount === '' || amount === undefined || amount === null
      ? 0
      : Math.max(0, Number(amount) || 0);

    const initialRemark =
      typeof remark === 'string' && remark.trim()
        ? remark.trim()
        : trimmedQuoteNo
          ? `Quotation ${trimmedQuoteNo} created`
          : 'Enquiry received';

    const actor =
      typeof updatedBy === 'string' && updatedBy.trim()
        ? updatedBy.trim()
        : typeof assignedTo === 'string' && assignedTo.trim()
          ? assignedTo.trim()
          : 'Admin';

    const enquiryNo = await generateEnquiryNo();

    const trimmedCustomer = customerName.trim();
    const trimmedContact = typeof contactPerson === 'string' ? contactPerson.trim() : '';
    const trimmedPhone = typeof phone === 'string' ? phone.trim() : '';
    const trimmedDept = typeof department === 'string' ? department.trim() : '';
    let resolvedPartyId = typeof partyId === 'string' ? partyId.trim() : '';

    // Auto-create Party in Party Master when requested or if no partyId was linked
    if (saveToPartyMaster && !resolvedPartyId) {
      const existingParty = await Party.findOne({
        name: { $regex: `^${escapeRegex(trimmedCustomer)}$`, $options: 'i' },
      });

      if (existingParty) {
        resolvedPartyId = String(existingParty._id);
        // Append new contact/department if it's genuinely new
        if (trimmedContact || trimmedDept || trimmedPhone) {
          const alreadyHas = existingParty.contacts.some(
            (c) =>
              c.contactPerson.toLowerCase() === trimmedContact.toLowerCase() &&
              c.department.toLowerCase() === trimmedDept.toLowerCase()
          );
          if (!alreadyHas) {
            existingParty.contacts.push({
              department: trimmedDept,
              contactPerson: trimmedContact,
              phone: trimmedPhone,
              email: '',
              isDefault: existingParty.contacts.length === 0,
            } as any);
            await existingParty.save();
          }
        }
      } else {
        const partyCode = await generatePartyCode();
        const newContacts =
          trimmedContact || trimmedDept || trimmedPhone
            ? [
                {
                  department: trimmedDept,
                  contactPerson: trimmedContact,
                  phone: trimmedPhone,
                  email: '',
                  isDefault: true,
                },
              ]
            : [];
        const createdParty = await Party.create({
          partyCode,
          name: trimmedCustomer,
          phone: trimmedPhone,
          contacts: newContacts,
        });
        resolvedPartyId = String(createdParty._id);
      }
    }

    const doc = await Enquiry.create({
      enquiryNo,
      enquiryDate: parsedEnquiryDate || new Date(),
      partyId: resolvedPartyId,
      customerName: trimmedCustomer,
      contactPerson: trimmedContact,
      phone: trimmedPhone,
      department: trimmedDept,
      subject: subject.trim(),
      source: finalSource,
      quoteDeadline: parsedDeadline,
      quotationNo: trimmedQuoteNo,
      quotationDate: parsedQuoteDate,
      amount: parsedAmount,
      nextFollowUpDate: parsedFollowUp,
      poNumber: typeof poNumber === 'string' ? poNumber.trim() : '',
      poDate: parsedPoDate,
      assignedTo: typeof assignedTo === 'string' ? assignedTo.trim() : '',
      status: finalStatus,
      latestRemark: initialRemark,
      statusHistory: [
        {
          status: finalStatus,
          remark: initialRemark,
          quotationNo: trimmedQuoteNo || undefined,
          amount: parsedAmount > 0 ? parsedAmount : undefined,
          nextFollowUpDate: parsedFollowUp,
          poNumber: typeof poNumber === 'string' && poNumber.trim() ? poNumber.trim() : undefined,
          updatedBy: actor,
          updatedAt: new Date(),
        },
      ],
    });

    return NextResponse.json(
      { success: true, message: 'Enquiry created successfully', data: doc },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to create enquiry' },
      { status: 400 }
    );
  }
}

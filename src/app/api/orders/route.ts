import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Order } from '@/models/Order';
import { Party } from '@/models/Party';
import {
  IOrderSummary,
  ORDER_STATUSES,
  OrderStatus,
  isValidOrderStatus,
} from '@/lib/orderTypes';
import { generateOrderNo } from '@/lib/orderHelpers';
import { escapeRegex, generatePartyCode } from '@/lib/partyHelpers';
import { IAssigneeCount } from '@/lib/types';

export const dynamic = 'force-dynamic';

function parseOptionalDate(value: unknown): Date | undefined | 'invalid' {
  if (value === undefined || value === null || value === '') return undefined;
  const d = new Date(String(value));
  return isNaN(d.getTime()) ? 'invalid' : d;
}

async function getSummary(baseFilter: Record<string, unknown>): Promise<IOrderSummary> {
  const pipeline: Record<string, unknown>[] = [];
  if (Object.keys(baseFilter).length > 0) {
    pipeline.push({ $match: baseFilter });
  }
  pipeline.push({ $group: { _id: '$status', count: { $sum: 1 } } });

  const rows = await Order.aggregate(pipeline as any);
  const summary: IOrderSummary = {
    total: 0,
    confirmed: 0,
    processing: 0,
    partially_delivered: 0,
    delivered: 0,
    cancelled: 0,
  };

  for (const row of rows) {
    const status = row._id;
    if (isValidOrderStatus(status)) {
      summary[status] = row.count;
      summary.total += row.count;
    }
  }

  return summary;
}

async function getAssigneeCounts(
  baseFilter: Record<string, unknown>
): Promise<{ assignees: IAssigneeCount[]; unassignedCount: number }> {
  const rows = await Order.aggregate([
    { $match: baseFilter },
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

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const assignedTo = searchParams.get('assignedTo');
    const search = searchParams.get('search');
    const page = searchParams.get('page');
    const limit = searchParams.get('limit');

    // Scope strictly to new Order Tracker documents (leaves legacy RST-SO-* docs untouched in Atlas)
    const trackerScope: Record<string, unknown> = { status: { $in: ORDER_STATUSES } };
    const filter: Record<string, unknown> = { ...trackerScope };
    const summaryFilter: Record<string, unknown> = { ...trackerScope };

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
      if (!isValidOrderStatus(status)) {
        return NextResponse.json(
          { success: false, message: `Invalid status. Allowed: ${ORDER_STATUSES.join(', ')}` },
          { status: 400 }
        );
      }
      filter.status = status;
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { orderNo: { $regex: q, $options: 'i' } },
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

    const [orders, total, summary, assigneeData] = await Promise.all([
      Order.find(filter).sort({ updatedAt: -1, createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      Order.countDocuments(filter),
      getSummary(summaryFilter),
      getAssigneeCounts(trackerScope),
    ]);

    return NextResponse.json({
      success: true,
      count: orders.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
      summary,
      assignees: assigneeData.assignees,
      unassignedCount: assigneeData.unassignedCount,
      data: orders,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching orders' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const {
      orderDate,
      quotationNo,
      poNumber,
      poDate,
      partyId,
      customerName,
      contactPerson,
      phone,
      department,
      subject,
      amount,
      assignedTo,
      expectedDeliveryDate,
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
        { success: false, message: 'Order subject / summary is required' },
        { status: 400 }
      );
    }

    const finalStatus: OrderStatus = status === undefined ? 'confirmed' : status;
    if (!isValidOrderStatus(finalStatus)) {
      return NextResponse.json(
        { success: false, message: `Invalid status. Allowed: ${ORDER_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const parsedOrderDate = parseOptionalDate(orderDate);
    const parsedPoDate = parseOptionalDate(poDate);
    const parsedExpected = parseOptionalDate(expectedDeliveryDate);

    if (
      parsedOrderDate === 'invalid' ||
      parsedPoDate === 'invalid' ||
      parsedExpected === 'invalid'
    ) {
      return NextResponse.json(
        { success: false, message: 'One or more date values are invalid' },
        { status: 400 }
      );
    }

    const trimmedCustomer = customerName.trim();
    const trimmedContact = typeof contactPerson === 'string' ? contactPerson.trim() : '';
    const trimmedPhone = typeof phone === 'string' ? phone.trim() : '';
    const trimmedDept = typeof department === 'string' ? department.trim() : '';
    let resolvedPartyId = typeof partyId === 'string' ? partyId.trim() : '';

    if (saveToPartyMaster && !resolvedPartyId) {
      const existingParty = await Party.findOne({
        name: { $regex: `^${escapeRegex(trimmedCustomer)}$`, $options: 'i' },
      });

      if (existingParty) {
        resolvedPartyId = String(existingParty._id);
      } else {
        const partyCode = await generatePartyCode();
        const createdParty = await Party.create({
          partyCode,
          name: trimmedCustomer,
          phone: trimmedPhone,
          contacts:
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
              : [],
        });
        resolvedPartyId = String(createdParty._id);
      }
    }

    const orderNo = await generateOrderNo();
    const parsedAmount =
      amount === '' || amount === undefined || amount === null
        ? 0
        : Math.max(0, Number(amount) || 0);

    const initialRemark =
      typeof remark === 'string' && remark.trim() ? remark.trim() : 'Order created';
    const actor =
      typeof updatedBy === 'string' && updatedBy.trim()
        ? updatedBy.trim()
        : typeof assignedTo === 'string' && assignedTo.trim()
          ? assignedTo.trim()
          : 'Admin';

    const doc = await Order.create({
      orderNo,
      orderDate: parsedOrderDate || new Date(),
      quotationNo: typeof quotationNo === 'string' ? quotationNo.trim() : '',
      poNumber: typeof poNumber === 'string' ? poNumber.trim() : '',
      poDate: parsedPoDate,
      partyId: resolvedPartyId,
      customerName: trimmedCustomer,
      contactPerson: trimmedContact,
      phone: trimmedPhone,
      department: trimmedDept,
      subject: subject.trim(),
      amount: parsedAmount,
      assignedTo: typeof assignedTo === 'string' ? assignedTo.trim() : '',
      expectedDeliveryDate: parsedExpected,
      status: finalStatus,
      latestRemark: initialRemark,
      statusHistory: [
        {
          status: finalStatus,
          remark: initialRemark,
          updatedBy: actor,
          updatedAt: new Date(),
        },
      ],
    });

    return NextResponse.json(
      { success: true, message: 'Order created successfully', data: doc },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to create order' },
      { status: 400 }
    );
  }
}

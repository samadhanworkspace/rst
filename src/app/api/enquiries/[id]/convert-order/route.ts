import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Enquiry } from '@/models/Enquiry';
import { Order } from '@/models/Order';
import { generateOrderNo } from '@/lib/orderHelpers';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, context: RouteContext) {
  try {
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ success: false, message: 'Invalid enquiry ID' }, { status: 400 });
    }

    const enquiry = await Enquiry.findById(id);
    if (!enquiry) {
      return NextResponse.json({ success: false, message: 'Enquiry not found' }, { status: 404 });
    }

    if (enquiry.orderId) {
      const existingOrder = await Order.findById(enquiry.orderId).lean();
      if (existingOrder) {
        return NextResponse.json(
          {
            success: false,
            message: `Already converted to order ${existingOrder.orderNo}.`,
            data: existingOrder,
          },
          { status: 409 }
        );
      }
    }

    const orderNo = await generateOrderNo();
    const actor = enquiry.assignedTo || 'Admin';
    const initialRemark = enquiry.poNumber
      ? `Converted from ${enquiry.enquiryNo} (PO: ${enquiry.poNumber})`
      : `Converted from ${enquiry.enquiryNo}`;

    const order = await Order.create({
      orderNo,
      orderDate: new Date(),
      enquiryId: String(enquiry._id),
      enquiryNo: enquiry.enquiryNo,
      quotationNo: enquiry.quotationNo || '',
      poNumber: enquiry.poNumber || '',
      poDate: enquiry.poDate,
      partyId: enquiry.partyId || '',
      customerName: enquiry.customerName,
      contactPerson: enquiry.contactPerson || '',
      phone: enquiry.phone || '',
      department: enquiry.department || '',
      subject: enquiry.subject,
      amount: enquiry.amount || 0,
      assignedTo: enquiry.assignedTo || '',
      status: 'confirmed',
      latestRemark: initialRemark,
      statusHistory: [
        {
          status: 'confirmed',
          remark: initialRemark,
          updatedBy: actor,
          updatedAt: new Date(),
        },
      ],
    });

    enquiry.orderId = String(order._id);
    enquiry.orderNo = order.orderNo;
    if (enquiry.status !== 'won') {
      enquiry.status = 'won';
    }
    enquiry.statusHistory.push({
      status: 'won',
      remark: `Converted to Order ${order.orderNo}`,
      updatedBy: actor,
      updatedAt: new Date(),
    } as any);
    await enquiry.save();

    return NextResponse.json(
      {
        success: true,
        message: `Converted to Order ${order.orderNo}`,
        data: order,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to convert enquiry to order' },
      { status: 400 }
    );
  }
}

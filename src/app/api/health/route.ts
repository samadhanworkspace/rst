import { NextResponse } from 'next/server';
import { connectDB, getDBStatus } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    return NextResponse.json({
      status: 'ok',
      service: 'To-Do Manager API',
      timestamp: new Date().toISOString(),
      database: getDBStatus(),
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        status: 'error',
        service: 'To-Do Manager API',
        timestamp: new Date().toISOString(),
        message: error?.message || 'Database connection failed',
        database: getDBStatus(),
      },
      { status: 500 }
    );
  }
}

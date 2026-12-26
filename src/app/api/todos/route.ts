import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Todo } from '@/models/Todo';
import {
  IAssigneeCount,
  ITodoSummary,
  TODO_PRIORITIES,
  TODO_STATUSES,
  TodoPriority,
  TodoStatus,
  isValidPriority,
  isValidStatus,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

async function generateTodoNo(): Promise<string> {
  const existing = await Todo.find({}, { todoNo: 1 }).lean();
  let maxNumber = 0;
  for (const doc of existing) {
    const match = /^TD-(\d+)$/i.exec(doc.todoNo || '');
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNumber) maxNumber = num;
    }
  }
  return `TD-${String(maxNumber + 1).padStart(3, '0')}`;
}

async function getSummaryCounts(matchFilter: Record<string, unknown> = {}): Promise<ITodoSummary> {
  const pipeline: Record<string, unknown>[] = [];
  if (Object.keys(matchFilter).length > 0) {
    pipeline.push({ $match: matchFilter });
  }
  pipeline.push({ $group: { _id: '$status', count: { $sum: 1 } } });

  const rows = await Todo.aggregate(pipeline as any);

  const summary: ITodoSummary = {
    total: 0,
    pending: 0,
    in_progress: 0,
    on_hold: 0,
    completed: 0,
  };

  for (const row of rows) {
    const status = row._id;
    if (isValidStatus(status)) {
      summary[status] = row.count;
      summary.total += row.count;
    }
  }

  return summary;
}

async function getAssigneeCounts(
  baseFilter: Record<string, unknown>
): Promise<{ assignees: IAssigneeCount[]; unassignedCount: number }> {
  const rows = await Todo.aggregate([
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
    const priority = searchParams.get('priority');
    const assignedTo = searchParams.get('assignedTo');
    const archivedParam = searchParams.get('archived');
    const search = searchParams.get('search');
    const page = searchParams.get('page');
    const limit = searchParams.get('limit');

    const showArchived = archivedParam === 'true';
    const archiveScopeFilter: Record<string, unknown> = showArchived
      ? { isArchived: true }
      : { isArchived: { $ne: true } };

    const filter: Record<string, unknown> = { ...archiveScopeFilter };
    const summaryFilter: Record<string, unknown> = { ...archiveScopeFilter };

    if (assignedTo && assignedTo !== 'all') {
      if (assignedTo === '__unassigned__') {
        const unassignedCond = { $in: ['', null] };
        filter.assignedTo = unassignedCond;
        summaryFilter.assignedTo = unassignedCond;
      } else {
        const trimmedAssignee = assignedTo.trim();
        filter.assignedTo = trimmedAssignee;
        summaryFilter.assignedTo = trimmedAssignee;
      }
    }

    if (status && status !== 'all') {
      if (!isValidStatus(status)) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid status. Allowed values: ${TODO_STATUSES.join(', ')}`,
          },
          { status: 400 }
        );
      }
      filter.status = status;
    }

    if (priority && priority !== 'all') {
      if (!isValidPriority(priority)) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid priority. Allowed values: ${TODO_PRIORITIES.join(', ')}`,
          },
          { status: 400 }
        );
      }
      filter.priority = priority;
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { todoNo: { $regex: q, $options: 'i' } },
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { latestRemark: { $regex: q, $options: 'i' } },
        { assignedTo: { $regex: q, $options: 'i' } },
        { relatedRef: { $regex: q, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 100));
    const skip = (pageNum - 1) * limitNum;

    const [todos, filteredCount, summary, assigneeData, activeCount, archivedCount] =
      await Promise.all([
        Todo.find(filter).sort({ updatedAt: -1, createdAt: -1 }).skip(skip).limit(limitNum).lean(),
        Todo.countDocuments(filter),
        getSummaryCounts(summaryFilter),
        getAssigneeCounts(archiveScopeFilter),
        Todo.countDocuments({ isArchived: { $ne: true } }),
        Todo.countDocuments({ isArchived: true }),
      ]);

    return NextResponse.json({
      success: true,
      count: todos.length,
      total: filteredCount,
      page: pageNum,
      limit: limitNum,
      summary,
      activeCount,
      archivedCount,
      assignees: assigneeData.assignees,
      unassignedCount: assigneeData.unassignedCount,
      data: todos,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Error fetching to-do tasks' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const {
      title,
      description,
      priority,
      status,
      remark,
      assignedTo,
      relatedRef,
      dueDate,
      updatedBy,
    } = body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      return NextResponse.json(
        { success: false, message: 'Task title is required' },
        { status: 400 }
      );
    }

    const finalStatus: TodoStatus = status === undefined ? 'pending' : status;
    if (!isValidStatus(finalStatus)) {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid status. Allowed values: ${TODO_STATUSES.join(', ')}`,
        },
        { status: 400 }
      );
    }

    const finalPriority: TodoPriority = priority === undefined ? 'medium' : priority;
    if (!isValidPriority(finalPriority)) {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid priority. Allowed values: ${TODO_PRIORITIES.join(', ')}`,
        },
        { status: 400 }
      );
    }

    const initialRemark =
      typeof remark === 'string' && remark.trim() ? remark.trim() : 'Task created';
    const actor =
      typeof updatedBy === 'string' && updatedBy.trim() ? updatedBy.trim() : 'Admin';

    let parsedDueDate: Date | undefined;
    if (dueDate) {
      const d = new Date(dueDate);
      if (isNaN(d.getTime())) {
        return NextResponse.json(
          { success: false, message: 'Invalid due date' },
          { status: 400 }
        );
      }
      parsedDueDate = d;
    }

    const todoNo = await generateTodoNo();

    const todo = await Todo.create({
      todoNo,
      title: title.trim(),
      description: typeof description === 'string' ? description.trim() : '',
      priority: finalPriority,
      status: finalStatus,
      latestRemark: initialRemark,
      assignedTo: typeof assignedTo === 'string' ? assignedTo.trim() : '',
      relatedRef: typeof relatedRef === 'string' ? relatedRef.trim() : '',
      dueDate: parsedDueDate,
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
      { success: true, message: 'Task created successfully', data: todo },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to create task' },
      { status: 400 }
    );
  }
}

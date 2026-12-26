export type TodoStatus = 'pending' | 'in_progress' | 'on_hold' | 'completed';

export type TodoPriority = 'low' | 'medium' | 'high';

export const TODO_STATUSES: TodoStatus[] = [
  'pending',
  'in_progress',
  'on_hold',
  'completed',
];

export const TODO_PRIORITIES: TodoPriority[] = ['low', 'medium', 'high'];

export const TODO_STATUS_LABELS: Record<TodoStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  on_hold: 'On Hold',
  completed: 'Completed',
};

export const TODO_PRIORITY_LABELS: Record<TodoPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export interface ITodoStatusHistory {
  _id?: string;
  status: TodoStatus;
  remark: string;
  updatedBy?: string;
  updatedAt: string | Date;
}

export interface ITodo {
  _id?: string;
  todoNo: string;
  title: string;
  description?: string;
  priority: TodoPriority;
  status: TodoStatus;
  latestRemark?: string;
  assignedTo?: string;
  relatedRef?: string;
  dueDate?: string | Date;
  isArchived?: boolean;
  archivedAt?: string | Date;
  archivedBy?: string;
  statusHistory: ITodoStatusHistory[];
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface ITodoSummary {
  total: number;
  pending: number;
  in_progress: number;
  on_hold: number;
  completed: number;
}

export interface IAssigneeCount {
  name: string;
  count: number;
}

export const DEFAULT_EMPLOYEES = [
  'Raushan Narayan',
  'Praveen Kumar',
  'Md Sahab',
  'Kunjan Jaiswal',
  'Vikram Jha',
  'Vinay Jee',
  'Niraj Kumar',
  'Ramnish Jha',
  'Avisham Kumar',
  'Om Bharti',
] as const;

export const isValidStatus = (value: unknown): value is TodoStatus =>
  typeof value === 'string' && TODO_STATUSES.includes(value as TodoStatus);

export const isValidPriority = (value: unknown): value is TodoPriority =>
  typeof value === 'string' && TODO_PRIORITIES.includes(value as TodoPriority);

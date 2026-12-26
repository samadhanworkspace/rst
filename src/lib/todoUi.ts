import type { ElementType } from 'react';
import { Clock, CheckCircle2, PauseCircle, PlayCircle } from 'lucide-react';
import { TodoPriority, TodoStatus } from '@/lib/types';

export const STATUS_BADGE_STYLES: Record<TodoStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  on_hold: 'bg-purple-50 text-purple-700 border-purple-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const PRIORITY_BADGE_STYLES: Record<TodoPriority, string> = {
  low: 'bg-slate-100 text-slate-600 border-slate-200',
  medium: 'bg-sky-50 text-sky-700 border-sky-200',
  high: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const STATUS_ICONS: Record<TodoStatus, ElementType> = {
  pending: Clock,
  in_progress: PlayCircle,
  on_hold: PauseCircle,
  completed: CheckCircle2,
};

export function formatDateTime(value?: string | Date) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(value?: string | Date) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function toInputDate(value?: string | Date) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

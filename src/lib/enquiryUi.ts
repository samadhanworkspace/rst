import type { ElementType } from 'react';
import {
  Inbox,
  FileEdit,
  Send,
  PhoneCall,
  Trophy,
  XCircle,
} from 'lucide-react';
import { EnquiryStatus } from '@/lib/enquiryTypes';

export const ENQUIRY_STATUS_BADGE_STYLES: Record<EnquiryStatus, string> = {
  enquiry: 'bg-slate-100 text-slate-700 border-slate-200',
  preparing: 'bg-amber-50 text-amber-700 border-amber-200',
  quoted: 'bg-blue-50 text-blue-700 border-blue-200',
  follow_up: 'bg-purple-50 text-purple-700 border-purple-200',
  won: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  lost: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const ENQUIRY_STATUS_ICONS: Record<EnquiryStatus, ElementType> = {
  enquiry: Inbox,
  preparing: FileEdit,
  quoted: Send,
  follow_up: PhoneCall,
  won: Trophy,
  lost: XCircle,
};

export function formatINR(amount?: number): string {
  if (amount === undefined || amount === null || isNaN(amount) || amount === 0) return '-';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isFollowUpDue(dateValue?: string | Date, status?: EnquiryStatus): boolean {
  if (!dateValue) return false;
  if (status === 'won' || status === 'lost') return false;
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return false;
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return d.getTime() <= endOfToday.getTime();
}

export function isFollowUpOverdue(dateValue?: string | Date, status?: EnquiryStatus): boolean {
  if (!dateValue) return false;
  if (status === 'won' || status === 'lost') return false;
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return false;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return d.getTime() < startOfToday.getTime();
}

export type EnquiryStatus =
  | 'enquiry'
  | 'preparing'
  | 'quoted'
  | 'follow_up'
  | 'won'
  | 'lost';

export const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'enquiry',
  'preparing',
  'quoted',
  'follow_up',
  'won',
  'lost',
];

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  enquiry: 'Enquiry',
  preparing: 'Preparing',
  quoted: 'Quoted',
  follow_up: 'Follow-Up',
  won: 'Won (PO)',
  lost: 'Lost / Regret',
};

export type EnquirySource =
  | 'phone'
  | 'whatsapp'
  | 'email'
  | 'portal'
  | 'visit'
  | 'other';

export const ENQUIRY_SOURCES: EnquirySource[] = [
  'phone',
  'whatsapp',
  'email',
  'portal',
  'visit',
  'other',
];

export const ENQUIRY_SOURCE_LABELS: Record<EnquirySource, string> = {
  phone: 'Phone',
  whatsapp: 'WhatsApp',
  email: 'Email',
  portal: 'GeM / Portal',
  visit: 'Direct Visit',
  other: 'Other',
};

export interface IEnquiryHistory {
  _id?: string;
  status: EnquiryStatus;
  remark: string;
  quotationNo?: string;
  amount?: number;
  nextFollowUpDate?: string | Date;
  poNumber?: string;
  updatedBy?: string;
  updatedAt: string | Date;
}

export interface IEnquiry {
  _id?: string;
  enquiryNo: string;
  enquiryDate: string | Date;
  partyId?: string;
  customerName: string;
  contactPerson?: string;
  phone?: string;
  department?: string;
  subject: string;
  source: EnquirySource;
  quoteDeadline?: string | Date;

  // Quotation stage fields
  quotationNo?: string;
  quotationDate?: string | Date;
  amount?: number;

  // Follow-up stage
  nextFollowUpDate?: string | Date;

  // Won stage
  poNumber?: string;
  poDate?: string | Date;

  // Converted Order link
  orderId?: string;
  orderNo?: string;

  assignedTo?: string;
  status: EnquiryStatus;
  latestRemark?: string;
  statusHistory: IEnquiryHistory[];
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface IEnquirySummary {
  total: number;
  enquiry: number;
  preparing: number;
  quoted: number;
  follow_up: number;
  won: number;
  lost: number;
  pipelineAmount: number;
  wonAmount: number;
  dueTodayOrOverdue: number;
}

export const isValidEnquiryStatus = (value: unknown): value is EnquiryStatus =>
  typeof value === 'string' && ENQUIRY_STATUSES.includes(value as EnquiryStatus);

export const isValidEnquirySource = (value: unknown): value is EnquirySource =>
  typeof value === 'string' && ENQUIRY_SOURCES.includes(value as EnquirySource);

'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  Calendar,
  History,
  Edit2,
  Trash2,
  MessageSquarePlus,
  X,
  IndianRupee,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Building2,
  FileText,
  ShoppingBag,
  MoreVertical,
} from 'lucide-react';
import {
  ENQUIRY_SOURCES,
  ENQUIRY_SOURCE_LABELS,
  ENQUIRY_STATUSES,
  ENQUIRY_STATUS_LABELS,
  EnquirySource,
  EnquiryStatus,
  IEnquiry,
  IEnquirySummary,
} from '@/lib/enquiryTypes';
import {
  ENQUIRY_STATUS_BADGE_STYLES,
  ENQUIRY_STATUS_ICONS,
  formatINR,
  isFollowUpDue,
  isFollowUpOverdue,
} from '@/lib/enquiryUi';
import { DEFAULT_EMPLOYEES, IAssigneeCount } from '@/lib/types';
import { IParty, IPartyContact } from '@/lib/partyTypes';
import { formatDateOnly, formatDateTime, toInputDate } from '@/lib/todoUi';
import { API_BASE_URL, fetchEnquiries, fetchParties } from '@/lib/api';

const PAGE_SIZE = 50;

const EMPTY_SUMMARY: IEnquirySummary = {
  total: 0,
  enquiry: 0,
  preparing: 0,
  quoted: 0,
  follow_up: 0,
  won: 0,
  lost: 0,
  pipelineAmount: 0,
  wonAmount: 0,
  dueTodayOrOverdue: 0,
};

function todayInputDate() {
  return new Date().toISOString().split('T')[0];
}

function getEnquiryDaysGap(item: Pick<IEnquiry, 'enquiryDate' | 'quotationDate' | 'status'>): {
  days: number;
  label: string;
  refLabel: string;
  refDate: string | Date;
} | null {
  const useQuoteDate =
    (item.status === 'quoted' || item.status === 'follow_up') && Boolean(item.quotationDate);
  const refDate = useQuoteDate ? item.quotationDate : item.enquiryDate;
  if (!refDate) return null;
  const d = new Date(refDate);
  if (isNaN(d.getTime())) return null;
  const startOfRef = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((startOfToday.getTime() - startOfRef.getTime()) / (1000 * 60 * 60 * 24));
  return {
    days: Math.max(0, diffDays),
    label: diffDays <= 0 ? 'Today' : `${diffDays}d`,
    refLabel: useQuoteDate ? 'QT' : 'ENQ',
    refDate,
  };
}

function getAgeBadgeClass(days: number, status: EnquiryStatus): string {
  if (status === 'won' || status === 'lost') {
    return 'bg-slate-100 text-slate-500 border-slate-200';
  }
  if (days >= 15) return 'bg-rose-50 text-rose-700 border-rose-200';
  if (days >= 7) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-blue-50 text-blue-700 border-blue-200';
}

export default function EnquiriesPage() {
  const [items, setItems] = useState<IEnquiry[]>([]);
  const [summary, setSummary] = useState<IEnquirySummary>(EMPTY_SUMMARY);
  const [assignees, setAssignees] = useState<IAssigneeCount[]>([]);
  const [unassignedCount, setUnassignedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [assigneeTab, setAssigneeTab] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [dueOnly, setDueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Add / Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingItem, setEditingItem] = useState<IEnquiry | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [customAssigneeMode, setCustomAssigneeMode] = useState(false);
  const [customAssigneeName, setCustomAssigneeName] = useState('');
  // Party Master list for Enquiry picker
  const [parties, setParties] = useState<IParty[]>([]);
  const [partySelectMode, setPartySelectMode] = useState<'existing' | 'new'>('new');
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [selectedContactIdx, setSelectedContactIdx] = useState<string>('');
  const [saveToPartyMaster, setSaveToPartyMaster] = useState(true);

  const [formData, setFormData] = useState({
    enquiryDate: todayInputDate(),
    partyId: '',
    customerName: '',
    contactPerson: '',
    phone: '',
    department: '',
    subject: '',
    source: 'phone' as EnquirySource,
    quoteDeadline: '',
    quotationNo: '',
    quotationDate: '',
    amount: '',
    nextFollowUpDate: '',
    poNumber: '',
    poDate: '',
    assignedTo: '',
    status: 'enquiry' as EnquiryStatus,
    remark: '',
  });

  // Stage / Follow-up Update modal
  const [statusItem, setStatusItem] = useState<IEnquiry | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusForm, setStatusForm] = useState({
    status: 'quoted' as EnquiryStatus,
    quotationNo: '',
    quotationDate: '',
    amount: '',
    nextFollowUpDate: '',
    poNumber: '',
    poDate: '',
    remark: '',
    updatedBy: 'Admin',
  });

  // Details modal
  const [detailItem, setDetailItem] = useState<IEnquiry | null>(null);

  // Three-dot action menu (fixed position to avoid table overflow clipping)
  const [actionMenu, setActionMenu] = useState<{
    item: IEnquiry;
    top: number;
    left: number;
  } | null>(null);

  useEffect(() => {
    if (!actionMenu) return;
    const close = () => setActionMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [actionMenu]);

  const handleOpenActionMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    item: IEnquiry
  ) => {
    e.stopPropagation();
    if (actionMenu?.item._id === item._id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 168;
    const menuHeight = item.status === 'won' ? 148 : 112;
    const openUp = window.innerHeight - rect.bottom < menuHeight + 12;
    setActionMenu({
      item,
      top: openUp ? Math.max(8, rect.top - menuHeight - 4) : rect.bottom + 4,
      left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)),
    });
  };

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const loadEnquiries = useCallback(async () => {
    setLoading(true);
    const res = await fetchEnquiries({
      status: statusFilter,
      source: sourceFilter,
      assignedTo: assigneeTab,
      followUp: dueOnly ? 'due' : 'all',
      search,
      page,
      limit: PAGE_SIZE,
    });
    if (res?.success) {
      const nextTotalPages = Math.max(1, res.totalPages || 1);
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
        return;
      }
      setItems(res.data || []);
      setSummary(res.summary || EMPTY_SUMMARY);
      setAssignees(res.assignees || []);
      setUnassignedCount(res.unassignedCount || 0);
      setTotal(res.total ?? 0);
      setTotalPages(nextTotalPages);
    } else {
      showNotice('error', 'Failed to load enquiries from database.');
    }
    setLoading(false);
  }, [statusFilter, sourceFilter, assigneeTab, dueOnly, search, page]);

  const loadPartiesList = useCallback(async () => {
    const res = await fetchParties();
    if (res?.success) {
      setParties(res.data || []);
    }
  }, []);

  useEffect(() => {
    loadPartiesList();
  }, [loadPartiesList]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEnquiries();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadEnquiries]);

  const applyPartyContact = (contact?: IPartyContact, fallbackPhone = '') => {
    setFormData((prev) => ({
      ...prev,
      department: contact?.department || '',
      contactPerson: contact?.contactPerson || '',
      phone: contact?.phone || fallbackPhone || '',
    }));
  };

  const handleSelectParty = (val: string) => {
    if (val === '__new__') {
      setPartySelectMode('new');
      setSelectedPartyId('');
      setSelectedContactIdx('');
      setSaveToPartyMaster(true);
      setFormData((prev) => ({
        ...prev,
        partyId: '',
        customerName: '',
        department: '',
        contactPerson: '',
        phone: '',
      }));
      return;
    }

    if (!val) {
      setPartySelectMode('new');
      setSelectedPartyId('');
      setSelectedContactIdx('');
      setFormData((prev) => ({ ...prev, partyId: '' }));
      return;
    }

    const party = parties.find((p) => p._id === val);
    if (!party) return;

    setPartySelectMode('existing');
    setSelectedPartyId(val);
    setSaveToPartyMaster(true);

    const contacts = party.contacts || [];
    const defaultIdx = contacts.findIndex((c) => c.isDefault);
    const chosenIdx = defaultIdx >= 0 ? defaultIdx : contacts.length > 0 ? 0 : -1;

    setFormData((prev) => ({
      ...prev,
      partyId: val,
      customerName: party.name,
    }));

    if (chosenIdx >= 0) {
      setSelectedContactIdx(String(chosenIdx));
      applyPartyContact(contacts[chosenIdx], party.phone || '');
    } else {
      setSelectedContactIdx('__custom__');
      applyPartyContact(undefined, party.phone || '');
    }
  };

  const handleOpenAddModal = () => {
    setEditingItem(null);
    loadPartiesList();
    const preselectedAssignee =
      assigneeTab !== 'all' && assigneeTab !== '__unassigned__' ? assigneeTab : '';
    setCustomAssigneeMode(false);
    setCustomAssigneeName('');
    setPartySelectMode('new');
    setSelectedPartyId('');
    setSelectedContactIdx('');
    setSaveToPartyMaster(true);
    setFormData({
      enquiryDate: todayInputDate(),
      partyId: '',
      customerName: '',
      contactPerson: '',
      phone: '',
      department: '',
      subject: '',
      source: 'phone',
      quoteDeadline: '',
      quotationNo: '',
      quotationDate: '',
      amount: '',
      nextFollowUpDate: '',
      poNumber: '',
      poDate: '',
      assignedTo: preselectedAssignee,
      status: 'enquiry',
      remark: '',
    });
    setShowFormModal(true);
  };

  const handleOpenEditModal = (item: IEnquiry) => {
    setEditingItem(item);
    loadPartiesList();
    setCustomAssigneeMode(false);
    setCustomAssigneeName('');
    const matchedParty =
      (item.partyId && parties.find((p) => p._id === item.partyId)) ||
      parties.find((p) => p.name.toLowerCase() === item.customerName.toLowerCase());

    if (matchedParty?._id) {
      setPartySelectMode('existing');
      setSelectedPartyId(matchedParty._id);
      const matchContactIdx = (matchedParty.contacts || []).findIndex(
        (c) =>
          c.contactPerson.toLowerCase() === (item.contactPerson || '').toLowerCase() &&
          c.department.toLowerCase() === (item.department || '').toLowerCase()
      );
      setSelectedContactIdx(matchContactIdx >= 0 ? String(matchContactIdx) : '__custom__');
    } else {
      setPartySelectMode('new');
      setSelectedPartyId('');
      setSelectedContactIdx('');
    }
    setSaveToPartyMaster(false);
    setFormData({
      enquiryDate: toInputDate(item.enquiryDate) || todayInputDate(),
      partyId: matchedParty?._id || item.partyId || '',
      customerName: item.customerName,
      contactPerson: item.contactPerson || '',
      phone: item.phone || '',
      department: item.department || '',
      subject: item.subject,
      source: item.source,
      quoteDeadline: toInputDate(item.quoteDeadline),
      quotationNo: item.quotationNo || '',
      quotationDate: toInputDate(item.quotationDate),
      amount: item.amount && item.amount > 0 ? String(item.amount) : '',
      nextFollowUpDate: toInputDate(item.nextFollowUpDate),
      poNumber: item.poNumber || '',
      poDate: toInputDate(item.poDate),
      assignedTo: item.assignedTo || '',
      status: item.status,
      remark: '',
    });
    setShowFormModal(true);
  };

  const handleSaveEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerName.trim() || !formData.subject.trim()) {
      showNotice('error', 'Customer name and subject are required.');
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = Boolean(editingItem?._id);
      const url = isEdit
        ? `${API_BASE_URL}/enquiries/${editingItem!._id}`
        : `${API_BASE_URL}/enquiries`;
      const method = isEdit ? 'PUT' : 'POST';

      const resolvedAssignedTo = customAssigneeMode
        ? customAssigneeName.trim()
        : formData.assignedTo.trim();

      const payload: Record<string, unknown> = {
        enquiryDate: formData.enquiryDate || todayInputDate(),
        partyId: formData.partyId || '',
        customerName: formData.customerName.trim(),
        contactPerson: formData.contactPerson.trim(),
        phone: formData.phone.trim(),
        department: formData.department.trim(),
        subject: formData.subject.trim(),
        source: formData.source,
        quoteDeadline: formData.quoteDeadline || null,
        quotationNo: formData.quotationNo.trim(),
        quotationDate: formData.quotationDate || null,
        amount: formData.amount ? Number(formData.amount) : 0,
        nextFollowUpDate: formData.nextFollowUpDate || null,
        poNumber: formData.poNumber.trim(),
        poDate: formData.poDate || null,
        assignedTo: resolvedAssignedTo,
        updatedBy: resolvedAssignedTo || 'Admin',
        saveToPartyMaster: !isEdit && partySelectMode === 'new' && saveToPartyMaster,
      };

      if (!isEdit) {
        payload.status = formData.status;
      }
      if (formData.remark.trim()) {
        payload.remark = formData.remark.trim();
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to save enquiry.');
        return;
      }

      setShowFormModal(false);
      setCustomAssigneeMode(false);
      setCustomAssigneeName('');
      showNotice(
        'success',
        isEdit ? `Updated ${editingItem!.enquiryNo}.` : `Created ${data.data?.enquiryNo || 'enquiry'}.`
      );
      await Promise.all([loadEnquiries(), loadPartiesList()]);
    } catch {
      showNotice('error', 'Network error while saving enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenStatusModal = (item: IEnquiry) => {
    setStatusItem(item);
    const nextStage: EnquiryStatus =
      item.status === 'enquiry'
        ? 'preparing'
        : item.status === 'preparing'
          ? 'quoted'
          : item.status === 'quoted'
            ? 'follow_up'
            : item.status;

    setStatusForm({
      status: nextStage,
      quotationNo: item.quotationNo || '',
      quotationDate: toInputDate(item.quotationDate) || (nextStage === 'quoted' ? todayInputDate() : ''),
      amount: item.amount && item.amount > 0 ? String(item.amount) : '',
      nextFollowUpDate: toInputDate(item.nextFollowUpDate),
      poNumber: item.poNumber || '',
      poDate: toInputDate(item.poDate),
      remark: '',
      updatedBy: item.assignedTo || 'Admin',
    });
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusItem?._id) return;
    if (!statusForm.remark.trim()) {
      showNotice('error', 'Please enter a remark for this update.');
      return;
    }

    try {
      setUpdatingStatus(true);
      const res = await fetch(`${API_BASE_URL}/enquiries/${statusItem._id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: statusForm.status,
          quotationNo: statusForm.quotationNo.trim(),
          quotationDate: statusForm.quotationDate || null,
          amount: statusForm.amount === '' ? undefined : Number(statusForm.amount),
          nextFollowUpDate: statusForm.nextFollowUpDate || null,
          poNumber: statusForm.poNumber.trim(),
          poDate: statusForm.poDate || null,
          remark: statusForm.remark.trim(),
          updatedBy: statusForm.updatedBy.trim() || 'Admin',
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to update stage.');
        return;
      }

      setStatusItem(null);
      showNotice('success', `Updated ${statusItem.enquiryNo} to ${ENQUIRY_STATUS_LABELS[statusForm.status]}.`);
      await loadEnquiries();
    } catch {
      showNotice('error', 'Network error while updating stage.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConvertToOrder = async (item: IEnquiry) => {
    if (!item._id) return;
    if (item.orderNo) {
      showNotice('success', `Already converted to ${item.orderNo}.`);
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/enquiries/${item._id}/convert-order`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to convert enquiry to order.');
        return;
      }
      if (detailItem?._id === item._id) setDetailItem(null);
      showNotice('success', `Converted ${item.enquiryNo} → Order ${data.data?.orderNo}!`);
      await loadEnquiries();
    } catch {
      showNotice('error', 'Network error while converting to order.');
    }
  };

  const handleDelete = async (item: IEnquiry) => {
    if (!item._id) return;
    const confirmed = window.confirm(`Delete "${item.enquiryNo}: ${item.customerName}"?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`${API_BASE_URL}/enquiries/${item._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to delete enquiry.');
        return;
      }
      if (detailItem?._id === item._id) setDetailItem(null);
      showNotice('success', `Deleted ${item.enquiryNo}.`);
      await loadEnquiries();
    } catch {
      showNotice('error', 'Network error while deleting enquiry.');
    }
  };

  const totalAllEmployeesCount =
    assignees.reduce((acc, item) => acc + item.count, 0) + unassignedCount;

  const assigneeCountMap = new Map<string, number>();
  for (const item of assignees) {
    assigneeCountMap.set(item.name, item.count);
  }

  const extraEmployees = assignees
    .map((a) => a.name)
    .filter((name) => !DEFAULT_EMPLOYEES.includes(name as (typeof DEFAULT_EMPLOYEES)[number]))
    .sort((a, b) => a.localeCompare(b));

  const employeeTabs: IAssigneeCount[] = [
    ...DEFAULT_EMPLOYEES.map((name) => ({ name, count: assigneeCountMap.get(name) || 0 })),
    ...extraEmployees.map((name) => ({ name, count: assigneeCountMap.get(name) || 0 })),
  ];

  const employeeOptions = Array.from(
    new Set([
      ...DEFAULT_EMPLOYEES,
      ...extraEmployees,
      ...(formData.assignedTo.trim() ? [formData.assignedTo.trim()] : []),
    ])
  );

  const stageCards: { key: string; label: string; count: number; color: string }[] = [
    { key: 'all', label: 'All', count: summary.total, color: 'text-slate-700' },
    { key: 'enquiry', label: 'Enquiry', count: summary.enquiry, color: 'text-slate-700' },
    { key: 'preparing', label: 'Preparing', count: summary.preparing, color: 'text-amber-600' },
    { key: 'quoted', label: 'Quoted', count: summary.quoted, color: 'text-blue-600' },
    { key: 'follow_up', label: 'Follow-Up', count: summary.follow_up, color: 'text-purple-600' },
    { key: 'won', label: 'Won (PO)', count: summary.won, color: 'text-emerald-600' },
    { key: 'lost', label: 'Lost', count: summary.lost, color: 'text-rose-600' },
  ];

  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(page * PAGE_SIZE, total);
  const showQuoteFields =
    statusForm.status === 'quoted' ||
    statusForm.status === 'follow_up' ||
    statusForm.status === 'won';
  const showPoFields = statusForm.status === 'won';

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5 truncate">
            <FileSpreadsheet className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 shrink-0" />
            <span>Enquiry &amp; Quotation Tracker</span>
          </h1>
          <div className="hidden lg:flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <IndianRupee className="h-3 w-3" />
              Pipeline: {summary.pipelineAmount > 0 ? formatINR(summary.pipelineAmount) : '₹0'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Won: {summary.wonAmount > 0 ? formatINR(summary.wonAmount) : '₹0'}
            </span>
          </div>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium shadow-sm transition-colors shrink-0"
        >
          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          New Enquiry
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            {feedback.message}
          </span>
          <button onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Employee Tabs */}
      <div className="bg-white border border-slate-200 rounded-lg p-1.5 flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            setAssigneeTab('all');
            setPage(1);
          }}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
            assigneeTab === 'all'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <User className="h-3 w-3" />
          All
          <span
            className={`px-1.5 rounded-full text-[10px] leading-4 ${
              assigneeTab === 'all' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {totalAllEmployeesCount}
          </span>
        </button>

        {employeeTabs.map((emp) => {
          const isActive = assigneeTab === emp.name;
          return (
            <button
              key={emp.name}
              type="button"
              onClick={() => {
                setAssigneeTab(emp.name);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{emp.name}</span>
              <span
                className={`px-1.5 rounded-full text-[10px] leading-4 ${
                  isActive ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {emp.count}
              </span>
            </button>
          );
        })}

        {unassignedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setAssigneeTab('__unassigned__');
              setPage(1);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
              assigneeTab === '__unassigned__'
                ? 'bg-slate-700 text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            <span>Unassigned</span>
            <span
              className={`px-1.5 rounded-full text-[10px] leading-4 ${
                assigneeTab === '__unassigned__'
                  ? 'bg-slate-600 text-white'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {unassignedCount}
            </span>
          </button>
        )}
      </div>

      {/* Compact Stage KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {stageCards.map((card) => {
          const active = statusFilter === card.key;
          return (
            <button
              key={card.key}
              onClick={() => {
                setStatusFilter(card.key);
                setPage(1);
              }}
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg border transition-all bg-white ${
                active
                  ? 'border-blue-500 ring-1 ring-blue-200 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <span className="text-[11px] font-medium text-slate-600 truncate">{card.label}</span>
              <span className={`text-base font-bold leading-none ${card.color}`}>{card.count}</span>
            </button>
          );
        })}
      </div>

      {/* Mobile / Tablet Pipeline Totals */}
      <div className="flex lg:hidden items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold bg-blue-50 text-blue-700 border border-blue-200">
          Pipeline: {summary.pipelineAmount > 0 ? formatINR(summary.pipelineAmount) : '₹0'}
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Won: {summary.wonAmount > 0 ? formatINR(summary.wonAmount) : '₹0'}
        </span>
      </div>

      {/* Compact Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ENQ/QT/PO no, customer, phone, subject, remark..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDueOnly((v) => !v);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
              dueOnly
                ? 'bg-rose-50 text-rose-700 border-rose-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            Due Follow-Up
            {summary.dueTodayOrOverdue > 0 && (
              <span className="px-1.5 rounded-full text-[10px] leading-4 bg-rose-600 text-white">
                {summary.dueTodayOrOverdue}
              </span>
            )}
          </button>

          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Sources</option>
            {ENQUIRY_SOURCES.map((s) => (
              <option key={s} value={s}>
                {ENQUIRY_SOURCE_LABELS[s]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Stages</option>
            {ENQUIRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ENQUIRY_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* List Container */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Loading enquiries...
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-12 px-4">
            <FileSpreadsheet className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-xs font-semibold text-slate-800">No enquiries found</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Add an enquiry to track it through quotation, follow-up, and PO.
            </p>
            <button
              onClick={handleOpenAddModal}
              className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              New Enquiry
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">ENQ / QT</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Days</th>
                    <th className="px-2.5 py-2 font-semibold">Customer</th>
                    <th className="px-2.5 py-2 font-semibold">Subject</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Amount</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Stage</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Follow-Up</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Assigned</th>
                    <th className="px-2.5 py-2 font-semibold text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const StatusIcon = ENQUIRY_STATUS_ICONS[item.status];
                    const due = isFollowUpDue(item.nextFollowUpDate, item.status);
                    const overdue = isFollowUpOverdue(item.nextFollowUpDate, item.status);
                    const age = getEnquiryDaysGap(item);
                    return (
                      <tr
                        key={item._id}
                        onClick={() => setDetailItem(item)}
                        className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                      >
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            {item.enquiryNo}
                          </span>
                          {item.quotationNo && (
                            <p className="text-[10px] font-mono text-blue-700 mt-0.5">
                              {item.quotationNo}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          {age ? (
                            <div>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getAgeBadgeClass(
                                  age.days,
                                  item.status
                                )}`}
                              >
                                {age.label}
                              </span>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {age.refLabel}: {formatDateOnly(age.refDate)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[200px]">
                          <p className="font-semibold text-slate-900 truncate" title={item.customerName}>
                            {item.customerName}
                          </p>
                          {(item.contactPerson || item.phone) && (
                            <p className="text-[10px] text-slate-500 truncate">
                              {[item.contactPerson, item.phone].filter(Boolean).join(' • ')}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[240px]">
                          <p className="text-slate-800 truncate" title={item.subject}>
                            {item.subject}
                          </p>
                          <p
                            className="text-[10px] text-slate-400 truncate"
                            title={item.latestRemark || ''}
                          >
                            {item.latestRemark || ENQUIRY_SOURCE_LABELS[item.source]}
                          </p>
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap font-semibold text-slate-800">
                          {formatINR(item.amount)}
                          {item.poNumber && (
                            <p className="text-[10px] font-mono font-normal text-emerald-700">
                              PO: {item.poNumber}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              ENQUIRY_STATUS_BADGE_STYLES[item.status]
                            }`}
                          >
                            <StatusIcon className="h-3 w-3" />
                            {ENQUIRY_STATUS_LABELS[item.status]}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap text-[11px]">
                          {item.nextFollowUpDate ? (
                            <span
                              className={`font-medium ${
                                overdue
                                  ? 'text-rose-600'
                                  : due
                                    ? 'text-amber-600'
                                    : 'text-slate-600'
                              }`}
                            >
                              {formatDateOnly(item.nextFollowUpDate)}
                              {overdue ? ' (Overdue)' : due ? ' (Today)' : ''}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap text-slate-700">
                          {item.assignedTo ? (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3 w-3 text-slate-400" />
                              {item.assignedTo}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td
                          className="px-2 py-2 align-middle text-right whitespace-nowrap w-10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={(e) => handleOpenActionMenu(e, item)}
                            title="Actions"
                            aria-label="Enquiry actions"
                            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {items.map((item) => {
                const StatusIcon = ENQUIRY_STATUS_ICONS[item.status];
                const due = isFollowUpDue(item.nextFollowUpDate, item.status);
                const overdue = isFollowUpOverdue(item.nextFollowUpDate, item.status);
                const age = getEnquiryDaysGap(item);
                return (
                  <div
                    key={item._id}
                    onClick={() => setDetailItem(item)}
                    className="p-3 space-y-2 hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            {item.enquiryNo}
                          </span>
                          {item.quotationNo && (
                            <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                              {item.quotationNo}
                            </span>
                          )}
                          {age && (
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${getAgeBadgeClass(
                                age.days,
                                item.status
                              )}`}
                            >
                              {age.refLabel}: {age.label}
                            </span>
                          )}
                          {item.amount && item.amount > 0 ? (
                            <span className="text-[10px] font-semibold text-slate-800">
                              {formatINR(item.amount)}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 mt-1 break-words">
                          {item.customerName}
                        </p>
                        <p className="text-[11px] text-slate-600 line-clamp-1">{item.subject}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${
                          ENQUIRY_STATUS_BADGE_STYLES[item.status]
                        }`}
                      >
                        <StatusIcon className="h-2.5 w-2.5" />
                        {ENQUIRY_STATUS_LABELS[item.status]}
                      </span>
                    </div>

                    {item.latestRemark && (
                      <p className="text-[11px] text-slate-600 bg-slate-50 rounded px-2 py-1 line-clamp-2">
                        {item.latestRemark}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500 min-w-0">
                        {item.assignedTo && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-2.5 w-2.5 text-slate-400" />
                            {item.assignedTo}
                          </span>
                        )}
                        {item.nextFollowUpDate && (
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              overdue ? 'text-rose-600' : due ? 'text-amber-600' : ''
                            }`}
                          >
                            <Calendar className="h-2.5 w-2.5" />
                            {formatDateOnly(item.nextFollowUpDate)}
                          </span>
                        )}
                      </div>

                      <div
                        className="inline-flex items-center shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleOpenActionMenu(e, item)}
                          title="Actions"
                          aria-label="Enquiry actions"
                          className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer (only when >1 page or show summary) */}
            {totalPages > 1 && (
              <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Showing <span className="font-semibold text-slate-800">{startIndex}</span>–
                  <span className="font-semibold text-slate-800">{endIndex}</span> of{' '}
                  <span className="font-semibold text-slate-800">{total}</span>
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-2 text-[11px] font-medium text-slate-700">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add / Edit Enquiry Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                {editingItem ? `Edit ${editingItem.enquiryNo}` : 'New Enquiry'}
              </h2>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEnquiry} className="p-4 sm:p-5 space-y-3">
              {/* Party Master Picker */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Select Party (Party Master)
                    </label>
                    <select
                      value={partySelectMode === 'existing' ? selectedPartyId : '__new__'}
                      onChange={(e) => handleSelectParty(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="__new__">+ New Party (Direct Entry)</option>
                      {parties.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} ({p.partyCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  {partySelectMode === 'existing' && selectedPartyId ? (
                    (() => {
                      const activeParty = parties.find((p) => p._id === selectedPartyId);
                      const pContacts = activeParty?.contacts || [];
                      return (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Contact / Department ({pContacts.length})
                          </label>
                          <select
                            value={selectedContactIdx}
                            onChange={(e) => {
                              const idxVal = e.target.value;
                              setSelectedContactIdx(idxVal);
                              if (idxVal === '__custom__') {
                                applyPartyContact(undefined, activeParty?.phone || '');
                              } else {
                                const c = pContacts[Number(idxVal)];
                                if (c) applyPartyContact(c, activeParty?.phone || '');
                              }
                            }}
                            className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            {pContacts.map((c, idx) => (
                              <option key={c._id || idx} value={String(idx)}>
                                {[c.department, c.contactPerson, c.phone]
                                  .filter(Boolean)
                                  .join(' — ') || `Contact #${idx + 1}`}
                              </option>
                            ))}
                            <option value="__custom__">+ Enter Different Contact / Dept</option>
                          </select>
                        </div>
                      );
                    })()
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Customer / Party Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.customerName}
                        onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                        placeholder="e.g., Patna Science College"
                        className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  )}
                </div>

                {!editingItem && partySelectMode === 'new' && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveToPartyMaster}
                      onChange={(e) => setSaveToPartyMaster(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Save this party &amp; contact to Party Master automatically</span>
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      placeholder="e.g., Chemistry Lab"
                      className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Contact Person
                    </label>
                    <input
                      type="text"
                      value={formData.contactPerson}
                      onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                      placeholder="e.g., Dr. Sharma"
                      className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="e.g., 9876543210"
                      className="w-full px-2.5 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Subject / Requirement Summary <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="e.g., Borosil Glassware & Remi Centrifuge"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Source
                  </label>
                  <select
                    value={formData.source}
                    onChange={(e) =>
                      setFormData({ ...formData, source: e.target.value as EnquirySource })
                    }
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {ENQUIRY_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {ENQUIRY_SOURCE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Enquiry Date
                  </label>
                  <input
                    type="date"
                    value={formData.enquiryDate}
                    onChange={(e) => setFormData({ ...formData, enquiryDate: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Quote Deadline
                  </label>
                  <input
                    type="date"
                    value={formData.quoteDeadline}
                    onChange={(e) => setFormData({ ...formData, quoteDeadline: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Assigned To
                  </label>
                  <select
                    value={customAssigneeMode ? '__new__' : formData.assignedTo}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__new__') {
                        setCustomAssigneeMode(true);
                        setCustomAssigneeName('');
                      } else {
                        setCustomAssigneeMode(false);
                        setCustomAssigneeName('');
                        setFormData({ ...formData, assignedTo: val });
                      }
                    }}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">-- Unassigned --</option>
                    {employeeOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                    <option value="__new__">+ Add New Employee...</option>
                  </select>
                  {customAssigneeMode && (
                    <input
                      type="text"
                      autoFocus
                      value={customAssigneeName}
                      onChange={(e) => setCustomAssigneeName(e.target.value)}
                      placeholder="New employee name"
                      className="mt-1.5 w-full px-3 py-1.5 text-xs border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                </div>
              </div>

              {/* Optional Quotation Fields */}
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-500 mb-2">
                  Quotation Details (Optional — can fill later via Update)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Quotation No
                    </label>
                    <input
                      type="text"
                      value={formData.quotationNo}
                      onChange={(e) => setFormData({ ...formData, quotationNo: e.target.value })}
                      placeholder="e.g., RST/2026/045"
                      className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                      placeholder="0"
                      className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Next Follow-Up Date
                    </label>
                    <input
                      type="date"
                      value={formData.nextFollowUpDate}
                      onChange={(e) => setFormData({ ...formData, nextFollowUpDate: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  {editingItem ? 'Add Remark (optional)' : 'Initial Remark (optional)'}
                </label>
                <textarea
                  rows={2}
                  value={formData.remark}
                  onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                  placeholder={editingItem ? 'Note about this edit...' : 'Default: Enquiry received'}
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingItem ? 'Save Changes' : 'Save Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Stage / Quotation / Follow-Up Modal */}
      {statusItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Update Stage &amp; Follow-Up
                </h2>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {statusItem.enquiryNo} &bull; {statusItem.customerName}
                </p>
              </div>
              <button
                onClick={() => setStatusItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateStatus} className="p-4 sm:p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Stage <span className="text-rose-500">*</span>
                </label>
                <select
                  value={statusForm.status}
                  onChange={(e) => {
                    const next = e.target.value as EnquiryStatus;
                    setStatusForm((prev) => ({
                      ...prev,
                      status: next,
                      quotationDate:
                        next === 'quoted' && !prev.quotationDate
                          ? todayInputDate()
                          : prev.quotationDate,
                      poDate: next === 'won' && !prev.poDate ? todayInputDate() : prev.poDate,
                    }));
                  }}
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {ENQUIRY_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {ENQUIRY_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              {showQuoteFields && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-blue-50/50 border border-blue-100 rounded-lg p-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-blue-800 mb-1">
                      Quotation No
                    </label>
                    <input
                      type="text"
                      value={statusForm.quotationNo}
                      onChange={(e) =>
                        setStatusForm({ ...statusForm, quotationNo: e.target.value })
                      }
                      placeholder="RST/2026/045"
                      className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-blue-800 mb-1">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={statusForm.amount}
                      onChange={(e) => setStatusForm({ ...statusForm, amount: e.target.value })}
                      placeholder="0"
                      className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-blue-800 mb-1">
                      Quotation Date
                    </label>
                    <input
                      type="date"
                      value={statusForm.quotationDate}
                      onChange={(e) =>
                        setStatusForm({ ...statusForm, quotationDate: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-blue-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              {showPoFields && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-emerald-50/60 border border-emerald-200 rounded-lg p-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-emerald-800 mb-1">
                      PO Number
                    </label>
                    <input
                      type="text"
                      value={statusForm.poNumber}
                      onChange={(e) => setStatusForm({ ...statusForm, poNumber: e.target.value })}
                      placeholder="PO-2026-..."
                      className="w-full px-2.5 py-1.5 text-xs border border-emerald-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-emerald-800 mb-1">
                      PO Date
                    </label>
                    <input
                      type="date"
                      value={statusForm.poDate}
                      onChange={(e) => setStatusForm({ ...statusForm, poDate: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-emerald-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              )}

              {statusForm.status !== 'won' && statusForm.status !== 'lost' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Next Follow-Up Date
                  </label>
                  <input
                    type="date"
                    value={statusForm.nextFollowUpDate}
                    onChange={(e) =>
                      setStatusForm({ ...statusForm, nextFollowUpDate: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Remark <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={statusForm.remark}
                  onChange={(e) => setStatusForm({ ...statusForm, remark: e.target.value })}
                  placeholder="Call summary, quote sent via email, discount asked, etc."
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Updated By
                </label>
                <input
                  type="text"
                  value={statusForm.updatedBy}
                  onChange={(e) => setStatusForm({ ...statusForm, updatedBy: e.target.value })}
                  placeholder="Admin"
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStatusItem(null)}
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                >
                  {updatingStatus && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Three-Dot Action Menu */}
      {actionMenu && (
        <div
          style={{ top: actionMenu.top, left: actionMenu.left }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-[168px] bg-white rounded-lg shadow-lg border border-slate-200 py-1 text-xs"
        >
          {actionMenu.item.status === 'won' &&
            (actionMenu.item.orderNo ? (
              <Link
                href="/orders"
                onClick={() => setActionMenu(null)}
                className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-emerald-700 hover:bg-emerald-50 font-semibold"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Order {actionMenu.item.orderNo}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const target = actionMenu.item;
                  setActionMenu(null);
                  handleConvertToOrder(target);
                }}
                className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-emerald-700 hover:bg-emerald-50 font-semibold"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Convert to Order
              </button>
            ))}
          <button
            type="button"
            onClick={() => {
              const target = actionMenu.item;
              setActionMenu(null);
              handleOpenStatusModal(target);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-blue-700 hover:bg-blue-50 font-medium"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Update Stage
          </button>
          <button
            type="button"
            onClick={() => {
              const target = actionMenu.item;
              setActionMenu(null);
              handleOpenEditModal(target);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-slate-700 hover:bg-slate-100 font-medium"
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit Enquiry
          </button>
          <button
            type="button"
            onClick={() => {
              const target = actionMenu.item;
              setActionMenu(null);
              handleDelete(target);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-rose-600 hover:bg-rose-50 font-medium"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Enquiry
          </button>
        </div>
      )}

      {/* Enquiry Details Modal */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                    {detailItem.enquiryNo}
                  </span>
                  {detailItem.quotationNo && (
                    <span className="text-[11px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                      {detailItem.quotationNo}
                    </span>
                  )}
                  {(() => {
                    const StatusIcon = ENQUIRY_STATUS_ICONS[detailItem.status];
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          ENQUIRY_STATUS_BADGE_STYLES[detailItem.status]
                        }`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {ENQUIRY_STATUS_LABELS[detailItem.status]}
                      </span>
                    );
                  })()}
                  {(() => {
                    const age = getEnquiryDaysGap(detailItem);
                    if (!age) return null;
                    return (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getAgeBadgeClass(
                          age.days,
                          detailItem.status
                        )}`}
                      >
                        {age.refLabel}: {age.days === 0 ? 'Today' : `${age.days} days`}
                      </span>
                    );
                  })()}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 mt-1.5 flex items-center gap-1.5 break-words">
                  <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                  {detailItem.customerName}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 break-words">{detailItem.subject}</p>
              </div>
              <button
                onClick={() => setDetailItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* Info Grid */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Contact / Dept
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5 truncate">
                    {[detailItem.contactPerson, detailItem.department].filter(Boolean).join(' • ') || '-'}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Phone / Source
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5 flex items-center gap-1 truncate">
                    <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                    <span>
                      {detailItem.phone || '-'} &bull; {ENQUIRY_SOURCE_LABELS[detailItem.source]}
                    </span>
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Quotation Value
                  </p>
                  <p className="text-slate-900 font-bold mt-0.5">{formatINR(detailItem.amount)}</p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Assigned To
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {detailItem.assignedTo || 'Unassigned'}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Enquiry / Quote Date
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {formatDateOnly(detailItem.enquiryDate)} /{' '}
                    {formatDateOnly(detailItem.quotationDate)}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Deadline / Follow-Up
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {formatDateOnly(detailItem.quoteDeadline)} /{' '}
                    {formatDateOnly(detailItem.nextFollowUpDate)}
                  </p>
                </div>
              </div>

              {detailItem.poNumber && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                    <FileText className="h-3.5 w-3.5" />
                    PO: {detailItem.poNumber}
                  </span>
                  <span className="text-emerald-700">{formatDateOnly(detailItem.poDate)}</span>
                </div>
              )}

              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-1">
                  Latest Remark
                </p>
                <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap break-words bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2">
                  {detailItem.latestRemark || '-'}
                </p>
              </div>

              {/* History */}
              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-2 flex items-center gap-1">
                  <History className="h-3 w-3" />
                  Stage &amp; Follow-Up History ({detailItem.statusHistory?.length || 0})
                </p>
                {!detailItem.statusHistory || detailItem.statusHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">No history yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {[...detailItem.statusHistory].reverse().map((entry, idx) => (
                      <div
                        key={entry._id || idx}
                        className="relative pl-4 border-l-2 border-slate-200 pb-0.5"
                      >
                        <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-blue-600" />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              ENQUIRY_STATUS_BADGE_STYLES[entry.status]
                            }`}
                          >
                            {ENQUIRY_STATUS_LABELS[entry.status]}
                          </span>
                          {entry.quotationNo && (
                            <span className="text-[10px] font-mono text-blue-700">
                              {entry.quotationNo}
                            </span>
                          )}
                          {entry.amount && entry.amount > 0 ? (
                            <span className="text-[10px] font-semibold text-slate-700">
                              {formatINR(entry.amount)}
                            </span>
                          ) : null}
                          {entry.poNumber && (
                            <span className="text-[10px] font-mono text-emerald-700">
                              PO: {entry.poNumber}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 sm:ml-auto">
                            {formatDateTime(entry.updatedAt)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1 whitespace-pre-wrap break-words">
                          {entry.remark}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          by {entry.updatedBy || 'Admin'}
                          {entry.nextFollowUpDate
                            ? ` • Next follow-up: ${formatDateOnly(entry.nextFollowUpDate)}`
                            : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 flex flex-wrap items-center justify-end gap-1.5">
              {detailItem.status === 'won' &&
                (detailItem.orderNo ? (
                  <Link
                    href="/orders"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Order {detailItem.orderNo}
                  </Link>
                ) : (
                  <button
                    onClick={() => handleConvertToOrder(detailItem)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Convert to Order
                  </button>
                ))}
              <button
                onClick={() => {
                  const target = detailItem;
                  setDetailItem(null);
                  handleOpenStatusModal(target);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Update Stage
              </button>
              <button
                onClick={() => {
                  const target = detailItem;
                  setDetailItem(null);
                  handleOpenEditModal(target);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium"
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                onClick={() => setDetailItem(null)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

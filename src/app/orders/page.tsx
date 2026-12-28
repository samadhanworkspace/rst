'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Plus,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Phone,
  History,
  Edit2,
  Trash2,
  MessageSquarePlus,
  X,
  Building2,
  FileText,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  MoreVertical,
} from 'lucide-react';
import {
  IOrder,
  IOrderSummary,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
} from '@/lib/orderTypes';
import { ORDER_STATUS_BADGE_STYLES, ORDER_STATUS_ICONS } from '@/lib/orderUi';
import { formatINR } from '@/lib/enquiryUi';
import { DEFAULT_EMPLOYEES, IAssigneeCount } from '@/lib/types';
import { IParty, IPartyContact } from '@/lib/partyTypes';
import { formatDateOnly, formatDateTime, toInputDate } from '@/lib/todoUi';
import { API_BASE_URL, fetchOrders, fetchParties } from '@/lib/api';

const PAGE_SIZE = 50;

const EMPTY_SUMMARY: IOrderSummary = {
  total: 0,
  confirmed: 0,
  processing: 0,
  partially_delivered: 0,
  delivered: 0,
  cancelled: 0,
};

function todayInputDate() {
  return new Date().toISOString().split('T')[0];
}

function getPoDaysGap(poDate?: string | Date): { days: number; label: string } | null {
  if (!poDate) return null;
  const d = new Date(poDate);
  if (isNaN(d.getTime())) return null;
  const startOfPo = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((startOfToday.getTime() - startOfPo.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return { days: 0, label: 'Today' };
  return { days: diffDays, label: `${diffDays}d` };
}

function getPoAgeBadgeClass(days: number, status: OrderStatus): string {
  if (status === 'delivered' || status === 'cancelled') {
    return 'bg-slate-100 text-slate-500 border-slate-200';
  }
  if (days >= 15) return 'bg-rose-50 text-rose-700 border-rose-200';
  if (days >= 7) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-blue-50 text-blue-700 border-blue-200';
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<IOrder[]>([]);
  const [summary, setSummary] = useState<IOrderSummary>(EMPTY_SUMMARY);
  const [assignees, setAssignees] = useState<IAssigneeCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Party Master picker
  const [parties, setParties] = useState<IParty[]>([]);
  const [partySelectMode, setPartySelectMode] = useState<'existing' | 'new'>('new');
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [selectedContactIdx, setSelectedContactIdx] = useState('');
  const [saveToPartyMaster, setSaveToPartyMaster] = useState(true);

  // Add / Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<IOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [customAssigneeMode, setCustomAssigneeMode] = useState(false);
  const [customAssigneeName, setCustomAssigneeName] = useState('');
  const [formData, setFormData] = useState({
    orderDate: todayInputDate(),
    quotationNo: '',
    poNumber: '',
    poDate: '',
    partyId: '',
    customerName: '',
    contactPerson: '',
    phone: '',
    department: '',
    subject: '',
    amount: '',
    assignedTo: '',
    expectedDeliveryDate: '',
    status: 'confirmed' as OrderStatus,
    remark: '',
  });

  // Update Status & Remark modal
  const [statusOrder, setStatusOrder] = useState<IOrder | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusForm, setStatusForm] = useState({
    status: 'processing' as OrderStatus,
    remark: '',
    updatedBy: 'Admin',
  });

  // Details modal
  const [detailOrder, setDetailOrder] = useState<IOrder | null>(null);

  // Three-dot action menu (fixed position to avoid table overflow clipping)
  const [actionMenu, setActionMenu] = useState<{
    order: IOrder;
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
    order: IOrder
  ) => {
    e.stopPropagation();
    if (actionMenu?.order._id === order._id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 152;
    const menuHeight = 112;
    const openUp = window.innerHeight - rect.bottom < menuHeight + 12;
    setActionMenu({
      order,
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

  const loadOrders = useCallback(async () => {
    setLoading(true);
    const res = await fetchOrders({
      status: statusFilter,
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
      setOrders(res.data || []);
      setSummary(res.summary || EMPTY_SUMMARY);
      setAssignees(res.assignees || []);
      setTotal(res.total ?? 0);
      setTotalPages(nextTotalPages);
    } else {
      showNotice('error', 'Failed to load orders.');
    }
    setLoading(false);
  }, [statusFilter, search, page]);

  const loadPartiesList = useCallback(async () => {
    const res = await fetchParties();
    if (res?.success) setParties(res.data || []);
  }, []);

  useEffect(() => {
    loadPartiesList();
  }, [loadPartiesList]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOrders();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  const applyPartyContact = (contact?: IPartyContact, fallbackPhone = '') => {
    setFormData((prev) => ({
      ...prev,
      department: contact?.department || '',
      contactPerson: contact?.contactPerson || '',
      phone: contact?.phone || fallbackPhone || '',
    }));
  };

  const handleSelectParty = (val: string) => {
    if (val === '__new__' || !val) {
      setPartySelectMode('new');
      setSelectedPartyId('');
      setSelectedContactIdx('');
      setSaveToPartyMaster(true);
      setFormData((prev) => ({
        ...prev,
        partyId: '',
        customerName: val === '__new__' ? '' : prev.customerName,
        department: '',
        contactPerson: '',
        phone: '',
      }));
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
    setEditingOrder(null);
    loadPartiesList();
    const preselectedAssignee = '';
    setCustomAssigneeMode(false);
    setCustomAssigneeName('');
    setPartySelectMode('new');
    setSelectedPartyId('');
    setSelectedContactIdx('');
    setSaveToPartyMaster(true);
    setFormData({
      orderDate: todayInputDate(),
      quotationNo: '',
      poNumber: '',
      poDate: '',
      partyId: '',
      customerName: '',
      contactPerson: '',
      phone: '',
      department: '',
      subject: '',
      amount: '',
      assignedTo: preselectedAssignee,
      expectedDeliveryDate: '',
      status: 'confirmed',
      remark: '',
    });
    setShowFormModal(true);
  };

  const handleOpenEditModal = (order: IOrder) => {
    setEditingOrder(order);
    loadPartiesList();
    setCustomAssigneeMode(false);
    setCustomAssigneeName('');
    const matchedParty =
      (order.partyId && parties.find((p) => p._id === order.partyId)) ||
      parties.find((p) => p.name.toLowerCase() === order.customerName.toLowerCase());

    if (matchedParty?._id) {
      setPartySelectMode('existing');
      setSelectedPartyId(matchedParty._id);
      const idx = (matchedParty.contacts || []).findIndex(
        (c) =>
          c.contactPerson.toLowerCase() === (order.contactPerson || '').toLowerCase() &&
          c.department.toLowerCase() === (order.department || '').toLowerCase()
      );
      setSelectedContactIdx(idx >= 0 ? String(idx) : '__custom__');
    } else {
      setPartySelectMode('new');
      setSelectedPartyId('');
      setSelectedContactIdx('');
    }
    setSaveToPartyMaster(false);
    setFormData({
      orderDate: toInputDate(order.orderDate) || todayInputDate(),
      quotationNo: order.quotationNo || '',
      poNumber: order.poNumber || '',
      poDate: toInputDate(order.poDate),
      partyId: matchedParty?._id || order.partyId || '',
      customerName: order.customerName,
      contactPerson: order.contactPerson || '',
      phone: order.phone || '',
      department: order.department || '',
      subject: order.subject,
      amount: order.amount && order.amount > 0 ? String(order.amount) : '',
      assignedTo: order.assignedTo || '',
      expectedDeliveryDate: toInputDate(order.expectedDeliveryDate),
      status: order.status,
      remark: '',
    });
    setShowFormModal(true);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerName.trim() || !formData.subject.trim()) {
      showNotice('error', 'Customer name and subject are required.');
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = Boolean(editingOrder?._id);
      const url = isEdit
        ? `${API_BASE_URL}/orders/${editingOrder!._id}`
        : `${API_BASE_URL}/orders`;
      const method = isEdit ? 'PUT' : 'POST';

      const resolvedAssignedTo = customAssigneeMode
        ? customAssigneeName.trim()
        : formData.assignedTo.trim();

      const payload: Record<string, unknown> = {
        orderDate: formData.orderDate || todayInputDate(),
        quotationNo: formData.quotationNo.trim(),
        poNumber: formData.poNumber.trim(),
        poDate: formData.poDate || null,
        partyId: formData.partyId || '',
        customerName: formData.customerName.trim(),
        contactPerson: formData.contactPerson.trim(),
        phone: formData.phone.trim(),
        department: formData.department.trim(),
        subject: formData.subject.trim(),
        amount: formData.amount ? Number(formData.amount) : 0,
        assignedTo: resolvedAssignedTo,
        expectedDeliveryDate: formData.expectedDeliveryDate || null,
        updatedBy: resolvedAssignedTo || 'Admin',
        saveToPartyMaster: !isEdit && partySelectMode === 'new' && saveToPartyMaster,
      };

      if (!isEdit) payload.status = formData.status;
      if (formData.remark.trim()) payload.remark = formData.remark.trim();

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to save order.');
        return;
      }

      setShowFormModal(false);
      setCustomAssigneeMode(false);
      setCustomAssigneeName('');
      showNotice(
        'success',
        isEdit ? `Updated ${editingOrder!.orderNo}.` : `Created ${data.data?.orderNo || 'order'}.`
      );
      await Promise.all([loadOrders(), loadPartiesList()]);
    } catch {
      showNotice('error', 'Network error while saving order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenStatusModal = (order: IOrder) => {
    setStatusOrder(order);
    const nextStatus: OrderStatus =
      order.status === 'confirmed'
        ? 'processing'
        : order.status === 'processing'
          ? 'partially_delivered'
          : order.status === 'partially_delivered'
            ? 'delivered'
            : order.status;

    setStatusForm({
      status: nextStatus,
      remark: '',
      updatedBy: order.assignedTo || 'Admin',
    });
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusOrder?._id) return;
    if (!statusForm.remark.trim()) {
      showNotice('error', 'Remark is required for status update.');
      return;
    }

    try {
      setUpdatingStatus(true);
      const res = await fetch(`${API_BASE_URL}/orders/${statusOrder._id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: statusForm.status,
          remark: statusForm.remark.trim(),
          updatedBy: statusForm.updatedBy.trim() || 'Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to update status.');
        return;
      }
      setStatusOrder(null);
      showNotice('success', `${statusOrder.orderNo} → ${ORDER_STATUS_LABELS[statusForm.status]}.`);
      await loadOrders();
    } catch {
      showNotice('error', 'Network error while updating status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeleteOrder = async (order: IOrder) => {
    if (!order._id) return;
    const confirmed = window.confirm(`Delete order "${order.orderNo}: ${order.customerName}"?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`${API_BASE_URL}/orders/${order._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to delete order.');
        return;
      }
      if (detailOrder?._id === order._id) setDetailOrder(null);
      showNotice('success', `Deleted ${order.orderNo}.`);
      await loadOrders();
    } catch {
      showNotice('error', 'Network error while deleting order.');
    }
  };

  const extraEmployees = assignees
    .map((a) => a.name)
    .filter((name) => !DEFAULT_EMPLOYEES.includes(name as (typeof DEFAULT_EMPLOYEES)[number]))
    .sort((a, b) => a.localeCompare(b));

  const employeeOptions = Array.from(
    new Set([
      ...DEFAULT_EMPLOYEES,
      ...extraEmployees,
      ...(formData.assignedTo.trim() ? [formData.assignedTo.trim()] : []),
    ])
  );

  const stageCards: { key: string; label: string; count: number; color: string }[] = [
    { key: 'all', label: 'All', count: summary.total, color: 'text-slate-700' },
    { key: 'confirmed', label: 'Confirmed', count: summary.confirmed, color: 'text-blue-600' },
    { key: 'processing', label: 'Processing', count: summary.processing, color: 'text-amber-600' },
    {
      key: 'partially_delivered',
      label: 'Partial Deliv.',
      count: summary.partially_delivered,
      color: 'text-purple-600',
    },
    { key: 'delivered', label: 'Delivered', count: summary.delivered, color: 'text-emerald-600' },
    { key: 'cancelled', label: 'Cancelled', count: summary.cancelled, color: 'text-rose-600' },
  ];

  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5 truncate">
          <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 shrink-0" />
          <span>Orders &amp; Delivery Tracking</span>
        </h1>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium shadow-sm transition-colors shrink-0"
        >
          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          New Order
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

      {/* Compact Stage KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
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

      {/* Filter Bar */}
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
            placeholder="Search ORD/PO/QT/ENQ no, customer, subject, remark..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      {/* List Container */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12 px-4">
            <ShoppingBag className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-xs font-semibold text-slate-800">No orders found</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Create a new order or convert a Won enquiry from Enquiry &amp; Quotes.
            </p>
            <button
              onClick={handleOpenAddModal}
              className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              New Order
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Order / PO</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">PO Days</th>
                    <th className="px-2.5 py-2 font-semibold">Customer</th>
                    <th className="px-2.5 py-2 font-semibold">Subject</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Amount</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Status</th>
                    <th className="px-2.5 py-2 font-semibold">Latest Remark</th>
                    <th className="px-2.5 py-2 font-semibold text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => {
                    const StatusIcon = ORDER_STATUS_ICONS[order.status] || ClipboardCheck;
                    const badgeStyle =
                      ORDER_STATUS_BADGE_STYLES[order.status] ||
                      'bg-slate-100 text-slate-700 border-slate-200';
                    const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status || 'Confirmed';
                    const poAge = getPoDaysGap(order.poDate);
                    return (
                      <tr
                        key={order._id}
                        onClick={() => setDetailOrder(order)}
                        className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                      >
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            {order.orderNo}
                          </span>
                          {order.poNumber && (
                            <p className="text-[10px] font-mono text-emerald-700 mt-0.5">
                              PO: {order.poNumber}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          {poAge ? (
                            <div>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getPoAgeBadgeClass(
                                  poAge.days,
                                  order.status
                                )}`}
                              >
                                {poAge.label}
                              </span>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {formatDateOnly(order.poDate)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[200px]">
                          <p
                            className="font-semibold text-slate-900 truncate"
                            title={order.customerName}
                          >
                            {order.customerName}
                          </p>
                          {(order.contactPerson || order.department) && (
                            <p className="text-[10px] text-slate-500 truncate">
                              {[order.contactPerson, order.department].filter(Boolean).join(' • ')}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[220px]">
                          <p className="text-slate-800 truncate" title={order.subject}>
                            {order.subject}
                          </p>
                          {order.expectedDeliveryDate && (
                            <p className="text-[10px] text-slate-400">
                              Exp: {formatDateOnly(order.expectedDeliveryDate)}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap font-semibold text-slate-800">
                          {formatINR(order.amount)}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${badgeStyle}`}
                          >
                            <StatusIcon className="h-3 w-3" />
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[240px]">
                          <p className="text-slate-700 truncate" title={order.latestRemark || ''}>
                            {order.latestRemark || '-'}
                          </p>
                          <p className="text-[10px] text-slate-400 whitespace-nowrap">
                            {formatDateTime(order.updatedAt)} &bull; {order.statusHistory?.length || 0} log
                          </p>
                        </td>
                        <td
                          className="px-2 py-2 align-middle text-right whitespace-nowrap w-10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={(e) => handleOpenActionMenu(e, order)}
                            title="Actions"
                            aria-label="Order actions"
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
              {orders.map((order) => {
                const StatusIcon = ORDER_STATUS_ICONS[order.status] || ClipboardCheck;
                const badgeStyle =
                  ORDER_STATUS_BADGE_STYLES[order.status] ||
                  'bg-slate-100 text-slate-700 border-slate-200';
                const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status || 'Confirmed';
                const poAge = getPoDaysGap(order.poDate);
                return (
                  <div
                    key={order._id}
                    onClick={() => setDetailOrder(order)}
                    className="p-3 space-y-2 hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            {order.orderNo}
                          </span>
                          {order.poNumber && (
                            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              PO: {order.poNumber}
                            </span>
                          )}
                          {order.amount && order.amount > 0 ? (
                            <span className="text-[10px] font-semibold text-slate-800">
                              {formatINR(order.amount)}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 mt-1 break-words">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] text-slate-600 line-clamp-1">{order.subject}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${badgeStyle}`}
                      >
                        <StatusIcon className="h-2.5 w-2.5" />
                        {statusLabel}
                      </span>
                    </div>

                    {order.latestRemark && (
                      <p className="text-[11px] text-slate-600 bg-slate-50 rounded px-2 py-1 line-clamp-2">
                        {order.latestRemark}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 min-w-0">
                        {poAge && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-full font-semibold border ${getPoAgeBadgeClass(
                              poAge.days,
                              order.status
                            )}`}
                          >
                            PO: {poAge.label} ({formatDateOnly(order.poDate)})
                          </span>
                        )}
                        {order.expectedDeliveryDate && (
                          <span>Exp: {formatDateOnly(order.expectedDeliveryDate)}</span>
                        )}
                      </div>

                      <div
                        className="inline-flex items-center shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleOpenActionMenu(e, order)}
                          title="Actions"
                          aria-label="Order actions"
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

      {/* Add / Edit Order Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                {editingOrder ? `Edit ${editingOrder.orderNo}` : 'Create New Order'}
              </h2>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveOrder} className="p-4 sm:p-5 space-y-3">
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

                {!editingOrder && partySelectMode === 'new' && (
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
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="Department"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    placeholder="Contact Person"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="Phone"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Order Subject / Summary <span className="text-rose-500">*</span>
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    PO Number
                  </label>
                  <input
                    type="text"
                    value={formData.poNumber}
                    onChange={(e) => setFormData({ ...formData, poNumber: e.target.value })}
                    placeholder="PO-2026-..."
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    PO Date
                  </label>
                  <input
                    type="date"
                    value={formData.poDate}
                    onChange={(e) => setFormData({ ...formData, poDate: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Quotation No
                  </label>
                  <input
                    type="text"
                    value={formData.quotationNo}
                    onChange={(e) => setFormData({ ...formData, quotationNo: e.target.value })}
                    placeholder="RST/2026/..."
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    Expected Delivery
                  </label>
                  <input
                    type="date"
                    value={formData.expectedDeliveryDate}
                    onChange={(e) =>
                      setFormData({ ...formData, expectedDeliveryDate: e.target.value })
                    }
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

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  {editingOrder ? 'Add Remark (optional)' : 'Initial Remark (optional)'}
                </label>
                <textarea
                  rows={2}
                  value={formData.remark}
                  onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                  placeholder={editingOrder ? 'Note about this edit...' : 'Default: Order created'}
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
                  {editingOrder ? 'Save Changes' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Status & Remark Modal */}
      {statusOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Update Order Status
                </h2>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {statusOrder.orderNo} &bull; {statusOrder.customerName}
                </p>
              </div>
              <button
                onClick={() => setStatusOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateStatus} className="p-4 sm:p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Status <span className="text-rose-500">*</span>
                </label>
                <select
                  value={statusForm.status}
                  onChange={(e) =>
                    setStatusForm({ ...statusForm, status: e.target.value as OrderStatus })
                  }
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {ORDER_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Remark <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={statusForm.remark}
                  onChange={(e) => setStatusForm({ ...statusForm, remark: e.target.value })}
                  placeholder={
                    statusForm.status === 'partially_delivered'
                      ? 'Mention what was delivered and what is pending...'
                      : statusForm.status === 'cancelled'
                        ? 'Enter cancellation reason...'
                        : 'Delivery / processing update...'
                  }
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
                  onClick={() => setStatusOrder(null)}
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
          className="fixed z-50 w-[152px] bg-white rounded-lg shadow-lg border border-slate-200 py-1 text-xs"
        >
          <button
            type="button"
            onClick={() => {
              const target = actionMenu.order;
              setActionMenu(null);
              handleOpenStatusModal(target);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-blue-700 hover:bg-blue-50 font-medium"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Update Status
          </button>
          <button
            type="button"
            onClick={() => {
              const target = actionMenu.order;
              setActionMenu(null);
              handleOpenEditModal(target);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-slate-700 hover:bg-slate-100 font-medium"
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit Order
          </button>
          <button
            type="button"
            onClick={() => {
              const target = actionMenu.order;
              setActionMenu(null);
              handleDeleteOrder(target);
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-rose-600 hover:bg-rose-50 font-medium"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Order
          </button>
        </div>
      )}

      {/* Order Details Modal */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setDetailOrder(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                    {detailOrder.orderNo}
                  </span>
                  {detailOrder.enquiryNo && (
                    <span className="text-[10px] font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                      {detailOrder.enquiryNo}
                    </span>
                  )}
                  {detailOrder.quotationNo && (
                    <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                      {detailOrder.quotationNo}
                    </span>
                  )}
                  {(() => {
                    const StatusIcon = ORDER_STATUS_ICONS[detailOrder.status] || ClipboardCheck;
                    const badgeStyle =
                      ORDER_STATUS_BADGE_STYLES[detailOrder.status] ||
                      'bg-slate-100 text-slate-700 border-slate-200';
                    const statusLabel =
                      ORDER_STATUS_LABELS[detailOrder.status] || detailOrder.status || 'Confirmed';
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${badgeStyle}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {statusLabel}
                      </span>
                    );
                  })()}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 mt-1.5 flex items-center gap-1.5 break-words">
                  <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                  {detailOrder.customerName}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 break-words">{detailOrder.subject}</p>
              </div>
              <button
                onClick={() => setDetailOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {detailOrder.poNumber && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                    <FileText className="h-3.5 w-3.5" />
                    PO: {detailOrder.poNumber}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-700">{formatDateOnly(detailOrder.poDate)}</span>
                    {(() => {
                      const poAge = getPoDaysGap(detailOrder.poDate);
                      if (!poAge) return null;
                      return (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getPoAgeBadgeClass(
                            poAge.days,
                            detailOrder.status
                          )}`}
                        >
                          {poAge.days === 0 ? 'Today' : `${poAge.days} days`}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Contact / Dept
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5 truncate">
                    {[detailOrder.contactPerson, detailOrder.department].filter(Boolean).join(' • ') || '-'}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Phone
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5 flex items-center gap-1 truncate">
                    <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                    <span>{detailOrder.phone || '-'}</span>
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Order Value
                  </p>
                  <p className="text-slate-900 font-bold mt-0.5">{formatINR(detailOrder.amount)}</p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Assigned To
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {detailOrder.assignedTo || 'Unassigned'}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Order Date
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {formatDateOnly(detailOrder.orderDate)}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Expected Delivery
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {formatDateOnly(detailOrder.expectedDeliveryDate)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-1">
                  Latest Remark
                </p>
                <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap break-words bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2">
                  {detailOrder.latestRemark || '-'}
                </p>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-2 flex items-center gap-1">
                  <History className="h-3 w-3" />
                  Status &amp; Delivery History ({detailOrder.statusHistory?.length || 0})
                </p>
                {!detailOrder.statusHistory || detailOrder.statusHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">No history yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {[...detailOrder.statusHistory].reverse().map((entry, idx) => (
                      <div
                        key={entry._id || idx}
                        className="relative pl-4 border-l-2 border-slate-200 pb-0.5"
                      >
                        <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-blue-600" />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              ORDER_STATUS_BADGE_STYLES[entry.status] ||
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[entry.status] || entry.status || 'Updated'}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            by {entry.updatedBy || 'Admin'}
                          </span>
                          <span className="text-[10px] text-slate-400 sm:ml-auto">
                            {formatDateTime(entry.updatedAt)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1 whitespace-pre-wrap break-words">
                          {entry.remark}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 flex flex-wrap items-center justify-end gap-1.5">
              <button
                onClick={() => {
                  const target = detailOrder;
                  setDetailOrder(null);
                  handleOpenStatusModal(target);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Update Status
              </button>
              <button
                onClick={() => {
                  const target = detailOrder;
                  setDetailOrder(null);
                  handleOpenEditModal(target);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium"
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                onClick={() => setDetailOrder(null)}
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

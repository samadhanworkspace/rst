'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ListTodo,
  Plus,
  Search,
  Loader2,
  Clock,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  History,
  Edit2,
  Trash2,
  MessageSquarePlus,
  Calendar,
  User,
  Tag,
  X,
  AlertCircle,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import {
  DEFAULT_EMPLOYEES,
  IAssigneeCount,
  ITodo,
  ITodoSummary,
  TODO_PRIORITIES,
  TODO_PRIORITY_LABELS,
  TODO_STATUSES,
  TODO_STATUS_LABELS,
  TodoPriority,
  TodoStatus,
} from '@/lib/types';
import { API_BASE_URL, fetchTodos } from '@/lib/api';

const STATUS_BADGE_STYLES: Record<TodoStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  on_hold: 'bg-purple-50 text-purple-700 border-purple-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const PRIORITY_BADGE_STYLES: Record<TodoPriority, string> = {
  low: 'bg-slate-100 text-slate-600 border-slate-200',
  medium: 'bg-sky-50 text-sky-700 border-sky-200',
  high: 'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_ICONS: Record<TodoStatus, React.ElementType> = {
  pending: Clock,
  in_progress: PlayCircle,
  on_hold: PauseCircle,
  completed: CheckCircle2,
};

function formatDateTime(value?: string | Date) {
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

function formatDateOnly(value?: string | Date) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

function toInputDate(value?: string | Date) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

const EMPTY_SUMMARY: ITodoSummary = {
  total: 0,
  pending: 0,
  in_progress: 0,
  on_hold: 0,
  completed: 0,
};

export default function TodosPage() {
  const [todos, setTodos] = useState<ITodo[]>([]);
  const [summary, setSummary] = useState<ITodoSummary>(EMPTY_SUMMARY);
  const [assignees, setAssignees] = useState<IAssigneeCount[]>([]);
  const [unassignedCount, setUnassignedCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [archivedCount, setArchivedCount] = useState(0);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [assigneeTab, setAssigneeTab] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [customAssigneeMode, setCustomAssigneeMode] = useState(false);
  const [customAssigneeName, setCustomAssigneeName] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Add / Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingTodo, setEditingTodo] = useState<ITodo | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium' as TodoPriority,
    status: 'pending' as TodoStatus,
    assignedTo: '',
    relatedRef: '',
    dueDate: '',
    remark: '',
    updatedBy: 'Admin',
  });

  // Status + Remark Update modal
  const [statusTodo, setStatusTodo] = useState<ITodo | null>(null);
  const [statusForm, setStatusForm] = useState({
    status: 'in_progress' as TodoStatus,
    remark: '',
    updatedBy: 'Admin',
  });
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // History modal
  const [historyTodo, setHistoryTodo] = useState<ITodo | null>(null);

  // Task Details modal (click row to view)
  const [detailTodo, setDetailTodo] = useState<ITodo | null>(null);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const loadTodos = useCallback(async () => {
    setLoading(true);
    const res = await fetchTodos({
      status: statusFilter,
      priority: priorityFilter,
      assignedTo: assigneeTab,
      archived: showArchived,
      search,
    });
    if (res?.success) {
      setTodos(res.data || []);
      setSummary(res.summary || EMPTY_SUMMARY);
      setAssignees(res.assignees || []);
      setUnassignedCount(res.unassignedCount || 0);
      setActiveCount(res.activeCount ?? 0);
      setArchivedCount(res.archivedCount ?? 0);
    } else {
      showNotice('error', 'Failed to load tasks from database.');
    }
    setLoading(false);
  }, [statusFilter, priorityFilter, assigneeTab, showArchived, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTodos();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadTodos]);

  const handleOpenAddModal = () => {
    setEditingTodo(null);
    const preselectedAssignee =
      assigneeTab !== 'all' && assigneeTab !== '__unassigned__' ? assigneeTab : '';
    setCustomAssigneeMode(false);
    setCustomAssigneeName('');
    setFormData({
      title: '',
      description: '',
      priority: 'medium',
      status: 'pending',
      assignedTo: preselectedAssignee,
      relatedRef: '',
      dueDate: '',
      remark: '',
      updatedBy: 'Admin',
    });
    setShowFormModal(true);
  };

  const handleOpenEditModal = (todo: ITodo) => {
    setEditingTodo(todo);
    setCustomAssigneeMode(false);
    setCustomAssigneeName('');
    setFormData({
      title: todo.title,
      description: todo.description || '',
      priority: todo.priority,
      status: todo.status,
      assignedTo: todo.assignedTo || '',
      relatedRef: todo.relatedRef || '',
      dueDate: toInputDate(todo.dueDate),
      remark: '',
      updatedBy: 'Admin',
    });
    setShowFormModal(true);
  };

  const handleSaveTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      showNotice('error', 'Task title is required.');
      return;
    }

    try {
      setSubmitting(true);
      const isEdit = Boolean(editingTodo?._id);
      const url = isEdit
        ? `${API_BASE_URL}/todos/${editingTodo!._id}`
        : `${API_BASE_URL}/todos`;
      const method = isEdit ? 'PUT' : 'POST';

      const resolvedAssignedTo = customAssigneeMode
        ? customAssigneeName.trim()
        : formData.assignedTo.trim();

      const payload: Record<string, unknown> = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        priority: formData.priority,
        assignedTo: resolvedAssignedTo,
        relatedRef: formData.relatedRef.trim(),
        dueDate: formData.dueDate || null,
        updatedBy: formData.updatedBy.trim() || 'Admin',
      };

      if (!isEdit) {
        payload.status = formData.status;
        if (formData.remark.trim()) payload.remark = formData.remark.trim();
      } else if (formData.remark.trim()) {
        payload.remark = formData.remark.trim();
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to save task.');
        return;
      }

      setShowFormModal(false);
      setCustomAssigneeMode(false);
      setCustomAssigneeName('');
      showNotice('success', isEdit ? 'Task updated successfully.' : 'Task created successfully.');
      await loadTodos();
    } catch {
      showNotice('error', 'Network error while saving task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenStatusModal = (todo: ITodo) => {
    setStatusTodo(todo);
    setStatusForm({
      status: todo.status === 'pending' ? 'in_progress' : todo.status,
      remark: '',
      updatedBy: todo.assignedTo || 'Admin',
    });
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusTodo?._id) return;
    if (!statusForm.remark.trim()) {
      showNotice('error', 'Please enter a remark for this status update.');
      return;
    }

    try {
      setUpdatingStatus(true);
      const res = await fetch(`${API_BASE_URL}/todos/${statusTodo._id}/status`, {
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

      setStatusTodo(null);
      showNotice('success', 'Status & remark updated.');
      await loadTodos();
    } catch {
      showNotice('error', 'Network error while updating status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleToggleArchive = async (todo: ITodo, targetArchived: boolean) => {
    if (!todo._id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/todos/${todo._id}/archive`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isArchived: targetArchived,
          updatedBy: todo.assignedTo || 'Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to update archive state.');
        return;
      }
      if (detailTodo?._id === todo._id) setDetailTodo(null);
      showNotice(
        'success',
        targetArchived
          ? `Task ${todo.todoNo} archived.`
          : `Task ${todo.todoNo} restored to Active.`
      );
      await loadTodos();
    } catch {
      showNotice('error', 'Network error while updating archive state.');
    }
  };

  const handleDeleteTodo = async (todo: ITodo) => {
    if (!todo._id) return;
    const confirmed = window.confirm(`Delete task "${todo.todoNo}: ${todo.title}"?`);
    if (!confirmed) return;

    try {
      const res = await fetch(`${API_BASE_URL}/todos/${todo._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to delete task.');
        return;
      }
      showNotice('success', `Task ${todo.todoNo} deleted.`);
      await loadTodos();
    } catch {
      showNotice('error', 'Network error while deleting task.');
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

  const summaryCards: {
    key: string;
    label: string;
    count: number;
    color: string;
    dot: string;
    icon: React.ElementType;
  }[] = [
    { key: 'all', label: 'All', count: summary.total, color: 'text-slate-700', dot: 'bg-slate-400', icon: ListTodo },
    { key: 'pending', label: 'Pending', count: summary.pending, color: 'text-amber-600', dot: 'bg-amber-500', icon: Clock },
    { key: 'in_progress', label: 'In Progress', count: summary.in_progress, color: 'text-blue-600', dot: 'bg-blue-500', icon: PlayCircle },
    { key: 'on_hold', label: 'On Hold', count: summary.on_hold, color: 'text-purple-600', dot: 'bg-purple-500', icon: PauseCircle },
    { key: 'completed', label: 'Completed', count: summary.completed, color: 'text-emerald-600', dot: 'bg-emerald-500', icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-3">
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5 truncate">
            <ListTodo className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 shrink-0" />
            <span>{showArchived ? 'Archived Tasks' : 'To-Do & Work Tracking'}</span>
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Active / Archived Segmented Toggle */}
          <div className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => {
                setShowArchived(false);
                setStatusFilter('all');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors ${
                !showArchived
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Active
              <span className="text-[10px] text-slate-500 font-medium">{activeCount}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowArchived(true);
                setStatusFilter('all');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors ${
                showArchived
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Archive className="h-3 w-3" />
              Archived
              <span className="text-[10px] text-slate-500 font-medium">{archivedCount}</span>
            </button>
          </div>

          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium shadow-sm transition-colors shrink-0"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            New Task
          </button>
        </div>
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

      {/* Compact Employee (assignedTo) Tabs */}
      <div className="bg-white border border-slate-200 rounded-lg p-1.5 flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setAssigneeTab('all')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
            assigneeTab === 'all'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <User className="h-3 w-3" />
          All
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] leading-4 ${
              assigneeTab === 'all'
                ? 'bg-blue-500 text-white'
                : 'bg-slate-100 text-slate-600'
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
              onClick={() => setAssigneeTab(emp.name)}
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
            onClick={() => setAssigneeTab('__unassigned__')}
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

      {/* Compact Summary Cards (Click to filter) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.key;
          return (
            <button
              key={card.key}
              onClick={() => setStatusFilter(card.key)}
              className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-all bg-white ${
                active
                  ? 'border-blue-500 ring-1 ring-blue-200 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <span className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-slate-600 truncate">
                <Icon className={`h-3.5 w-3.5 shrink-0 ${card.color}`} />
                {card.label}
              </span>
              <span className={`text-base sm:text-lg font-bold leading-none ${card.color}`}>
                {card.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, remark, ref..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Statuses</option>
            {TODO_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TODO_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Priorities</option>
            {TODO_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {TODO_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tasks List Container */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Loading tasks...
          </div>
        ) : todos.length === 0 ? (
          <div className="text-center py-10 px-4">
            {showArchived ? (
              <Archive className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            ) : (
              <ListTodo className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            )}
            <h3 className="text-xs font-semibold text-slate-800">
              {showArchived ? 'No archived tasks' : 'No tasks found'}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {showArchived
                ? 'Tasks you archive will appear here safely and can be restored anytime.'
                : 'Create a task to start tracking status and remarks.'}
            </p>
            {!showArchived && (
              <button
                onClick={handleOpenAddModal}
                className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Task
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Compact Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap w-20">ID</th>
                    <th className="px-2.5 py-2 font-semibold">Task</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Assigned To</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Priority</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Status</th>
                    <th className="px-2.5 py-2 font-semibold">Latest Remark</th>
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Due</th>
                    <th className="px-2.5 py-2 font-semibold text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {todos.map((todo) => {
                    const StatusIcon = STATUS_ICONS[todo.status] || Clock;
                    return (
                      <tr
                        key={todo._id}
                        onClick={() => setDetailTodo(todo)}
                        className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                      >
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                            {todo.todoNo}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[260px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="font-semibold text-slate-900 truncate"
                              title={todo.title}
                            >
                              {todo.title}
                            </span>
                            {todo.relatedRef && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded shrink-0">
                                <Tag className="h-2.5 w-2.5" />
                                {todo.relatedRef}
                              </span>
                            )}
                          </div>
                          {todo.description && (
                            <p
                              className="text-[11px] text-slate-500 truncate mt-0.5"
                              title={todo.description}
                            >
                              {todo.description}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap text-slate-700">
                          {todo.assignedTo ? (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3 w-3 text-slate-400" />
                              {todo.assignedTo}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              PRIORITY_BADGE_STYLES[todo.priority]
                            }`}
                          >
                            {TODO_PRIORITY_LABELS[todo.priority]}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              STATUS_BADGE_STYLES[todo.status]
                            }`}
                          >
                            <StatusIcon className="h-3 w-3" />
                            {TODO_STATUS_LABELS[todo.status]}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 align-middle max-w-[260px]">
                          <p
                            className="text-slate-700 truncate"
                            title={todo.latestRemark || ''}
                          >
                            {todo.latestRemark || '-'}
                          </p>
                          <p className="text-[10px] text-slate-400 whitespace-nowrap">
                            {formatDateTime(todo.updatedAt)} &bull; {todo.statusHistory?.length || 0} log
                          </p>
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap text-[11px] text-slate-600">
                          {formatDateOnly(todo.dueDate)}
                        </td>
                        <td
                          className="px-2.5 py-2 align-middle text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              onClick={() => handleOpenStatusModal(todo)}
                              title="Update Status & Remark"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-medium transition-colors"
                            >
                              <MessageSquarePlus className="h-3 w-3" />
                              Update
                            </button>
                            <button
                              onClick={() => setHistoryTodo(todo)}
                              title="View History"
                              className="p-1 rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <History className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenEditModal(todo)}
                              title="Edit Task"
                              className="p-1 rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            {showArchived ? (
                              <button
                                onClick={() => handleToggleArchive(todo, false)}
                                title="Restore to Active"
                                className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-medium"
                              >
                                <ArchiveRestore className="h-3.5 w-3.5" />
                                Restore
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleArchive(todo, true)}
                                title="Archive Task"
                                className="p-1 rounded text-amber-600 hover:bg-amber-50"
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteTodo(todo)}
                              title="Delete Task"
                              className="p-1 rounded text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Compact Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {todos.map((todo) => {
                const StatusIcon = STATUS_ICONS[todo.status] || Clock;
                return (
                  <div
                    key={todo._id}
                    onClick={() => setDetailTodo(todo)}
                    className="p-3 space-y-2 hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                            {todo.todoNo}
                          </span>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              PRIORITY_BADGE_STYLES[todo.priority]
                            }`}
                          >
                            {TODO_PRIORITY_LABELS[todo.priority]}
                          </span>
                          {todo.relatedRef && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                              <Tag className="h-2.5 w-2.5" />
                              {todo.relatedRef}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 mt-1 break-words">
                          {todo.title}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${
                          STATUS_BADGE_STYLES[todo.status]
                        }`}
                      >
                        <StatusIcon className="h-2.5 w-2.5" />
                        {TODO_STATUS_LABELS[todo.status]}
                      </span>
                    </div>

                    {todo.latestRemark && (
                      <p className="text-[11px] text-slate-600 bg-slate-50 rounded px-2 py-1 line-clamp-2">
                        {todo.latestRemark}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500 min-w-0">
                        {todo.assignedTo && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-2.5 w-2.5 text-slate-400" />
                            {todo.assignedTo}
                          </span>
                        )}
                        {todo.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-2.5 w-2.5 text-slate-400" />
                            {formatDateOnly(todo.dueDate)}
                          </span>
                        )}
                        <span>{formatDateTime(todo.updatedAt)}</span>
                      </div>

                      <div
                        className="inline-flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleOpenStatusModal(todo)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold"
                        >
                          <MessageSquarePlus className="h-3 w-3" />
                          Update
                        </button>
                        <button
                          onClick={() => setHistoryTodo(todo)}
                          title="History"
                          className="p-1 rounded text-slate-500 hover:bg-slate-100"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(todo)}
                          title="Edit"
                          className="p-1 rounded text-slate-500 hover:bg-slate-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        {showArchived ? (
                          <button
                            onClick={() => handleToggleArchive(todo, false)}
                            title="Restore"
                            className="p-1 rounded text-emerald-600 hover:bg-emerald-50"
                          >
                            <ArchiveRestore className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleToggleArchive(todo, true)}
                            title="Archive"
                            className="p-1 rounded text-amber-600 hover:bg-amber-50"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteTodo(todo)}
                          title="Delete"
                          className="p-1 rounded text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Task Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                {editingTodo ? `Edit Task (${editingTodo.todoNo})` : 'Create New Task'}
              </h2>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTodo} className="p-4 sm:p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Task Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Follow up with vendor for quotation"
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Details about the work..."
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) =>
                      setFormData({ ...formData, priority: e.target.value as TodoPriority })
                    }
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {TODO_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {TODO_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                {!editingTodo ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Initial Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value as TodoStatus })
                      }
                      className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {TODO_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {TODO_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      placeholder="Enter new employee name"
                      className="mt-2 w-full px-3 py-1.5 text-xs sm:text-sm border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Related Ref (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.relatedRef}
                    onChange={(e) => setFormData({ ...formData, relatedRef: e.target.value })}
                    placeholder="e.g., PO-104"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {!editingTodo && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  {editingTodo ? 'Add Remark (optional)' : 'Initial Remark (optional)'}
                </label>
                <textarea
                  rows={2}
                  value={formData.remark}
                  onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                  placeholder={
                    editingTodo ? 'Add a note about this edit...' : 'Default: Task created'
                  }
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
                  {editingTodo ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Status & Remark Modal */}
      {statusTodo && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Update Status &amp; Remark
                </h2>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {statusTodo.todoNo} &bull; {statusTodo.title}
                </p>
              </div>
              <button
                onClick={() => setStatusTodo(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateStatus} className="p-4 sm:p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  New Status <span className="text-rose-500">*</span>
                </label>
                <select
                  value={statusForm.status}
                  onChange={(e) =>
                    setStatusForm({ ...statusForm, status: e.target.value as TodoStatus })
                  }
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {TODO_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TODO_STATUS_LABELS[s]}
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
                  placeholder="Write what happened or next action..."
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
                  onClick={() => setStatusTodo(null)}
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

      {/* Task Details Modal (Click Row) */}
      {detailTodo && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setDetailTodo(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                    {detailTodo.todoNo}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                      PRIORITY_BADGE_STYLES[detailTodo.priority]
                    }`}
                  >
                    {TODO_PRIORITY_LABELS[detailTodo.priority]}
                  </span>
                  {(() => {
                    const StatusIcon = STATUS_ICONS[detailTodo.status] || Clock;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          STATUS_BADGE_STYLES[detailTodo.status]
                        }`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {TODO_STATUS_LABELS[detailTodo.status]}
                      </span>
                    );
                  })()}
                  {detailTodo.isArchived && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border bg-slate-100 text-slate-600 border-slate-300">
                      <Archive className="h-3 w-3" />
                      Archived
                    </span>
                  )}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 mt-1.5 break-words">
                  {detailTodo.title}
                </h2>
              </div>
              <button
                onClick={() => setDetailTodo(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* Description */}
              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-1">
                  Description
                </p>
                <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap break-words bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  {detailTodo.description?.trim() ? detailTodo.description : 'No description provided.'}
                </p>
              </div>

              {/* Meta Grid */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Assigned To
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5 flex items-center gap-1">
                    <User className="h-3 w-3 text-slate-400 shrink-0" />
                    <span className="truncate">{detailTodo.assignedTo || 'Unassigned'}</span>
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Related Ref
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5 flex items-center gap-1">
                    <Tag className="h-3 w-3 text-slate-400 shrink-0" />
                    <span className="truncate">{detailTodo.relatedRef || '-'}</span>
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Due Date
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5 flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
                    <span>{formatDateOnly(detailTodo.dueDate)}</span>
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
                    Last Updated
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {formatDateTime(detailTodo.updatedAt)}
                  </p>
                </div>
              </div>

              {/* Latest Remark */}
              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-1">
                  Latest Remark
                </p>
                <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap break-words bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2">
                  {detailTodo.latestRemark || '-'}
                </p>
              </div>

              {/* Status & Remark History */}
              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-2 flex items-center gap-1">
                  <History className="h-3 w-3" />
                  Status History ({detailTodo.statusHistory?.length || 0})
                </p>
                {!detailTodo.statusHistory || detailTodo.statusHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">No history recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {[...detailTodo.statusHistory].reverse().map((entry, idx) => (
                      <div
                        key={entry._id || idx}
                        className="relative pl-4 border-l-2 border-slate-200 pb-0.5"
                      >
                        <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-blue-600" />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              STATUS_BADGE_STYLES[entry.status]
                            }`}
                          >
                            {TODO_STATUS_LABELS[entry.status]}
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

            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] text-slate-400">
                Created: {formatDateTime(detailTodo.createdAt)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    const task = detailTodo;
                    setDetailTodo(null);
                    handleOpenStatusModal(task);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Update Status
                </button>
                <button
                  onClick={() => {
                    const task = detailTodo;
                    setDetailTodo(null);
                    handleOpenEditModal(task);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => handleToggleArchive(detailTodo, !detailTodo.isArchived)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                    detailTodo.isArchived
                      ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700'
                  }`}
                >
                  {detailTodo.isArchived ? (
                    <>
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      Restore
                    </>
                  ) : (
                    <>
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </>
                  )}
                </button>
                <button
                  onClick={() => setDetailTodo(null)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status History Modal */}
      {historyTodo && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-1.5">
                  <History className="h-4 w-4 text-blue-600 shrink-0" />
                  Status &amp; Remark History
                </h2>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {historyTodo.todoNo} &bull; {historyTodo.title}
                </p>
              </div>
              <button
                onClick={() => setHistoryTodo(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
              {!historyTodo.statusHistory || historyTodo.statusHistory.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No history recorded yet.</p>
              ) : (
                [...historyTodo.statusHistory].reverse().map((entry, idx) => (
                  <div
                    key={entry._id || idx}
                    className="relative pl-4 border-l-2 border-slate-200 pb-0.5"
                  >
                    <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-blue-600" />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                          STATUS_BADGE_STYLES[entry.status]
                        }`}
                      >
                        {TODO_STATUS_LABELS[entry.status]}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        by {entry.updatedBy || 'Admin'}
                      </span>
                      <span className="text-[10px] text-slate-400 sm:ml-auto">
                        {formatDateTime(entry.updatedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1 whitespace-pre-wrap">
                      {entry.remark}
                    </p>
                  </div>
                ))
              )}
            </div>
            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setHistoryTodo(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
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

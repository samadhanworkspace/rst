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
    year: 'numeric',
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
    year: 'numeric',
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
      search,
    });
    if (res?.success) {
      setTodos(res.data || []);
      setSummary(res.summary || EMPTY_SUMMARY);
      setAssignees(res.assignees || []);
      setUnassignedCount(res.unassignedCount || 0);
    } else {
      showNotice('error', 'Failed to load tasks from database.');
    }
    setLoading(false);
  }, [statusFilter, priorityFilter, assigneeTab, search]);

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
      showNotice('success', 'Status & remark updated in MongoDB.');
      await loadTodos();
    } catch {
      showNotice('error', 'Network error while updating status.');
    } finally {
      setUpdatingStatus(false);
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
    icon: React.ElementType;
  }[] = [
    { key: 'all', label: 'All Tasks', count: summary.total, color: 'text-slate-700', icon: ListTodo },
    { key: 'pending', label: 'Pending', count: summary.pending, color: 'text-amber-600', icon: Clock },
    { key: 'in_progress', label: 'In Progress', count: summary.in_progress, color: 'text-blue-600', icon: PlayCircle },
    { key: 'on_hold', label: 'On Hold', count: summary.on_hold, color: 'text-purple-600', icon: PauseCircle },
    { key: 'completed', label: 'Completed', count: summary.completed, color: 'text-emerald-600', icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <ListTodo className="h-6 w-6 text-blue-600" />
            To-Do &amp; Work Tracking
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track tasks, update work status with remarks, and view complete history synced with MongoDB Atlas.
          </p>
        </div>
        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between px-4 py-3 rounded-lg border text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            {feedback.message}
          </span>
          <button onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Employee (assignedTo) Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => setAssigneeTab('all')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
            assigneeTab === 'all'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          All Employees
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] ${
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{emp.name}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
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
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              assigneeTab === '__unassigned__'
                ? 'bg-slate-700 text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            <span>Unassigned</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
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

      {/* Summary Cards (Click to filter) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.key;
          return (
            <button
              key={card.key}
              onClick={() => setStatusFilter(card.key)}
              className={`text-left p-4 rounded-xl border transition-all bg-white ${
                active
                  ? 'border-blue-500 ring-2 ring-blue-100 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.color}`} />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-1">{card.count}</p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by task ID, title, remark, assignee, or ref..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Priorities</option>
          {TODO_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {TODO_PRIORITY_LABELS[p]} Priority
            </option>
          ))}
        </select>
      </div>

      {/* Tasks Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            Loading tasks from MongoDB Atlas...
          </div>
        ) : todos.length === 0 ? (
          <div className="text-center py-16 px-4">
            <ListTodo className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-800">No tasks found</h3>
            <p className="text-xs text-slate-500 mt-1">
              Create your first task to start tracking work status and remarks.
            </p>
            <button
              onClick={handleOpenAddModal}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Task
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Task</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Latest Remark</th>
                  <th className="px-4 py-3 font-semibold">Meta</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {todos.map((todo) => {
                  const StatusIcon = STATUS_ICONS[todo.status] || Clock;
                  return (
                    <tr key={todo._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 align-top max-w-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            {todo.todoNo}
                          </span>
                          {todo.relatedRef && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                              <Tag className="h-3 w-3" />
                              {todo.relatedRef}
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-slate-900 mt-1">{todo.title}</p>
                        {todo.description && (
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                            {todo.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                            PRIORITY_BADGE_STYLES[todo.priority]
                          }`}
                        >
                          {TODO_PRIORITY_LABELS[todo.priority]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                            STATUS_BADGE_STYLES[todo.status]
                          }`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {TODO_STATUS_LABELS[todo.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top max-w-xs">
                        <p className="text-xs text-slate-700 whitespace-pre-wrap">
                          {todo.latestRemark || '-'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Updated: {formatDateTime(todo.updatedAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap text-xs text-slate-500 space-y-1">
                        {todo.assignedTo && (
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            <span>{todo.assignedTo}</span>
                          </div>
                        )}
                        {todo.dueDate && (
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span>Due: {formatDateOnly(todo.dueDate)}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          <History className="h-3 w-3" />
                          <span>{todo.statusHistory?.length || 0} updates</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleOpenStatusModal(todo)}
                            title="Update Status & Remark"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium transition-colors"
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                            Update
                          </button>
                          <button
                            onClick={() => setHistoryTodo(todo)}
                            title="View Status History"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                          >
                            <History className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(todo)}
                            title="Edit Task"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteTodo(todo)}
                            title="Delete Task"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Task Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingTodo ? `Edit Task (${editingTodo.todoNo})` : 'Create New Task'}
              </h2>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTodo} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Task Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Follow up with vendor for quotation"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Details about the work..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) =>
                      setFormData({ ...formData, priority: e.target.value as TodoPriority })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Initial Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value as TodoStatus })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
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
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                      className="mt-2 w-full px-3 py-2 text-sm border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Related Ref (optional)
                  </label>
                  <input
                    type="text"
                    value={formData.relatedRef}
                    onChange={(e) => setFormData({ ...formData, relatedRef: e.target.value })}
                    placeholder="e.g., PO-104"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {!editingTodo && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {editingTodo ? 'Add Remark (optional)' : 'Initial Remark (optional)'}
                </label>
                <textarea
                  rows={2}
                  value={formData.remark}
                  onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                  placeholder={
                    editingTodo ? 'Add a note about this edit...' : 'Default: Task created'
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingTodo ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Status & Remark Modal */}
      {statusTodo && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Update Status &amp; Remark</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {statusTodo.todoNo} &bull; {statusTodo.title}
                </p>
              </div>
              <button
                onClick={() => setStatusTodo(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateStatus} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New Status <span className="text-rose-500">*</span>
                </label>
                <select
                  value={statusForm.status}
                  onChange={(e) =>
                    setStatusForm({ ...statusForm, status: e.target.value as TodoStatus })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {TODO_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TODO_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Remark <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={statusForm.remark}
                  onChange={(e) => setStatusForm({ ...statusForm, remark: e.target.value })}
                  placeholder="Write what happened or next action..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Updated By
                </label>
                <input
                  type="text"
                  value={statusForm.updatedBy}
                  onChange={(e) => setStatusForm({ ...statusForm, updatedBy: e.target.value })}
                  placeholder="Admin"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStatusTodo(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                >
                  {updatingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Status Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status History Modal */}
      {historyTodo && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <History className="h-5 w-5 text-blue-600" />
                  Status &amp; Remark History
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {historyTodo.todoNo} &bull; {historyTodo.title}
                </p>
              </div>
              <button
                onClick={() => setHistoryTodo(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              {!historyTodo.statusHistory || historyTodo.statusHistory.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No history recorded yet.</p>
              ) : (
                [...historyTodo.statusHistory].reverse().map((entry, idx) => (
                  <div
                    key={entry._id || idx}
                    className="relative pl-5 border-l-2 border-slate-200 pb-1"
                  >
                    <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-blue-600" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                          STATUS_BADGE_STYLES[entry.status]
                        }`}
                      >
                        {TODO_STATUS_LABELS[entry.status]}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        by {entry.updatedBy || 'Admin'}
                      </span>
                      <span className="text-[11px] text-slate-400 ml-auto">
                        {formatDateTime(entry.updatedAt)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 mt-1.5 whitespace-pre-wrap">
                      {entry.remark}
                    </p>
                  </div>
                ))
              )}
            </div>
            <div className="px-6 py-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setHistoryTodo(null)}
                className="px-4 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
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

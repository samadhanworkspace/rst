'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Search,
  Loader2,
  Clock,
  CheckCircle2,
  AlertCircle,
  History,
  Trash2,
  User,
  Tag,
  Calendar,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  DEFAULT_EMPLOYEES,
  IAssigneeCount,
  ITodo,
  TODO_PRIORITIES,
  TODO_PRIORITY_LABELS,
  TODO_STATUSES,
  TODO_STATUS_LABELS,
} from '@/lib/types';
import { API_BASE_URL, fetchTodos } from '@/lib/api';
import {
  PRIORITY_BADGE_STYLES,
  STATUS_BADGE_STYLES,
  STATUS_ICONS,
  formatDateOnly,
  formatDateTime,
} from '@/lib/todoUi';

const PAGE_SIZE = 25;

export default function ArchivedTodosPage() {
  const [todos, setTodos] = useState<ITodo[]>([]);
  const [assignees, setAssignees] = useState<IAssigneeCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [assignedTo, setAssignedTo] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [detailTodo, setDetailTodo] = useState<ITodo | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const loadArchived = useCallback(async () => {
    setLoading(true);
    const res = await fetchTodos({
      archived: true,
      status: statusFilter,
      priority: priorityFilter,
      assignedTo,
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
      setTodos(res.data || []);
      setAssignees(res.assignees || []);
      setTotal(res.total ?? 0);
      setTotalPages(nextTotalPages);
    } else {
      showNotice('error', 'Failed to load archived tasks.');
    }
    setLoading(false);
  }, [statusFilter, priorityFilter, assignedTo, search, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadArchived();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadArchived]);

  const handleRestore = async (todo: ITodo) => {
    if (!todo._id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/todos/${todo._id}/archive`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isArchived: false,
          updatedBy: todo.assignedTo || 'Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to restore task.');
        return;
      }
      if (detailTodo?._id === todo._id) setDetailTodo(null);
      showNotice('success', `Task ${todo.todoNo} restored to Active.`);
      await loadArchived();
    } catch {
      showNotice('error', 'Network error while restoring task.');
    }
  };

  const handleDelete = async (todo: ITodo) => {
    if (!todo._id) return;
    const confirmed = window.confirm(
      `Permanently delete archived task "${todo.todoNo}: ${todo.title}"?`
    );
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
      if (detailTodo?._id === todo._id) setDetailTodo(null);
      showNotice('success', `Task ${todo.todoNo} deleted permanently.`);
      await loadArchived();
    } catch {
      showNotice('error', 'Network error while deleting task.');
    }
  };

  const employeeOptions = Array.from(
    new Set([...DEFAULT_EMPLOYEES, ...assignees.map((a) => a.name)])
  );

  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5 truncate">
            <Archive className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600 shrink-0" />
            <span>Archived Tasks</span>
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
              {total}
            </span>
          </h1>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Active
        </Link>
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
            placeholder="Search archived ID, title, remark, ref..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="grid grid-cols-3 sm:flex gap-2">
          <select
            value={assignedTo}
            onChange={(e) => {
              setAssignedTo(e.target.value);
              setPage(1);
            }}
            className="px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Employees</option>
            {employeeOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            <option value="__unassigned__">Unassigned</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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

      {/* Archived List Container */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Loading archived tasks...
          </div>
        ) : todos.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Archive className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-xs font-semibold text-slate-800">No archived tasks</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Tasks archived from the Active list will appear here safely.
            </p>
            <Link
              href="/"
              className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Go to Active Tasks
            </Link>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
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
                    <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Archived At</th>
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
                        <td className="px-2.5 py-2 align-middle max-w-[240px]">
                          <p className="text-slate-700 truncate" title={todo.latestRemark || ''}>
                            {todo.latestRemark || '-'}
                          </p>
                        </td>
                        <td className="px-2.5 py-2 align-middle whitespace-nowrap text-[11px] text-slate-500">
                          {formatDateTime(todo.archivedAt || todo.updatedAt)}
                        </td>
                        <td
                          className="px-2.5 py-2 align-middle text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => handleRestore(todo)}
                              title="Restore to Active"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-medium"
                            >
                              <ArchiveRestore className="h-3 w-3" />
                              Restore
                            </button>
                            <button
                              onClick={() => handleDelete(todo)}
                              title="Delete Permanently"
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

            {/* Mobile Card List */}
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
                        <span>Archived: {formatDateTime(todo.archivedAt || todo.updatedAt)}</span>
                      </div>

                      <div
                        className="inline-flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleRestore(todo)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold"
                        >
                          <ArchiveRestore className="h-3 w-3" />
                          Restore
                        </button>
                        <button
                          onClick={() => handleDelete(todo)}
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

            {/* Pagination Footer */}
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
          </>
        )}
      </div>

      {/* Task Details Modal */}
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
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border bg-slate-100 text-slate-600 border-slate-300">
                    <Archive className="h-3 w-3" />
                    Archived
                  </span>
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
              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-1">
                  Description
                </p>
                <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap break-words bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  {detailTodo.description?.trim() ? detailTodo.description : 'No description provided.'}
                </p>
              </div>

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
                    Archived At
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    {formatDateTime(detailTodo.archivedAt || detailTodo.updatedAt)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-1">
                  Latest Remark
                </p>
                <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap break-words bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2">
                  {detailTodo.latestRemark || '-'}
                </p>
              </div>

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
                  onClick={() => handleRestore(detailTodo)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  Restore
                </button>
                <button
                  onClick={() => handleDelete(detailTodo)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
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
    </div>
  );
}

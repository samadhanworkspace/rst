'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ScrollText,
  Search,
  Loader2,
  Building2,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeft,
  Phone,
  MapPin,
  Boxes,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';
import { IStockMovement } from '@/lib/stockTypes';
import { formatDateOnly } from '@/lib/todoUi';

interface PartySummaryRow {
  _id: string;
  partyCode: string;
  name: string;
  phone: string;
  gstNo: string;
  address: string;
  totalCount: number;
  outCount: number;
  inCount: number;
  lastDate: string | null;
}

interface MovementSummary {
  totalEntries: number;
  outCount: number;
  inCount: number;
  uniqueItems: number;
}

const EMPTY_SUMMARY: MovementSummary = {
  totalEntries: 0,
  outCount: 0,
  inCount: 0,
  uniqueItems: 0,
};

function PartyStockContent() {
  const searchParams = useSearchParams();
  const initialPartyId = searchParams.get('partyId') || '';

  const [parties, setParties] = useState<PartySummaryRow[]>([]);
  const [loadingParties, setLoadingParties] = useState(true);
  const [partySearch, setPartySearch] = useState('');
  const [withStockOnly, setWithStockOnly] = useState(false);

  const [selectedParty, setSelectedParty] = useState<PartySummaryRow | null>(null);
  const [movements, setMovements] = useState<IStockMovement[]>([]);
  const [summary, setSummary] = useState<MovementSummary>(EMPTY_SUMMARY);
  const [loadingMoves, setLoadingMoves] = useState(false);
  const [moveSearch, setMoveSearch] = useState('');
  const [moveType, setMoveType] = useState<'all' | 'OUT' | 'IN'>('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadParties = useCallback(async () => {
    setLoadingParties(true);
    try {
      const qs = partySearch.trim() ? `?search=${encodeURIComponent(partySearch.trim())}` : '';
      const res = await fetch(`${API_BASE_URL}/parties/stock-summary${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.success && Array.isArray(data.data)) {
        setParties(data.data);
        if (initialPartyId) {
          const match = data.data.find((p: PartySummaryRow) => p._id === initialPartyId);
          if (match) setSelectedParty((prev) => prev || match);
        }
      }
    } catch {
      setParties([]);
    } finally {
      setLoadingParties(false);
    }
  }, [partySearch, initialPartyId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadParties();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadParties]);

  const loadMovements = useCallback(async () => {
    if (!selectedParty?._id) return;
    setLoadingMoves(true);
    try {
      const params = new URLSearchParams();
      if (moveType !== 'all') params.set('type', moveType);
      if (moveSearch.trim()) params.set('search', moveSearch.trim());
      params.set('page', String(page));
      params.set('limit', '50');
      const res = await fetch(
        `${API_BASE_URL}/parties/${selectedParty._id}/movements?${params.toString()}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data?.success) {
        setMovements(data.data || []);
        setSummary(data.summary || EMPTY_SUMMARY);
        setTotal(data.total ?? 0);
        setTotalPages(Math.max(1, data.totalPages || 1));
      } else {
        setMovements([]);
        setSummary(EMPTY_SUMMARY);
      }
    } catch {
      setMovements([]);
      setSummary(EMPTY_SUMMARY);
    } finally {
      setLoadingMoves(false);
    }
  }, [selectedParty, moveType, moveSearch, page]);

  useEffect(() => {
    if (!selectedParty?._id) return;
    const timer = setTimeout(() => {
      loadMovements();
    }, 150);
    return () => clearTimeout(timer);
  }, [selectedParty, loadMovements]);

  const handleSelectParty = (party: PartySummaryRow) => {
    setSelectedParty(party);
    setMoveSearch('');
    setMoveType('all');
    setPage(1);
  };

  const visibleParties = withStockOnly
    ? parties.filter((p) => p.totalCount > 0)
    : parties;

  const activePartiesCount = parties.filter((p) => p.totalCount > 0).length;

  return (
    <div className="space-y-3">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5">
          <ScrollText className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 shrink-0" />
          <span>Party Stock Ledger</span>
        </h1>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/stock"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
          >
            <Boxes className="h-3.5 w-3.5 text-slate-500" />
            Stock
          </Link>
          <Link
            href="/parties"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
          >
            <Building2 className="h-3.5 w-3.5 text-slate-500" />
            Parties
          </Link>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left: Party List */}
        <div
          className={`lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm ${
            selectedParty ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="p-2.5 border-b border-slate-200 space-y-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={partySearch}
                onChange={(e) => setPartySearch(e.target.value)}
                placeholder="Search party..."
                className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {partySearch && (
                <button
                  type="button"
                  onClick={() => setPartySearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setWithStockOnly(false)}
                className={`py-1 rounded-md transition-colors ${
                  !withStockOnly ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                All ({parties.length})
              </button>
              <button
                type="button"
                onClick={() => setWithStockOnly(true)}
                className={`py-1 rounded-md transition-colors ${
                  withStockOnly ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'
                }`}
              >
                With Stock ({activePartiesCount})
              </button>
            </div>
          </div>

          <div className="max-h-[70vh] overflow-y-auto divide-y divide-slate-100">
            {loadingParties ? (
              <div className="flex items-center justify-center py-10 text-xs text-slate-500 gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                Loading parties...
              </div>
            ) : visibleParties.length === 0 ? (
              <p className="text-center py-10 px-4 text-xs text-slate-400">
                {withStockOnly
                  ? 'No party has stock movements yet.'
                  : 'No matching parties found.'}
              </p>
            ) : (
              visibleParties.map((p) => {
                const isSelected = selectedParty?._id === p._id;
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => handleSelectParty(p)}
                    className={`w-full text-left px-3 py-2.5 transition-colors flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-blue-50 border-l-2 border-blue-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold truncate ${
                          isSelected ? 'text-blue-900' : 'text-slate-900'
                        }`}
                      >
                        {p.name}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate mt-0.5">
                        <span className="font-mono">{p.partyCode}</span>
                        {p.phone ? ` • ${p.phone}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {p.totalCount > 0 ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-800">
                          {p.totalCount}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-300">0</span>
                      )}
                      {p.lastDate && (
                        <p className="text-[9px] text-slate-400 mt-0.5">
                          {formatDateOnly(p.lastDate)}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Selected Party Stock Movements */}
        <div
          className={`lg:col-span-8 xl:col-span-9 space-y-3 ${
            selectedParty ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedParty ? (
            <div className="bg-white border border-slate-200 rounded-xl py-20 px-6 text-center shadow-sm">
              <ScrollText className="h-10 w-10 text-slate-300 mx-auto mb-2.5" />
              <h2 className="text-sm font-semibold text-slate-800">
                Select a Party to view Stock Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Left list se kisi bhi party par click karo — uska saara Stock OUT / IN history ek jagah dikhega.
              </p>
            </div>
          ) : (
            <>
              {/* Selected Party Header Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedParty(null)}
                      className="lg:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 mb-1"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back to Parties
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                        {selectedParty.partyCode}
                      </span>
                      {selectedParty.gstNo && (
                        <span className="text-[10px] font-mono text-slate-500">
                          GST: {selectedParty.gstNo}
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5 break-words">
                      {selectedParty.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
                      {selectedParty.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {selectedParty.phone}
                        </span>
                      )}
                      {selectedParty.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          {selectedParty.address}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Compact KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-500">Total Entries</span>
                    <span className="font-bold text-slate-800">{summary.totalEntries}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-blue-50/70 border border-blue-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-blue-700">Unique Items</span>
                    <span className="font-bold text-blue-800">{summary.uniqueItems}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-rose-50/70 border border-rose-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-rose-700">Stock OUT</span>
                    <span className="font-bold text-rose-700">{summary.outCount}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50/70 border border-emerald-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-emerald-700">Stock IN</span>
                    <span className="font-bold text-emerald-700">{summary.inCount}</span>
                  </div>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={moveSearch}
                    onChange={(e) => {
                      setMoveSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search item code, name, brand, bill/challan, remark..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={moveType}
                  onChange={(e) => {
                    setMoveType(e.target.value as 'all' | 'OUT' | 'IN');
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All (OUT &amp; IN)</option>
                  <option value="OUT">Stock OUT Only</option>
                  <option value="IN">Stock IN Only</option>
                </select>
              </div>

              {/* Movements Table */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                {loadingMoves ? (
                  <div className="flex items-center justify-center py-10 text-xs text-slate-500 gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    Loading movements...
                  </div>
                ) : movements.length === 0 ? (
                  <div className="text-center py-12 px-4 text-xs text-slate-400">
                    No stock movements matched for <span className="font-semibold text-slate-600">{selectedParty.name}</span>.
                  </div>
                ) : (
                  <>
                    {/* Desktop Single-Row Compact Table */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Date</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Type</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Code</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Brand</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Item Name</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Qty</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Bill / Ref</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Remark</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {movements.map((m) => (
                            <tr key={m._id} className="hover:bg-slate-50/80 whitespace-nowrap">
                              <td className="px-2 py-1.5 text-slate-600">
                                {formatDateOnly(m.date)}
                              </td>
                              <td className="px-2 py-1.5">
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                                    m.type === 'IN'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                  }`}
                                >
                                  {m.type === 'IN' ? (
                                    <ArrowDownLeft className="h-2.5 w-2.5" />
                                  ) : (
                                    <ArrowUpRight className="h-2.5 w-2.5" />
                                  )}
                                  {m.type}
                                </span>
                              </td>
                              <td className="px-2 py-1.5 font-mono font-semibold text-slate-700">
                                {m.itemCode}
                              </td>
                              <td
                                className="px-2 py-1.5 text-slate-600 max-w-[100px] truncate"
                                title={m.brand}
                              >
                                {m.brand}
                              </td>
                              <td
                                className="px-2 py-1.5 font-medium text-slate-900 max-w-[280px] truncate"
                                title={m.itemName}
                              >
                                {m.itemName}
                              </td>
                              <td className="px-2 py-1.5 font-semibold text-slate-900">
                                {m.type === 'IN' ? '+' : '-'}
                                {m.enteredQty} {m.enteredUnit}
                                {m.isLoose && (
                                  <span className="ml-1 text-[9px] font-normal text-amber-700">
                                    (Loose)
                                  </span>
                                )}
                              </td>
                              <td
                                className="px-2 py-1.5 text-slate-600 max-w-[140px] truncate"
                                title={m.refNo || ''}
                              >
                                {m.refNo || '-'}
                              </td>
                              <td
                                className="px-2 py-1.5 text-slate-500 max-w-[180px] truncate"
                                title={m.remark || ''}
                              >
                                {m.remark || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Compact Rows */}
                    <div className="sm:hidden divide-y divide-slate-100">
                      {movements.map((m) => (
                        <div key={m._id} className="p-2.5 text-[11px] space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {m.itemName}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                <span className="font-mono">{m.itemCode}</span> &bull; {m.brand} &bull;{' '}
                                {formatDateOnly(m.date)}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                                m.type === 'IN'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {m.type === 'IN' ? '+' : '-'}
                              {m.enteredQty} {m.enteredUnit}
                            </span>
                          </div>
                          {(m.refNo || m.remark) && (
                            <p className="text-[10px] text-slate-600 truncate">
                              {[m.refNo, m.remark].filter(Boolean).join(' • ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                        <span>Total: {total} entries</span>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white disabled:opacity-40"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Prev
                          </button>
                          <span className="text-[11px]">
                            {page}/{totalPages}
                          </span>
                          <button
                            disabled={page >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white disabled:opacity-40"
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PartyStockPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16 text-xs text-slate-500 gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          Loading Party Stock Ledger...
        </div>
      }
    >
      <PartyStockContent />
    </Suspense>
  );
}

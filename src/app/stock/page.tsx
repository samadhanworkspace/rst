'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Boxes,
  Plus,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Edit2,
  Trash2,
  History,
  X,
  AlertTriangle,
  PackageX,
  PackageCheck,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  ScrollText,
} from 'lucide-react';
import { StockImportModal } from '@/components/stock/StockImportModal';
import {
  IStockItem,
  IStockMovement,
  IStockSummary,
  LOOSE_UNITS,
  STOCK_UNITS,
  StockMovementType,
  formatStockBalance,
  isItemLowStock,
} from '@/lib/stockTypes';
import { IParty } from '@/lib/partyTypes';
import { API_BASE_URL, fetchParties, fetchStockItems, fetchStockMovements } from '@/lib/api';
import { formatDateOnly } from '@/lib/todoUi';

const PAGE_SIZE = 25;

const EMPTY_SUMMARY: IStockSummary = {
  totalItems: 0,
  inStock: 0,
  lowStock: 0,
  outOfStock: 0,
};

function todayInputDate() {
  return new Date().toISOString().split('T')[0];
}

export default function StockPage() {
  const [activeTab, setActiveTab] = useState<'items' | 'movements'>('items');

  // Items state
  const [items, setItems] = useState<IStockItem[]>([]);
  const [summary, setSummary] = useState<IStockSummary>(EMPTY_SUMMARY);
  const [brands, setBrands] = useState<string[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('all');
  const [stockState, setStockState] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // All Movements state
  const [movements, setMovements] = useState<IStockMovement[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [moveTypeFilter, setMoveTypeFilter] = useState('all');
  const [moveSearch, setMoveSearch] = useState('');
  const [movePage, setMovePage] = useState(1);
  const [moveTotal, setMoveTotal] = useState(0);
  const [moveTotalPages, setMoveTotalPages] = useState(1);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Add / Edit Item modal
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<IStockItem | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [itemForm, setItemForm] = useState({
    itemCode: '',
    name: '',
    brand: '',
    catalogNo: '',
    unit: 'Box',
    hasLoose: false,
    looseUnit: 'Pcs',
    packSize: '10',
    minStock: '',
    openingMainQty: '',
    openingLooseQty: '',
  });

  // IN / OUT Move modal
  const [moveItem, setMoveItem] = useState<IStockItem | null>(null);
  const [moveType, setMoveType] = useState<StockMovementType>('IN');
  const [savingMove, setSavingMove] = useState(false);
  const [moveForm, setMoveForm] = useState({
    qty: '1',
    unitMode: 'main' as 'main' | 'loose',
    date: todayInputDate(),
    partyOrSupplier: '',
    refNo: '',
    remark: '',
    updatedBy: 'Admin',
  });

  // Search-only Party Master picker for Stock OUT (never dumps full list)
  const [partyQuery, setPartyQuery] = useState('');
  const [partyResults, setPartyResults] = useState<IParty[]>([]);
  const [searchingParties, setSearchingParties] = useState(false);
  const [selectedOutParty, setSelectedOutParty] = useState<IParty | null>(null);
  const [showPartyResults, setShowPartyResults] = useState(false);

  // Item Ledger modal
  const [ledgerItem, setLedgerItem] = useState<IStockItem | null>(null);
  const [ledgerMovements, setLedgerMovements] = useState<IStockMovement[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Excel Bulk Import modal
  const [showImportModal, setShowImportModal] = useState(false);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const loadItems = useCallback(async () => {
    setLoadingItems(true);
    const res = await fetchStockItems({
      search,
      brand: brandFilter,
      stockState,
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
      setBrands(res.brands || []);
      setTotal(res.total ?? 0);
      setTotalPages(nextTotalPages);
    } else {
      showNotice('error', 'Failed to load stock items.');
    }
    setLoadingItems(false);
  }, [search, brandFilter, stockState, page]);

  const loadMovements = useCallback(async () => {
    setLoadingMovements(true);
    const res = await fetchStockMovements({
      type: moveTypeFilter,
      search: moveSearch,
      page: movePage,
      limit: 25,
    });
    if (res?.success) {
      setMovements(res.data || []);
      setMoveTotal(res.total ?? 0);
      setMoveTotalPages(Math.max(1, res.totalPages || 1));
    } else {
      showNotice('error', 'Failed to load stock movements.');
    }
    setLoadingMovements(false);
  }, [moveTypeFilter, moveSearch, movePage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadItems();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadItems]);

  useEffect(() => {
    if (activeTab !== 'movements') return;
    const timer = setTimeout(() => {
      loadMovements();
    }, 200);
    return () => clearTimeout(timer);
  }, [activeTab, loadMovements]);

  const handleOpenAddItem = () => {
    setEditingItem(null);
    setItemForm({
      itemCode: '',
      name: '',
      brand: '',
      catalogNo: '',
      unit: 'Box',
      hasLoose: false,
      looseUnit: 'Pcs',
      packSize: '10',
      minStock: '',
      openingMainQty: '',
      openingLooseQty: '',
    });
    setShowItemModal(true);
  };

  const handleOpenEditItem = (item: IStockItem) => {
    setEditingItem(item);
    setItemForm({
      itemCode: item.itemCode,
      name: item.name,
      brand: item.brand,
      catalogNo: item.catalogNo || '',
      unit: item.unit,
      hasLoose: Boolean(item.hasLoose),
      looseUnit: item.looseUnit || 'Pcs',
      packSize: String(item.packSize > 1 ? item.packSize : 10),
      minStock: item.minStock && item.minStock > 0 ? String(item.minStock) : '',
      openingMainQty: '',
      openingLooseQty: '',
    });
    setShowItemModal(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.itemCode.trim() || !itemForm.name.trim() || !itemForm.brand.trim()) {
      showNotice('error', 'Item Code, Name, and Brand are required.');
      return;
    }

    try {
      setSavingItem(true);
      const isEdit = Boolean(editingItem?._id);
      const url = isEdit
        ? `${API_BASE_URL}/stock/${editingItem!._id}`
        : `${API_BASE_URL}/stock`;
      const method = isEdit ? 'PUT' : 'POST';

      const payload: Record<string, unknown> = {
        itemCode: itemForm.itemCode.trim().toUpperCase(),
        name: itemForm.name.trim(),
        brand: itemForm.brand.trim(),
        catalogNo: itemForm.catalogNo.trim(),
        unit: itemForm.unit,
        hasLoose: itemForm.hasLoose,
        looseUnit: itemForm.hasLoose ? itemForm.looseUnit : '',
        packSize: itemForm.hasLoose ? Number(itemForm.packSize) || 1 : 1,
        minStock: itemForm.minStock ? Number(itemForm.minStock) : 0,
      };

      if (!isEdit) {
        payload.openingMainQty = itemForm.openingMainQty ? Number(itemForm.openingMainQty) : 0;
        payload.openingLooseQty =
          itemForm.hasLoose && itemForm.openingLooseQty ? Number(itemForm.openingLooseQty) : 0;
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to save item.');
        return;
      }

      setShowItemModal(false);
      showNotice('success', isEdit ? 'Item updated.' : `Added ${data.data?.itemCode}.`);
      await loadItems();
    } catch {
      showNotice('error', 'Network error while saving item.');
    } finally {
      setSavingItem(false);
    }
  };

  useEffect(() => {
    if (!moveItem || moveType !== 'OUT' || selectedOutParty) {
      setPartyResults([]);
      return;
    }
    const q = partyQuery.trim();
    if (!q) {
      setPartyResults([]);
      setSearchingParties(false);
      return;
    }
    let cancelled = false;
    setSearchingParties(true);
    const timer = setTimeout(async () => {
      const res = await fetchParties(q);
      if (!cancelled) {
        if (res?.success && Array.isArray(res.data)) {
          setPartyResults(res.data.slice(0, 8));
        } else {
          setPartyResults([]);
        }
        setSearchingParties(false);
        setShowPartyResults(true);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [moveItem, moveType, partyQuery, selectedOutParty]);

  const handleOpenMove = (item: IStockItem, type: StockMovementType) => {
    setMoveItem(item);
    setMoveType(type);
    setPartyQuery('');
    setPartyResults([]);
    setSelectedOutParty(null);
    setShowPartyResults(false);
    setMoveForm({
      qty: '1',
      unitMode: 'main',
      date: todayInputDate(),
      partyOrSupplier: '',
      refNo: '',
      remark: '',
      updatedBy: 'Admin',
    });
  };

  const handleSubmitMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveItem?._id) return;
    const qtyNum = Math.round(Number(moveForm.qty));
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      showNotice('error', 'Enter a valid quantity greater than 0.');
      return;
    }
    if (moveType === 'OUT' && partyQuery.trim() && !selectedOutParty) {
      showNotice('error', 'Please select a party from the Party Master search results.');
      return;
    }

    try {
      setSavingMove(true);
      const res = await fetch(`${API_BASE_URL}/stock/${moveItem._id}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: moveType,
          qty: qtyNum,
          unitMode: moveItem.hasLoose && moveItem.packSize > 1 ? moveForm.unitMode : 'main',
          date: moveForm.date,
          partyOrSupplier: moveForm.partyOrSupplier.trim(),
          refNo: moveForm.refNo.trim(),
          remark: moveForm.remark.trim(),
          updatedBy: moveForm.updatedBy.trim() || 'Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to record movement.');
        return;
      }
      setMoveItem(null);
      showNotice('success', data.message || 'Stock updated.');
      await loadItems();
      if (activeTab === 'movements') await loadMovements();
    } catch {
      showNotice('error', 'Network error while updating stock.');
    } finally {
      setSavingMove(false);
    }
  };

  const handleOpenLedger = async (item: IStockItem) => {
    if (!item._id) return;
    setLedgerItem(item);
    setLedgerMovements([]);
    setLoadingLedger(true);
    try {
      const res = await fetch(`${API_BASE_URL}/stock/${item._id}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setLedgerItem(data.data);
        setLedgerMovements(data.movements || []);
      }
    } catch {
      showNotice('error', 'Failed to load item ledger.');
    } finally {
      setLoadingLedger(false);
    }
  };

  const handleDeleteItem = async (item: IStockItem) => {
    if (!item._id) return;
    const confirmed = window.confirm(
      `Delete "${item.itemCode}: ${item.name}" and its entire movement history?`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`${API_BASE_URL}/stock/${item._id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showNotice('error', data?.message || 'Failed to delete item.');
        return;
      }
      if (ledgerItem?._id === item._id) setLedgerItem(null);
      showNotice('success', `Deleted ${item.itemCode}.`);
      await loadItems();
    } catch {
      showNotice('error', 'Network error while deleting item.');
    }
  };

  // Live preview calculation for Move modal
  const movePackSize =
    moveItem && moveItem.hasLoose && moveItem.packSize > 1 ? moveItem.packSize : 1;
  const moveEnteredQty = Math.max(0, Math.round(Number(moveForm.qty) || 0));
  const moveIsLoose = Boolean(moveItem?.hasLoose && movePackSize > 1 && moveForm.unitMode === 'loose');
  const moveBaseDelta = moveIsLoose ? moveEnteredQty : moveEnteredQty * movePackSize;
  const previewBalance = moveItem
    ? moveType === 'IN'
      ? moveItem.currentQty + moveBaseDelta
      : moveItem.currentQty - moveBaseDelta
    : 0;
  const isOutInsufficient = moveType === 'OUT' && moveItem !== null && previewBalance < 0;

  const summaryCards = [
    { key: 'all', label: 'Total Items', count: summary.totalItems, color: 'text-slate-700', icon: Boxes },
    { key: 'in_stock', label: 'In Stock', count: summary.inStock, color: 'text-emerald-600', icon: PackageCheck },
    { key: 'low_stock', label: 'Low Stock', count: summary.lowStock, color: 'text-amber-600', icon: AlertTriangle },
    { key: 'out_of_stock', label: 'Out of Stock', count: summary.outOfStock, color: 'text-rose-600', icon: PackageX },
  ];

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-1.5 truncate">
          <Boxes className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 shrink-0" />
          <span>Stock In / Out</span>
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('items')}
              className={`px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors ${
                activeTab === 'items'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Items
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('movements')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors ${
                activeTab === 'movements'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <History className="h-3 w-3" />
              Movements
            </button>
          </div>

          <Link
            href="/party-stock"
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors shrink-0"
          >
            <ScrollText className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">Party Ledger</span>
            <span className="sm:hidden">Ledger</span>
          </Link>

          <button
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs sm:text-sm font-medium transition-colors shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Import Excel</span>
            <span className="sm:hidden">Import</span>
          </button>

          <button
            onClick={handleOpenAddItem}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium shadow-sm transition-colors shrink-0"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            New Item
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

      {activeTab === 'items' ? (
        <>
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              const active = stockState === card.key;
              return (
                <button
                  key={card.key}
                  onClick={() => {
                    setStockState(card.key);
                    setPage(1);
                  }}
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

          {/* Clean Prominent Search & Brand Filter */}
          <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-sm flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-blue-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search item code, name, brand..."
                className="w-full pl-9 pr-8 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  title="Clear search"
                  className="p-1 text-slate-400 hover:text-slate-700 absolute right-2 top-1/2 -translate-y-1/2"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={brandFilter}
                onChange={(e) => {
                  setBrandFilter(e.target.value);
                  setPage(1);
                }}
                className="flex-1 sm:flex-none sm:min-w-[140px] px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Brands ({brands.length})</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {(search || brandFilter !== 'all' || stockState !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setBrandFilter('all');
                    setStockState('all');
                    setPage(1);
                  }}
                  className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200 whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Items Table / Cards */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
            {loadingItems ? (
              <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                Loading stock...
              </div>
            ) : items.length === 0 ? (
              <div className="text-center py-12 px-4">
                <Boxes className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <h3 className="text-xs font-semibold text-slate-800">No stock items found</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Add your first item to start tracking Stock In and Stock Out.
                </p>
                <button
                  onClick={handleOpenAddItem}
                  className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Item
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Code</th>
                        <th className="px-2.5 py-2 font-semibold">Item Name</th>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Brand</th>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Pack Info</th>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">Balance Stock</th>
                        <th className="px-2.5 py-2 font-semibold text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item) => {
                        const out = item.currentQty <= 0;
                        const low = isItemLowStock(item);
                        const balanceLabel = formatStockBalance(
                          item.currentQty,
                          item.unit,
                          item.hasLoose,
                          item.looseUnit,
                          item.packSize
                        );
                        return (
                          <tr
                            key={item._id}
                            onClick={() => handleOpenLedger(item)}
                            className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                          >
                            <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                              <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                                {item.itemCode}
                              </span>
                            </td>
                            <td className="px-2.5 py-2 align-middle max-w-[280px]">
                              <p className="font-semibold text-slate-900 truncate" title={item.name}>
                                {item.name}
                              </p>
                              {item.catalogNo && (
                                <p className="text-[10px] text-slate-500 font-mono truncate">
                                  Cat: {item.catalogNo}
                                </p>
                              )}
                            </td>
                            <td className="px-2.5 py-2 align-middle whitespace-nowrap text-slate-700 font-medium">
                              {item.brand}
                            </td>
                            <td className="px-2.5 py-2 align-middle whitespace-nowrap text-[11px] text-slate-500">
                              {item.hasLoose && item.packSize > 1 && item.looseUnit
                                ? `1 ${item.unit} = ${item.packSize} ${item.looseUnit}`
                                : item.unit}
                            </td>
                            <td className="px-2.5 py-2 align-middle whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  out
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : low
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}
                              >
                                {balanceLabel}
                              </span>
                              {item.hasLoose && item.packSize > 1 && item.looseUnit && (
                                <span className="ml-1.5 text-[10px] text-slate-400">
                                  ({item.currentQty} {item.looseUnit})
                                </span>
                              )}
                            </td>
                            <td
                              className="px-2.5 py-2 align-middle text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() => handleOpenMove(item, 'IN')}
                                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold"
                                >
                                  <ArrowDownLeft className="h-3 w-3" />
                                  IN
                                </button>
                                <button
                                  onClick={() => handleOpenMove(item, 'OUT')}
                                  disabled={item.currentQty <= 0}
                                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold disabled:opacity-40"
                                >
                                  <ArrowUpRight className="h-3 w-3" />
                                  OUT
                                </button>
                                <button
                                  onClick={() => handleOpenEditItem(item)}
                                  title="Edit Item"
                                  className="p-1 rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteItem(item)}
                                  title="Delete Item"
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

                {/* Mobile Cards — Instant Stock Visibility */}
                <div className="md:hidden divide-y divide-slate-100">
                  {items.map((item) => {
                    const out = item.currentQty <= 0;
                    const low = isItemLowStock(item);
                    const balanceLabel = formatStockBalance(
                      item.currentQty,
                      item.unit,
                      item.hasLoose,
                      item.looseUnit,
                      item.packSize
                    );
                    return (
                      <div
                        key={item._id}
                        onClick={() => handleOpenLedger(item)}
                        className="p-3 space-y-2 hover:bg-blue-50/40 cursor-pointer transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-semibold text-slate-900 leading-snug line-clamp-2">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="text-[10px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                                {item.itemCode}
                              </span>
                              <span className="text-[11px] font-medium text-slate-600">
                                {item.brand}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                out
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : low
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {out ? 'OUT' : balanceLabel}
                            </span>
                            {item.hasLoose && item.packSize > 1 && item.looseUnit && !out && (
                              <p className="text-[9px] text-slate-400 mt-0.5">
                                {item.currentQty} {item.looseUnit}
                              </p>
                            )}
                          </div>
                        </div>

                        <div
                          className="flex items-center justify-between gap-1.5 pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-[10px] text-slate-400 truncate">
                            {item.hasLoose && item.packSize > 1 && item.looseUnit
                              ? `1 ${item.unit} = ${item.packSize} ${item.looseUnit}`
                              : `Unit: ${item.unit}`}
                          </span>
                          <div className="inline-flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => handleOpenMove(item, 'IN')}
                              className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold"
                            >
                              <ArrowDownLeft className="h-3 w-3" />
                              IN
                            </button>
                            <button
                              onClick={() => handleOpenMove(item, 'OUT')}
                              disabled={item.currentQty <= 0}
                              className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold disabled:opacity-40"
                            >
                              <ArrowUpRight className="h-3 w-3" />
                              OUT
                            </button>
                            <button
                              onClick={() => handleOpenEditItem(item)}
                              className="p-1 rounded text-slate-500 hover:bg-slate-100"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteItem(item)}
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

                {/* Pagination Bar */}
                <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    Showing{' '}
                    <span className="font-semibold text-slate-800">
                      {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
                    </span>
                    –
                    <span className="font-semibold text-slate-800">
                      {Math.min(page * PAGE_SIZE, total)}
                    </span>{' '}
                    of <span className="font-semibold text-slate-800">{total}</span>
                  </span>
                  {totalPages > 1 && (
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
                      <span className="px-1.5 text-[11px] font-medium text-slate-700">
                        {page} / {totalPages}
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
                  )}
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        /* ALL MOVEMENTS TAB */
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={moveSearch}
                onChange={(e) => {
                  setMoveSearch(e.target.value);
                  setMovePage(1);
                }}
                placeholder="Search item code, name, brand, party, ref, remark..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={moveTypeFilter}
              onChange={(e) => {
                setMoveTypeFilter(e.target.value);
                setMovePage(1);
              }}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All (IN &amp; OUT)</option>
              <option value="IN">Stock IN Only</option>
              <option value="OUT">Stock OUT Only</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
            {loadingMovements ? (
              <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-xs">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                Loading movements...
              </div>
            ) : movements.length === 0 ? (
              <div className="text-center py-12 px-4 text-xs text-slate-500">
                No stock movements recorded yet.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Date</th>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Type</th>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Code</th>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Brand</th>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Item Name</th>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Qty</th>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Party / Ref</th>
                        <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {movements.map((m) => {
                        const partyRef = [m.partyOrSupplier, m.refNo].filter(Boolean).join(' • ');
                        return (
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
                            <td className="px-2 py-1.5 text-slate-600 max-w-[110px] truncate" title={m.brand}>
                              {m.brand}
                            </td>
                            <td className="px-2 py-1.5 font-medium text-slate-900 max-w-[340px] truncate" title={m.itemName}>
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
                            <td className="px-2 py-1.5 text-slate-600 max-w-[200px] truncate" title={partyRef}>
                              {partyRef || '-'}
                            </td>
                            <td className="px-2 py-1.5 text-slate-500 max-w-[200px] truncate" title={m.remark || ''}>
                              {m.remark || '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {moveTotalPages > 1 && (
                  <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                    <span>Total: {moveTotal} entries</span>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        disabled={movePage <= 1}
                        onClick={() => setMovePage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Prev
                      </button>
                      <span className="text-[11px]">
                        {movePage}/{moveTotalPages}
                      </span>
                      <button
                        disabled={movePage >= moveTotalPages}
                        onClick={() => setMovePage((p) => Math.min(moveTotalPages, p + 1))}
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
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                {editingItem ? `Edit Item (${editingItem.itemCode})` : 'Add New Stock Item'}
              </h2>
              <button
                onClick={() => setShowItemModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveItem} className="p-4 sm:p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Item Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={itemForm.itemCode}
                    onChange={(e) => setItemForm({ ...itemForm, itemCode: e.target.value })}
                    placeholder="e.g., BR-250-BKR"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm uppercase font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Brand / Make <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={itemForm.brand}
                    onChange={(e) => setItemForm({ ...itemForm, brand: e.target.value })}
                    placeholder="e.g., Borosil"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Item Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                  placeholder="e.g., Borosil Beaker 250ml"
                  className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Catalog No (optional)
                  </label>
                  <input
                    type="text"
                    value={itemForm.catalogNo}
                    onChange={(e) => setItemForm({ ...itemForm, catalogNo: e.target.value })}
                    placeholder="Cat / Part No"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Main Unit <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={itemForm.unit}
                    onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {STOCK_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Low Alert ({itemForm.unit})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.minStock}
                    onChange={(e) => setItemForm({ ...itemForm, minStock: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Loose Unit Setup */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.hasLoose}
                    onChange={(e) => setItemForm({ ...itemForm, hasLoose: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Enable Loose Unit (e.g., 1 Box = 10 Pcs)</span>
                </label>

                {itemForm.hasLoose && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        1 {itemForm.unit} = Qty
                      </label>
                      <input
                        type="number"
                        min="2"
                        required
                        value={itemForm.packSize}
                        onChange={(e) => setItemForm({ ...itemForm, packSize: e.target.value })}
                        placeholder="e.g., 10"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                        Loose Unit Name
                      </label>
                      <select
                        value={itemForm.looseUnit}
                        onChange={(e) => setItemForm({ ...itemForm, looseUnit: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {LOOSE_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {!editingItem && (
                <div className="pt-1">
                  <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                    Opening Stock (Optional)
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-1">
                        {itemForm.unit}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={itemForm.openingMainQty}
                        onChange={(e) =>
                          setItemForm({ ...itemForm, openingMainQty: e.target.value })
                        }
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    {itemForm.hasLoose && (
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-1">
                          Loose ({itemForm.looseUnit})
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={itemForm.openingLooseQty}
                          onChange={(e) =>
                            setItemForm({ ...itemForm, openingLooseQty: e.target.value })
                          }
                          placeholder="0"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingItem}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
                >
                  {savingItem && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingItem ? 'Save Changes' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock IN / OUT Modal */}
      {moveItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-1.5">
                  {moveType === 'IN' ? (
                    <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-rose-600" />
                  )}
                  Stock {moveType}
                </h2>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {moveItem.itemCode} &bull; {moveItem.name}
                </p>
              </div>
              <button
                onClick={() => setMoveItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitMove} className="p-4 sm:p-5 space-y-3">
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-slate-500">Current Stock:</span>
                <span className="font-bold text-slate-900">
                  {formatStockBalance(
                    moveItem.currentQty,
                    moveItem.unit,
                    moveItem.hasLoose,
                    moveItem.looseUnit,
                    moveItem.packSize
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Quantity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    autoFocus
                    value={moveForm.qty}
                    onChange={(e) => setMoveForm({ ...moveForm, qty: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm font-semibold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={moveForm.date}
                    onChange={(e) => setMoveForm({ ...moveForm, date: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {moveItem.hasLoose && moveItem.packSize > 1 && moveItem.looseUnit && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Select Unit (1 {moveItem.unit} = {moveItem.packSize} {moveItem.looseUnit})
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMoveForm({ ...moveForm, unitMode: 'main' })}
                      className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        moveForm.unitMode === 'main'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {moveItem.unit} (Pack)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMoveForm({ ...moveForm, unitMode: 'loose' })}
                      className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        moveForm.unitMode === 'loose'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {moveItem.looseUnit} (Loose)
                    </button>
                  </div>
                </div>
              )}

              {/* Live balance after preview */}
              {moveEnteredQty > 0 && (
                <div
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    isOutInsufficient
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-blue-50/70 text-blue-800 border-blue-200'
                  }`}
                >
                  {isOutInsufficient
                    ? 'Insufficient stock! Reduce quantity.'
                    : `Balance after: ${formatStockBalance(
                        previewBalance,
                        moveItem.unit,
                        moveItem.hasLoose,
                        moveItem.looseUnit,
                        moveItem.packSize
                      )}`}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {moveType === 'IN' ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Supplier (optional)
                    </label>
                    <input
                      type="text"
                      value={moveForm.partyOrSupplier}
                      onChange={(e) =>
                        setMoveForm({ ...moveForm, partyOrSupplier: e.target.value })
                      }
                      placeholder="From supplier"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                ) : (
                  <div className="relative">
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Party (Party Master Search)
                    </label>
                    {selectedOutParty ? (
                      <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs">
                        <span className="font-semibold text-blue-900 truncate">
                          {selectedOutParty.name}
                          <span className="ml-1 text-[10px] font-mono font-normal text-blue-600">
                            {selectedOutParty.partyCode}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOutParty(null);
                            setPartyQuery('');
                            setPartyResults([]);
                            setMoveForm((prev) => ({ ...prev, partyOrSupplier: '' }));
                          }}
                          title="Clear party"
                          className="text-blue-500 hover:text-blue-800 shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={partyQuery}
                            onChange={(e) => {
                              setPartyQuery(e.target.value);
                              setMoveForm((prev) => ({ ...prev, partyOrSupplier: '' }));
                            }}
                            onFocus={() => {
                              if (partyQuery.trim() && partyResults.length > 0) {
                                setShowPartyResults(true);
                              }
                            }}
                            placeholder="Type to search party..."
                            className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          {searchingParties && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500 absolute right-2 top-1/2 -translate-y-1/2" />
                          )}
                        </div>
                        {showPartyResults && partyQuery.trim() && !searchingParties && (
                          <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                            {partyResults.length === 0 ? (
                              <p className="px-3 py-2 text-[11px] text-slate-500">
                                No matching party found in Party Master.
                              </p>
                            ) : (
                              partyResults.map((p) => (
                                <button
                                  key={p._id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedOutParty(p);
                                    setPartyQuery(p.name);
                                    setShowPartyResults(false);
                                    setMoveForm((prev) => ({
                                      ...prev,
                                      partyOrSupplier: p.name,
                                    }));
                                  }}
                                  className="w-full px-2.5 py-2 text-left hover:bg-blue-50 transition-colors"
                                >
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {p.name}
                                  </p>
                                  <p className="text-[10px] text-slate-500 truncate">
                                    {p.partyCode}
                                    {p.phone ? ` • ${p.phone}` : ''}
                                  </p>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Bill / Challan No
                  </label>
                  <input
                    type="text"
                    value={moveForm.refNo}
                    onChange={(e) => setMoveForm({ ...moveForm, refNo: e.target.value })}
                    placeholder="Optional ref"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Remark (optional)
                </label>
                <input
                  type="text"
                  value={moveForm.remark}
                  onChange={(e) => setMoveForm({ ...moveForm, remark: e.target.value })}
                  placeholder="Optional note..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoveItem(null)}
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMove || isOutInsufficient}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white rounded-lg disabled:opacity-50 ${
                    moveType === 'IN'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {savingMove && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Stock {moveType}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Item Ledger Modal */}
      {ledgerItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-2 sm:p-4"
          onClick={() => setLedgerItem(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 px-4 py-2.5 border-b border-slate-200">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                    {ledgerItem.itemCode}
                  </span>
                  <span className="text-[11px] font-medium text-slate-600">
                    {ledgerItem.brand}
                  </span>
                  {ledgerItem.catalogNo && (
                    <span className="text-[10px] font-mono text-slate-400">
                      Cat: {ledgerItem.catalogNo}
                    </span>
                  )}
                  <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                    Balance:{' '}
                    {formatStockBalance(
                      ledgerItem.currentQty,
                      ledgerItem.unit,
                      ledgerItem.hasLoose,
                      ledgerItem.looseUnit,
                      ledgerItem.packSize
                    )}
                  </span>
                </div>
                <h2 className="text-sm font-bold text-slate-900 mt-1 truncate" title={ledgerItem.name}>
                  {ledgerItem.name}
                </h2>
              </div>
              <button
                onClick={() => setLedgerItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 overflow-y-auto flex-1">
              <p className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 mb-2">
                Stock In / Out Ledger ({ledgerMovements.length})
              </p>
              {loadingLedger ? (
                <div className="flex items-center justify-center py-8 text-xs text-slate-500 gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  Loading ledger...
                </div>
              ) : ledgerMovements.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No movements yet.</p>
              ) : (
                <>
                  {/* Compact Single-Row Table (sm+) */}
                  <div className="hidden sm:block border border-slate-200 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Date</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Type</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Qty</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Balance</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Party / Ref</th>
                            <th className="px-2 py-1.5 font-semibold whitespace-nowrap">Remark</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {ledgerMovements.map((m) => {
                            const partyRef = [m.partyOrSupplier, m.refNo].filter(Boolean).join(' • ');
                            return (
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
                                <td className="px-2 py-1.5 font-semibold text-slate-900">
                                  {m.type === 'IN' ? '+' : '-'}
                                  {m.enteredQty} {m.enteredUnit}
                                  {m.isLoose && (
                                    <span className="ml-1 text-[9px] font-normal text-amber-700">
                                      (Loose)
                                    </span>
                                  )}
                                </td>
                                <td className="px-2 py-1.5 font-medium text-slate-700">
                                  {formatStockBalance(
                                    m.balanceAfter,
                                    ledgerItem.unit,
                                    ledgerItem.hasLoose,
                                    ledgerItem.looseUnit,
                                    ledgerItem.packSize
                                  )}
                                </td>
                                <td className="px-2 py-1.5 text-slate-600 max-w-[200px] truncate" title={partyRef}>
                                  {partyRef || '-'}
                                </td>
                                <td className="px-2 py-1.5 text-slate-500 max-w-[220px] truncate" title={m.remark || ''}>
                                  {m.remark || '-'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile Compact Rows (<sm) */}
                  <div className="sm:hidden space-y-1.5">
                    {ledgerMovements.map((m) => (
                      <div
                        key={m._id}
                        className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                              m.type === 'IN'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {m.type === 'IN' ? '+' : '-'}
                            {m.enteredQty} {m.enteredUnit}
                            {m.isLoose ? ' (Loose)' : ''}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatDateOnly(m.date)} &bull; Bal:{' '}
                            <span className="font-semibold text-slate-600">
                              {formatStockBalance(
                                m.balanceAfter,
                                ledgerItem.unit,
                                ledgerItem.hasLoose,
                                ledgerItem.looseUnit,
                                ledgerItem.packSize
                              )}
                            </span>
                          </span>
                        </div>
                        {(m.partyOrSupplier || m.refNo || m.remark) && (
                          <p className="text-[10px] text-slate-600 truncate">
                            {[m.partyOrSupplier, m.refNo, m.remark].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="px-4 py-2 border-t border-slate-200 flex items-center justify-end gap-1.5">
              <button
                onClick={() => {
                  const target = ledgerItem;
                  setLedgerItem(null);
                  handleOpenMove(target, 'IN');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
              >
                <ArrowDownLeft className="h-3.5 w-3.5" />
                IN
              </button>
              <button
                onClick={() => {
                  const target = ledgerItem;
                  setLedgerItem(null);
                  handleOpenMove(target, 'OUT');
                }}
                disabled={ledgerItem.currentQty <= 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium disabled:opacity-40"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                OUT
              </button>
              <button
                onClick={() => setLedgerItem(null)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Excel Bulk Import Modal */}
      {showImportModal && (
        <StockImportModal
          existingItems={items}
          onClose={() => setShowImportModal(false)}
          onImported={async (msg) => {
            setShowImportModal(false);
            showNotice('success', msg);
            await loadItems();
            if (activeTab === 'movements') await loadMovements();
          }}
        />
      )}
    </div>
  );
}

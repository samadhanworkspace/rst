'use client';

import { useState, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Upload,
  Download,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { IStockItem } from '@/lib/stockTypes';
import { API_BASE_URL } from '@/lib/api';

type DuplicateMode = 'skip' | 'add_in' | 'replace';

interface ParsedRow {
  rowNum: number;
  itemCode: string;
  brand: string;
  name: string;
  unit: string;
  qty: number;
  catalogNo: string;
  looseUnit: string;
  packSize: number;
  minStock: number;
  status: 'new' | 'repeat_in' | 'exists' | 'error';
  errorMsg?: string;
}

interface StockImportModalProps {
  existingItems: IStockItem[];
  onClose: () => void;
  onImported: (message: string) => void;
}

function normalizeHeader(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickValue(row: Record<string, unknown>, aliases: string[]): string {
  for (const [k, v] of Object.entries(row)) {
    const norm = normalizeHeader(k);
    if (aliases.includes(norm)) {
      return v === undefined || v === null ? '' : String(v).trim();
    }
  }
  return '';
}

export function StockImportModal({
  existingItems,
  onClose,
  onImported,
}: StockImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>('add_in');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const [existingCodes, setExistingCodes] = useState<Set<string>>(
    () => new Set(existingItems.map((i) => i.itemCode.toUpperCase()))
  );

  // Fetch all existing itemCodes (lightweight string list) since main table is paginated
  useEffect(() => {
    fetch(`${API_BASE_URL}/stock?codesOnly=true`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.codes)) {
          setExistingCodes(new Set(data.codes.map((c: string) => String(c).toUpperCase())));
        }
      })
      .catch(() => {});
  }, []);

  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        Company: 'Borosil',
        Code: '3364042',
        'Item Name': 'Mono Quartz Distillation Unit (Manual), Quartz Condenser, 2.5 LPH',
        Unit: 'Pcs',
        Qty: 1,
        'Catalog No': '',
        'Loose Unit': '',
        'Pack Size': '',
        'Min Stock': '',
      },
      {
        Company: 'Borosil',
        Code: '1000D21',
        'Item Name': 'Beaker 250ml Low Form (Example with Loose)',
        Unit: 'Box',
        Qty: 2,
        'Catalog No': '1000D21',
        'Loose Unit': 'Pcs',
        'Pack Size': 10,
        'Min Stock': 1,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = [
      { wch: 14 },
      { wch: 14 },
      { wch: 52 },
      { wch: 8 },
      { wch: 8 },
      { wch: 14 },
      { wch: 12 },
      { wch: 10 },
      { wch: 10 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stock');
    XLSX.writeFile(wb, 'RST_Stock_Template.xlsx');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setError('Excel file has no sheets.');
        setRows([]);
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[firstSheet],
        { defval: '' }
      );

      if (rawRows.length === 0) {
        setError('No data rows found in the selected file.');
        setRows([]);
        return;
      }

      const seenInSheet = new Set<string>();
      const parsed: ParsedRow[] = rawRows
        .map((raw, idx) => {
          const brand = pickValue(raw, ['company', 'brand', 'make', 'manufacturer']);
          const itemCode = pickValue(raw, ['code', 'itemcode', 'sku', 'partcode']).toUpperCase();
          const name = pickValue(raw, ['itemname', 'name', 'description', 'item', 'productname']);
          const unit = pickValue(raw, ['unit', 'uom', 'mainunit']) || 'Pcs';
          const qtyStr = pickValue(raw, ['qty', 'quantity', 'stock', 'openingqty', 'openingstock']);
          const catalogNo = pickValue(raw, ['catalogno', 'catno', 'partno', 'catalougeno']);
          const looseUnit = pickValue(raw, ['looseunit', 'subunit', 'loose']);
          const packSizeStr = pickValue(raw, ['packsize', 'unitsperpack', 'conversion', 'qtyperpack']);
          const minStockStr = pickValue(raw, ['minstock', 'lowstock', 'alertqty', 'minalert']);

          const qtyNum = qtyStr === '' ? 0 : Number(qtyStr.replace(/,/g, ''));
          const packSizeNum = packSizeStr === '' ? 0 : Number(packSizeStr.replace(/,/g, ''));
          const minStockNum = minStockStr === '' ? 0 : Number(minStockStr.replace(/,/g, ''));

          let errorMsg = '';
          if (!itemCode) errorMsg = 'Missing Code';
          else if (!brand) errorMsg = 'Missing Company';
          else if (!name) errorMsg = 'Missing Item Name';
          else if (!Number.isFinite(qtyNum) || qtyNum < 0) errorMsg = 'Invalid Qty';

          let status: ParsedRow['status'];
          if (errorMsg) {
            status = 'error';
          } else if (existingCodes.has(itemCode)) {
            status = 'exists';
          } else if (seenInSheet.has(itemCode)) {
            status = 'repeat_in';
          } else {
            seenInSheet.add(itemCode);
            status = 'new';
          }

          return {
            rowNum: idx + 2,
            itemCode,
            brand,
            name,
            unit,
            qty: Number.isFinite(qtyNum) && qtyNum >= 0 ? Math.round(qtyNum) : 0,
            catalogNo,
            looseUnit,
            packSize: Number.isFinite(packSizeNum) && packSizeNum >= 2 ? Math.round(packSizeNum) : 1,
            minStock: Number.isFinite(minStockNum) && minStockNum > 0 ? minStockNum : 0,
            status,
            errorMsg,
          };
        })
        .filter((r) => r.itemCode || r.brand || r.name); // ignore completely empty trailing rows

      if (parsed.length === 0) {
        setError('Could not read any rows. Please check column headers (Company, Code, Item Name, Unit, Qty).');
      }
      setRows(parsed);
    } catch {
      setError('Failed to read file. Please upload a valid .xlsx, .xls, or .csv file.');
      setRows([]);
    }
  };

  const newCount = rows.filter((r) => r.status === 'new').length;
  const repeatInCount = rows.filter((r) => r.status === 'repeat_in').length;
  const existsCount = rows.filter((r) => r.status === 'exists').length;
  const errorCount = rows.filter((r) => r.status === 'error').length;
  const validRows = rows.filter((r) => r.status !== 'error');

  const handleConfirmImport = async () => {
    if (validRows.length === 0) {
      setError('No valid rows to import.');
      return;
    }

    try {
      setImporting(true);
      setError('');
      const res = await fetch(`${API_BASE_URL}/stock/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duplicateMode,
          rows: validRows.map((r) => ({
            itemCode: r.itemCode,
            brand: r.brand,
            name: r.name,
            unit: r.unit,
            qty: r.qty,
            catalogNo: r.catalogNo,
            looseUnit: r.looseUnit,
            packSize: r.packSize,
            minStock: r.minStock,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.message || 'Import failed.');
        return;
      }
      onImported(data.message || 'Stock imported successfully.');
    } catch {
      setError('Network error during import.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-1.5">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
              Import Stock from Excel / CSV
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Columns: Company, Code, Item Name, Unit, Qty (optional: Catalog No, Loose Unit, Pack Size, Min Stock)
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
          {/* File Picker + Template Download */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-dashed border-slate-300 rounded-lg p-3">
            <div className="flex items-center gap-2 min-w-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                Choose Excel / CSV
              </button>
              <span className="text-xs text-slate-600 truncate">
                {fileName || 'No file selected'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Sample Template
            </button>
          </div>

          {/* Duplicate Mode */}
          <div className="bg-white border border-slate-200 rounded-lg p-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-700">If Code already exists:</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'add_in', label: 'Add as Stock IN (+Qty)' },
                { key: 'skip', label: 'Skip Existing' },
                { key: 'replace', label: 'Replace Qty' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDuplicateMode(opt.key as DuplicateMode)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                    duplicateMode === opt.key
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Preview Summary & Table */}
          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  Total: {rows.length}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  New: {newCount}
                </span>
                {repeatInCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    +IN (Repeat): {repeatInCount}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  Existing: {existsCount}
                </span>
                {errorCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                    Errors: {errorCount}
                  </span>
                )}
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5">Row</th>
                        <th className="px-2 py-1.5">Status</th>
                        <th className="px-2 py-1.5">Company</th>
                        <th className="px-2 py-1.5">Code</th>
                        <th className="px-2 py-1.5">Item Name</th>
                        <th className="px-2 py-1.5">Unit</th>
                        <th className="px-2 py-1.5">Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.slice(0, 100).map((r) => (
                        <tr
                          key={r.rowNum}
                          className={
                            r.status === 'error'
                              ? 'bg-rose-50/60'
                              : r.status === 'repeat_in'
                                ? 'bg-blue-50/40'
                                : r.status === 'exists'
                                  ? 'bg-amber-50/40'
                                  : ''
                          }
                        >
                          <td className="px-2 py-1.5 text-slate-400">{r.rowNum}</td>
                          <td className="px-2 py-1.5 whitespace-nowrap">
                            {r.status === 'new' && (
                              <span className="text-emerald-700 font-semibold">New</span>
                            )}
                            {r.status === 'repeat_in' && (
                              <span className="text-blue-700 font-semibold">+IN (Repeat)</span>
                            )}
                            {r.status === 'exists' && (
                              <span className="text-amber-700 font-semibold">
                                {duplicateMode === 'add_in' ? 'Exists (+IN)' : 'Exists'}
                              </span>
                            )}
                            {r.status === 'error' && (
                              <span className="text-rose-700 font-semibold">{r.errorMsg}</span>
                            )}
                          </td>
                          <td className="px-2 py-1.5 font-medium text-slate-700">{r.brand || '-'}</td>
                          <td className="px-2 py-1.5 font-mono text-slate-800">{r.itemCode || '-'}</td>
                          <td className="px-2 py-1.5 max-w-[240px] truncate text-slate-700" title={r.name}>
                            {r.name || '-'}
                          </td>
                          <td className="px-2 py-1.5 text-slate-600">{r.unit}</td>
                          <td className="px-2 py-1.5 font-semibold text-slate-900">{r.qty}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {rows.length > 100 && (
                  <p className="px-3 py-1.5 text-[10px] text-slate-500 bg-slate-50 border-t border-slate-200">
                    Showing first 100 of {rows.length} rows in preview (all {validRows.length} valid rows will be imported).
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing || validRows.length === 0}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium disabled:opacity-50"
          >
            {importing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            Import {validRows.length > 0 ? `${validRows.length} Rows` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}

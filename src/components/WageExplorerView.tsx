import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import type { IslandGroup, WageDatasetPayload, WageLevel, WageRecord } from '../types/wage';
import {
  filterAndSortWages,
  formatIdr,
  serializeWagesToCsv,
  type WageFilterOptions,
} from '../utils/wageEngine';

interface WageExplorerViewProps {
  dataset: WageDatasetPayload;
  filters: WageFilterOptions;
  onFiltersChange: (next: WageFilterOptions) => void;
  onSelectRecord: (record: WageRecord) => void;
}

const ISLANDS: Array<'ALL' | IslandGroup> = [
  'ALL',
  'Sumatra',
  'Java',
  'Bali & Nusa Tenggara',
  'Kalimantan',
  'Sulawesi',
  'Maluku',
  'Papua',
];

const PAGE_SIZE = 25;

export function WageExplorerView({
  dataset,
  filters,
  onFiltersChange,
  onSelectRecord,
}: WageExplorerViewProps) {
  const [page, setPage] = useState(1);

  const provinceNames = useMemo(
    () => [...dataset.provinces].map((p) => p.province).sort((a, b) => a.localeCompare(b)),
    [dataset.provinces]
  );

  const filteredRecords = useMemo(
    () => filterAndSortWages(dataset.records, filters),
    [dataset.records, filters]
  );

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageSlice = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  const updateFilters = (patch: Partial<WageFilterOptions>) => {
    setPage(1);
    onFiltersChange({ ...filters, ...patch });
  };

  const resetFilters = () => {
    setPage(1);
    onFiltersChange({
      level: 'ALL',
      province: 'ALL',
      island: 'ALL',
      search: '',
      sortBy: 'wage_desc',
    });
  };

  const handleDownloadFilteredCsv = () => {
    const csv = serializeWagesToCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `indonesia-minimum-wage-2027-${filters.level.toLowerCase()}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const levelTabs: Array<{ id: 'ALL' | WageLevel; label: string; count: number }> = [
    { id: 'ALL', label: 'All Levels', count: dataset.totals.allRecords },
    { id: 'UMP', label: 'UMP · Province', count: dataset.totals.umpCount },
    { id: 'UMK', label: 'UMK · Regency/City', count: dataset.totals.umkCount },
    { id: 'UMSP', label: 'UMSP · Prov. Sector', count: dataset.totals.umspCount },
    { id: 'UMSK', label: 'UMSK · City Sector', count: dataset.totals.umskCount },
  ];

  const hasActiveFilters =
    filters.level !== 'ALL' ||
    filters.province !== 'ALL' ||
    filters.island !== 'ALL' ||
    filters.search.trim().length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label="Filter by administrative wage level"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start"
        >
          {levelTabs.map((tab) => {
            const active = filters.level === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateFilters({ level: tab.id })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="ml-1.5 font-mono tabular-nums text-[11px] text-slate-500">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label
                htmlFor="wage-search-input"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Search area, province, KBLI, or decree
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="wage-search-input"
                  type="search"
                  value={filters.search}
                  onChange={(e) => updateFilters({ search: e.target.value })}
                  placeholder="e.g. Surabaya, Bekasi, Papua, 25920..."
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F4C81] focus:ring-1 focus:ring-[#0F4C81]"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="province-filter-select"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Province (38 total)
              </label>
              <select
                id="province-filter-select"
                value={filters.province}
                onChange={(e) => updateFilters({ province: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#0F4C81] focus:ring-1 focus:ring-[#0F4C81]"
              >
                <option value="ALL">All 38 Provinces</option>
                {provinceNames.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="island-filter-select"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Island group
              </label>
              <select
                id="island-filter-select"
                value={filters.island}
                onChange={(e) => updateFilters({ island: e.target.value as 'ALL' | IslandGroup })}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#0F4C81] focus:ring-1 focus:ring-[#0F4C81]"
              >
                {ISLANDS.map((isl) => (
                  <option key={isl} value={isl}>
                    {isl === 'ALL' ? 'All Islands' : isl}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="sort-order-select"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Sort by
                </label>
                <select
                  id="sort-order-select"
                  value={filters.sortBy}
                  onChange={(e) =>
                    updateFilters({ sortBy: e.target.value as WageFilterOptions['sortBy'] })
                  }
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#0F4C81] focus:ring-1 focus:ring-[#0F4C81]"
                >
                  <option value="wage_desc">Wage: High to Low</option>
                  <option value="wage_asc">Wage: Low to High</option>
                  <option value="area_asc">Area Name: A to Z</option>
                  <option value="yoy_desc">YoY / Premium: High to Low</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleDownloadFilteredCsv}
                disabled={filteredRecords.length === 0}
                aria-label="Export filtered rows to CSV"
                title="Export filtered rows to CSV"
                className="h-10 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div>
              Showing{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {filteredRecords.length}
              </span>{' '}
              matching records
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-3 text-[#0F4C81] font-medium hover:underline"
                >
                  Reset filters
                </button>
              )}
            </div>
            <div className="text-slate-500">
              Click any row to inspect Governor Decree PDF &amp; verification notes
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {pageSlice.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              No minimum wage records match your filter
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Try clearing the search query or switching to All Levels. Remember that regencies without a separate UMK decree legally default to their province&apos;s UMP.
            </p>
            <div>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-md transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th scope="col" className="py-2.5 px-4">Area &amp; Province</th>
                    <th scope="col" className="py-2.5 px-4">Level / Sector</th>
                    <th scope="col" className="py-2.5 px-4 text-right">FY 2027 Wage (IDR)</th>
                    <th scope="col" className="py-2.5 px-4 text-right">YoY / Premium</th>
                    <th scope="col" className="py-2.5 px-4">Decree &amp; Source</th>
                    <th scope="col" className="py-2.5 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {pageSlice.map((record) => {
                    const metricText =
                      record.yoyChangePct !== undefined
                        ? `${record.yoyChangePct > 0 ? '+' : ''}${record.yoyChangePct.toFixed(2)}% YoY`
                        : record.sectoralPremiumPct !== undefined
                          ? `+${record.sectoralPremiumPct.toFixed(2)}% vs base`
                          : '—';

                    return (
                      <tr
                        key={record.id}
                        className="hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="py-2.5 px-4 align-middle">
                          <div className="font-medium text-slate-900">{record.areaName}</div>
                          <div className="text-xs text-slate-500">
                            {record.province} · {record.island}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 align-middle max-w-xs">
                          <div className="text-xs font-semibold text-slate-800">
                            {record.level}
                            <span className="font-normal text-slate-500"> · {record.adminTier}</span>
                          </div>
                          {record.sectorName && (
                            <div className="text-xs text-slate-500 truncate mt-0.5" title={record.sectorName}>
                              {record.kbliCode ? (
                                <span className="font-mono tabular-nums text-slate-700 mr-1.5">
                                  KBLI {record.kbliCode}
                                </span>
                              ) : null}
                              {record.sectorName}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 align-middle text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatIdr(record.wageIdr)}
                        </td>
                        <td className="py-2.5 px-4 align-middle text-right font-mono tabular-nums text-xs whitespace-nowrap text-emerald-700">
                          {metricText}
                        </td>
                        <td className="py-2.5 px-4 align-middle max-w-[240px]">
                          <div className="text-xs text-slate-800 truncate" title={record.decreeNumber}>
                            {record.decreeNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {record.origin === 'calcuid-live'
                              ? 'Live calcuid SK'
                              : record.origin === 'kemnaker-verified-baseline'
                                ? 'Kemnaker UMP'
                                : 'Verified Kepgub'}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 align-middle text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectRecord(record)}
                            aria-label={`Inspect decree for ${record.areaName} ${record.level}`}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] hover:bg-sky-50 rounded-md transition-colors"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="font-mono tabular-nums">
                Page {safePage} of {totalPages} ({filteredRecords.length}{' '}
                {filteredRecords.length === 1 ? 'row' : 'rows'})
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-md font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-md font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

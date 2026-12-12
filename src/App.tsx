import { useCallback, useEffect, useState } from 'react';
import {
  Database,
  Download,
  GitBranch,
  Map,
  Menu,
  RefreshCw,
  Scale,
  ScanText,
  Table2,
  X,
} from 'lucide-react';
import { ExecutiveAuditStrip } from './components/ExecutiveAuditStrip';
import { WageExplorerView } from './components/WageExplorerView';
import { ProvincesTableView } from './components/ProvincesTableView';
import { DatasetProvenanceView } from './components/DatasetProvenanceView';
import { SalaryCheckerView } from './components/SalaryCheckerView';
import { OcrPipelineView } from './components/OcrPipelineView';
import { WageWatcherView } from './components/WageWatcherView';
import { ManualPdfSamplingSection } from './components/ManualPdfSamplingSection';
import { RecordDetailDrawer } from './components/RecordDetailDrawer';
import type { WageDatasetPayload, WageRecord } from './types/wage';
import type { WageFilterOptions } from './utils/wageEngine';

type NavView = 'explorer' | 'provinces' | 'provenance' | 'checker' | 'ocr' | 'watcher';

const VIEW_META: Record<NavView, { title: string; breadcrumb: string; subtitle: string }> = {
  explorer: {
    title: 'Multi-Level Wage Explorer',
    breadcrumb: 'Wage Explorer',
    subtitle:
      'Browse and filter statutory minimum wages across all 4 Indonesian administrative tiers: UMP, UMK, UMSP, and UMSK.',
  },
  provinces: {
    title: '38 Provinces Statutory UMP Comparison',
    breadcrumb: '38 Provinces (UMP)',
    subtitle:
      'Complete FY 2026 vs FY 2027 provincial wage floors across all 38 provinces (514 regencies/cities nationwide).',
  },
  provenance: {
    title: 'Dataset Sources, Freshness & Automation Audit',
    breadcrumb: 'Dataset & Freshness',
    subtitle:
      'Direct verification of where Indonesian wage datasets live, FY 2026 vs FY 2027 recency, and why government updates remain manual.',
  },
  checker: {
    title: 'Statutory Salary Compliance Checker',
    breadcrumb: 'Salary Checker',
    subtitle:
      'Verify whether a monthly base salary meets the binding provincial, regency/city, or sectoral KBLI minimum wage.',
  },
  ocr: {
    title: 'Official Decree PDF Repository & Compliance OCR Pipeline',
    breadcrumb: 'Decree OCR Pipeline',
    subtitle:
      'Centralized Indonesian SK Gubernur PDFs with zero-cost digital-born extraction, Gemini multimodal Vision OCR for scanned decrees, and national OCR cost modeling.',
  },
  watcher: {
    title: 'Indonesia Minimum Wage Watcher Workflow',
    breadcrumb: 'Wage Watcher',
    subtitle:
      'Automated decree monitoring workflow, Mermaid.js pipeline diagrams, 5-gate 514-city compliance verification, and persisted audit runs.',
  },
};

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('explorer');
  const [dataset, setDataset] = useState<WageDatasetPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [selectedRecord, setSelectedRecord] = useState<WageRecord | null>(null);
  const [checkerRecordId, setCheckerRecordId] = useState<string | undefined>(undefined);

  const [filters, setFilters] = useState<WageFilterOptions>({
    level: 'ALL',
    province: 'ALL',
    island: 'ALL',
    search: '',
    sortBy: 'wage_desc',
  });

  const fetchDataset = useCallback(async (force = false) => {
    if (force) {
      setIsSyncing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    try {
      const response = await fetch(force ? '/api/wages/live?force=1' : '/api/wages/live', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }
      const data = (await response.json()) as WageDatasetPayload;
      setDataset(data);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load minimum wage dataset from server.'
      );
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDataset(false);
  }, [fetchDataset]);

  const handleDrillDownProvince = (provinceName: string) => {
    setFilters({
      level: 'ALL',
      province: provinceName,
      island: 'ALL',
      search: '',
      sortBy: 'wage_desc',
    });
    setActiveView('explorer');
  };

  const handleCheckSalaryFromDrawer = (record: WageRecord) => {
    setCheckerRecordId(record.id);
    setSelectedRecord(null);
    setActiveView('checker');
  };

  const navItems: Array<{ id: NavView; label: string; icon: typeof Table2 }> = [
    { id: 'explorer', label: 'Wage Explorer', icon: Table2 },
    { id: 'provinces', label: '38 Provinces (UMP)', icon: Map },
    { id: 'ocr', label: 'Decree OCR Pipeline', icon: ScanText },
    { id: 'watcher', label: 'Wage Watcher', icon: GitBranch },
    { id: 'provenance', label: 'Dataset & Freshness', icon: Database },
    { id: 'checker', label: 'Salary Checker', icon: Scale },
  ];

  const meta = VIEW_META[activeView];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveView('explorer');
            setMobileNavOpen(false);
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          UpahID
        </a>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Primary workspace navigation" className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileNavOpen(false);
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-sky-50 text-[#0F4C81]'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
        <div className="font-medium text-slate-700">Registry Scope</div>
        {dataset ? (
          <div className="font-mono tabular-nums text-[11px] leading-relaxed text-slate-600">
            <div>{dataset.totals.allRecords} total records</div>
            <div>{dataset.totals.umpCount} UMP · {dataset.totals.umkCount} UMK</div>
            <div>{dataset.totals.umspCount} UMSP · {dataset.totals.umskCount} UMSK</div>
            <div className="pt-1 text-slate-500">Feed v{dataset.upstream.upstreamVersion}</div>
          </div>
        ) : (
          <div className="text-[11px] text-slate-400">Loading registry metrics...</div>
        )}
      </div>
    </div>
  );

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex">
      <aside className="hidden lg:block w-64 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-slate-900/35"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="w-64 bg-white h-full border-r border-slate-200">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 rounded-md text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Indonesia Minimum Wage
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">{meta.breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/api/wages/export-514-cities.csv"
              download="indonesia_city_minimum_wage_2027.csv"
              aria-label="Export 514-city FY 2027 minimum wage CSV (city,minimum_wage)"
              className="px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                <span className="hidden sm:inline">Export </span>CSV
              </span>
            </a>
            <button
              type="button"
              onClick={() => void fetchDataset(true)}
              disabled={isSyncing || isLoading}
              aria-label="Sync live upstream dataset"
              className="px-3 sm:px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-60 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {isSyncing ? (
                  'Syncing...'
                ) : (
                  <>
                    Sync<span className="hidden sm:inline"> Live</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1280px] w-full mx-auto space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{meta.title}</h1>
            <p className="text-sm text-slate-600 max-w-3xl">{meta.subtitle}</p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-red-900"
            >
              <div>
                <span className="font-semibold">Failed to fetch dataset: </span>
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchDataset(true)}
                className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md"
              >
                Retry Live Fetch
              </button>
            </div>
          )}

          {dataset?.upstream.liveFetchError && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-xs text-amber-900">
              <strong>Live upstream fallback active:</strong> {dataset.upstream.liveFetchError}
            </div>
          )}

          {activeView === 'watcher' ? (
            <WageWatcherView />
          ) : isLoading && !dataset ? (
            <div className="space-y-4" aria-label="Loading minimum wage dataset">
              <div className="h-32 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-11 px-4 flex items-center gap-4">
                    <div className="h-3.5 w-44 bg-slate-200 rounded animate-pulse" />
                    <div className="h-3.5 w-28 bg-slate-100 rounded animate-pulse" />
                    <div className="h-3.5 w-24 bg-slate-200 rounded animate-pulse ml-auto" />
                  </div>
                ))}
              </div>
            </div>
          ) : dataset ? (
            <>
              {activeView === 'explorer' && (
                <>
                  <ExecutiveAuditStrip
                    dataset={dataset}
                    onOpenProvenance={() => setActiveView('provenance')}
                  />
                  <ManualPdfSamplingSection />
                  <WageExplorerView
                    dataset={dataset}
                    filters={filters}
                    onFiltersChange={setFilters}
                    onSelectRecord={setSelectedRecord}
                  />
                </>
              )}

              {activeView === 'provinces' && (
                <ProvincesTableView
                  dataset={dataset}
                  onDrillDownProvince={handleDrillDownProvince}
                />
              )}

              {activeView === 'provenance' && (
                <DatasetProvenanceView
                  dataset={dataset}
                  isSyncing={isSyncing}
                  onForceSync={() => void fetchDataset(true)}
                />
              )}

              {activeView === 'checker' && (
                <SalaryCheckerView
                  key={checkerRecordId ?? 'default'}
                  dataset={dataset}
                  initialRecordId={checkerRecordId}
                />
              )}

              {activeView === 'ocr' && <OcrPipelineView dataset={dataset} />}
            </>
          ) : null}
        </main>
      </div>

      <RecordDetailDrawer
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onCheckSalary={handleCheckSalaryFromDrawer}
      />
    </div>
  );
}

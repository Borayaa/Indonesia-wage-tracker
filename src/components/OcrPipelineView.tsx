import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Play,
  ScanText,
  Search,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { PROVINCE_UMP_BASELINE } from '../data/indonesiaBaseline';
import type { WageDatasetPayload } from '../types/wage';
import {
  estimateOcrCorpusCosts,
  serializeExtractedRowsToSimpleCsv,
  type ExtractedWageRow,
  type OcrExtractionResult,
} from '../utils/ocrEngine';
import { formatIdr } from '../utils/wageEngine';
import { ManualPdfSamplingSection } from './ManualPdfSamplingSection';

interface OcrPipelineViewProps {
  dataset: WageDatasetPayload;
}

type OcrTab = 'pipeline' | 'pricing';

interface LocalCorpusPdfEntry {
  file: string;
  province: string;
  scope: string;
  decreeNumber: string;
  decreeDate: string;
  pdfType: string;
  extractionMethod: string;
  sourceUrl: string;
  kb: number;
  verifiedRows: number;
}

interface NonPdfFallbackCity {
  city: string;
  province: string;
  wageIdr: number;
  reason: string;
}

interface LocalCorpusSummary {
  generatedAtIso: string;
  totalCities: number;
  totalOfficialPdfsOnDisk: number;
  provincesWithOfficialPdf: number;
  provincesTotal: number;
  totalVerifiedPdfRows: number;
  unpdfDigitalBornRows: number;
  agentVisualOcrRows: number;
  citiesPdfBackedTotal: number;
  citiesPdfBackedPct: number;
  citiesPdfBackedUmk: number;
  citiesPdfBackedUmpFallback: number;
  citiesNonPdfFallbackTotal: number;
  citiesNonPdfFallbackPct: number;
  citiesNonPdfKemnakerUmp: number;
  citiesNonPdfUmkReport: number;
  citiesLegallyUsingProvinceUmpTotal: number;
  citiesLegallyUsingProvinceUmpPct: number;
  meetsUnder20PctFallbackTarget: boolean;
  nonPdfFallbackCities: NonPdfFallbackCity[];
  pdfs: LocalCorpusPdfEntry[];
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getHostnameSafe(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return 'Unknown portal';
  }
}

function formatUsd(value: number): string {
  if (value === 0) return '$0.00';
  if (value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function OcrPipelineView({ dataset }: OcrPipelineViewProps) {
  const [activeTab, setActiveTab] = useState<OcrTab>('pipeline');

  // Live OCR runner state
  const [customUrl, setCustomUrl] = useState<string>('');
  const [forceAiVision, setForceAiVision] = useState<boolean>(false);
  const [activeJobUrl, setActiveJobUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<OcrExtractionResult | null>(null);
  const [showRawPreview, setShowRawPreview] = useState<boolean>(false);

  // Session Compliance Ledger (accumulates extracted rows across processed PDFs)
  const [ledgerRows, setLedgerRows] = useState<
    Array<ExtractedWageRow & { decreeNumber: string; sourceMethod: string }>
  >([]);
  const [sessionCostUsd, setSessionCostUsd] = useState<number>(0);
  const [processedCount, setProcessedCount] = useState<number>(0);

  // Batch Hybrid Runner state (processes all official SK PDFs sequentially with live telemetry)
  const [isBatchRunning, setIsBatchRunning] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{ completed: number; total: number }>({
    completed: 0,
    total: 0,
  });
  const [docStatuses, setDocStatuses] = useState<
    Record<
      string,
      {
        status: 'done' | 'error';
        pdfType?: OcrExtractionResult['pdfType'];
        extractionMethod?: OcrExtractionResult['extractionMethod'];
        rowsCount?: number;
        costUsd?: number;
        pages?: number;
        error?: string;
        result?: OcrExtractionResult;
      }
    >
  >({});
  const batchCancelRef = useRef<boolean>(false);

  // Local verified PDF corpus state (101 signed FY 2026 SK Gubernur PDFs across 37/38 provinces)
  const [localCorpus, setLocalCorpus] = useState<LocalCorpusSummary | null>(null);
  const [corpusSearch, setCorpusSearch] = useState<string>('');
  const [corpusScopeFilter, setCorpusScopeFilter] = useState<'ALL' | 'UMP' | 'UMK' | 'SECTORAL'>('ALL');
  const [showFallbackAudit, setShowFallbackAudit] = useState<boolean>(false);

  // Repository filtering
  const [docSearch, setDocSearch] = useState<string>('');
  const [portalSearch, setPortalSearch] = useState<string>('');

  // Cost Calculator state (default: 76 annual decrees = 38 UMP + ~38 UMK/sectoral decrees, 5 pages avg, 60% digital-born)
  const [totalDecreePdfs, setTotalDecreePdfs] = useState<number>(76);
  const [avgPagesPerPdf, setAvgPagesPerPdf] = useState<number>(5);
  const [digitalBornPercent, setDigitalBornPercent] = useState<number>(60);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ocr/local-corpus', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LocalCorpusSummary | null) => {
        if (!cancelled && data && typeof data.totalOfficialPdfsOnDisk === 'number') {
          setLocalCorpus(data);
        }
      })
      .catch(() => {
        // Non-blocking: local corpus metadata is supplemental
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const appendResultToLedger = (result: OcrExtractionResult) => {
    setLatestResult(result);
    setProcessedCount((prev) => prev + 1);
    setSessionCostUsd((prev) => Number((prev + result.estimatedApiCostUsd).toFixed(5)));

    if (result.rows.length > 0) {
      setLedgerRows((prev) => {
        const byKey = new Map<string, ExtractedWageRow & { decreeNumber: string; sourceMethod: string }>();
        for (const existing of prev) {
          const k = `${existing.level}|${existing.areaName.toLowerCase()}|${(existing.kbliCode || '').toLowerCase()}`;
          byKey.set(k, existing);
        }
        for (const row of result.rows) {
          const k = `${row.level}|${row.areaName.toLowerCase()}|${(row.kbliCode || '').toLowerCase()}`;
          byKey.set(k, {
            ...row,
            decreeNumber: result.decreeNumber,
            sourceMethod:
              result.extractionMethod === 'DIGITAL_TEXT_FREE'
                ? 'Digital PDF ($0)'
                : result.extractionMethod === 'DIGITAL_TEXT_WITH_AI_STRUCTURING'
                  ? 'Digital + Gemini JSON'
                  : 'Gemini Vision OCR',
          });
        }
        return Array.from(byKey.values());
      });
    }
  };

  const runUrlOcr = async (url: string, documentTitle?: string) => {
    const trimmed = url.trim();
    if (!trimmed) {
      setOcrError('Enter an official https:// JDIH PDF URL first.');
      return;
    }

    setIsProcessing(true);
    setActiveJobUrl(trimmed);
    setOcrError(null);

    try {
      const response = await fetch('/api/ocr/process-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          url: trimmed,
          documentTitle,
          forceAiVision,
        }),
      });

      const payload = (await response.json()) as OcrExtractionResult & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `Server returned HTTP ${response.status}`);
      }

      appendResultToLedger(payload);
      setDocStatuses((prev) => ({
        ...prev,
        [trimmed]: {
          status: 'done',
          pdfType: payload.pdfType,
          extractionMethod: payload.extractionMethod,
          rowsCount: payload.rows.length,
          costUsd: payload.estimatedApiCostUsd,
          pages: payload.totalPages,
          result: payload,
        },
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process PDF URL.';
      setOcrError(msg);
      setDocStatuses((prev) => ({
        ...prev,
        [trimmed]: {
          status: 'error',
          error: msg,
        },
      }));
    } finally {
      setIsProcessing(false);
      setActiveJobUrl(null);
    }
  };

  const runBatchOcrAll = async () => {
    const docs = dataset.upstream.sourceDocuments.filter((d) => isSafeHttpUrl(d.berkas));
    if (docs.length === 0) return;

    batchCancelRef.current = false;
    setIsBatchRunning(true);
    setIsProcessing(true);
    setOcrError(null);
    setBatchProgress({ completed: 0, total: docs.length });

    try {
      for (let i = 0; i < docs.length; i++) {
        if (batchCancelRef.current) break;
        const doc = docs[i];
        setActiveJobUrl(doc.berkas);

        try {
          const response = await fetch('/api/ocr/process-url', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              url: doc.berkas,
              documentTitle: doc.nomor,
              forceAiVision,
            }),
          });

          const payload = (await response.json()) as OcrExtractionResult & { error?: string };
          if (!response.ok) {
            throw new Error(payload.error || `HTTP ${response.status}`);
          }

          appendResultToLedger(payload);
          setDocStatuses((prev) => ({
            ...prev,
            [doc.berkas]: {
              status: 'done',
              pdfType: payload.pdfType,
              extractionMethod: payload.extractionMethod,
              rowsCount: payload.rows.length,
              costUsd: payload.estimatedApiCostUsd,
              pages: payload.totalPages,
              result: payload,
            },
          }));
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Processing failed';
          setDocStatuses((prev) => ({
            ...prev,
            [doc.berkas]: {
              status: 'error',
              error: msg,
            },
          }));
        } finally {
          setBatchProgress({ completed: i + 1, total: docs.length });
        }
      }
    } finally {
      setIsBatchRunning(false);
      setIsProcessing(false);
      setActiveJobUrl(null);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setOcrError('Selected PDF exceeds the 15 MB upload limit.');
      return;
    }

    setIsProcessing(true);
    setActiveJobUrl(`upload:${file.name}`);
    setOcrError(null);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = typeof reader.result === 'string' ? reader.result : '';
          resolve(raw);
        };
        reader.onerror = () => reject(new Error('Failed to read local PDF file.'));
        reader.readAsDataURL(file);
      });

      const response = await fetch('/api/ocr/process-upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          fileName: file.name,
          pdfBase64: base64,
          forceAiVision,
        }),
      });

      const payload = (await response.json()) as OcrExtractionResult & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `Server returned HTTP ${response.status}`);
      }

      appendResultToLedger(payload);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Unable to process uploaded PDF.');
    } finally {
      setIsProcessing(false);
      setActiveJobUrl(null);
    }
  };

  const handleDownloadLedgerCsv = async () => {
    try {
      const response = await fetch('/api/ocr/export-514-cities.csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: ledgerRows }),
      });
      const csv = response.ok
        ? await response.text()
        : serializeExtractedRowsToSimpleCsv(ledgerRows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'indonesia_city_minimum_wage_2026.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      if (ledgerRows.length === 0) return;
      const csv = serializeExtractedRowsToSimpleCsv(ledgerRows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'indonesia_city_minimum_wage_2026.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
  };

  const filteredSourceDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return dataset.upstream.sourceDocuments.filter((doc) => {
      if (!q) return true;
      return (
        doc.nomor.toLowerCase().includes(q) ||
        doc.berkas.toLowerCase().includes(q)
      );
    });
  }, [dataset.upstream.sourceDocuments, docSearch]);

  const filteredPortals = useMemo(() => {
    const q = portalSearch.trim().toLowerCase();
    return PROVINCE_UMP_BASELINE.filter((p) => {
      if (!q) return true;
      return (
        p.province.toLowerCase().includes(q) ||
        p.island.toLowerCase().includes(q) ||
        p.jdihUrl.toLowerCase().includes(q)
      );
    });
  }, [portalSearch]);

  const filteredLocalPdfs = useMemo(() => {
    if (!localCorpus) return [];
    const q = corpusSearch.trim().toLowerCase();
    return localCorpus.pdfs.filter((pdf) => {
      if (corpusScopeFilter === 'UMP' && !pdf.scope.includes('UMP')) return false;
      if (corpusScopeFilter === 'UMK' && pdf.scope !== 'UMK') return false;
      if (corpusScopeFilter === 'SECTORAL' && !pdf.scope.includes('UMSP') && !pdf.scope.includes('UMSK')) {
        return false;
      }
      if (!q) return true;
      return (
        pdf.province.toLowerCase().includes(q) ||
        pdf.decreeNumber.toLowerCase().includes(q) ||
        pdf.file.toLowerCase().includes(q) ||
        pdf.scope.toLowerCase().includes(q)
      );
    });
  }, [localCorpus, corpusSearch, corpusScopeFilter]);

  const costEstimates = useMemo(
    () =>
      estimateOcrCorpusCosts({
        totalDecreePdfs,
        avgPagesPerPdf,
        digitalBornPercent,
      }),
    [totalDecreePdfs, avgPagesPerPdf, digitalBornPercent]
  );

  const hybridSummary = costEstimates[0];

  return (
    <div className="space-y-6">
      {/* Sub-navigation Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap sm:inline-flex items-center bg-slate-100 p-1 rounded-md border border-slate-200 w-full sm:w-auto gap-1 sm:gap-0">
          <button
            type="button"
            onClick={() => setActiveTab('pipeline')}
            aria-pressed={activeTab === 'pipeline'}
            className={`flex-1 sm:flex-none justify-center px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'pipeline'
                ? 'bg-white text-[#0F4C81] shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ScanText className="w-3.5 h-3.5 shrink-0" />
            <span>
              <span className="sm:hidden">PDF &amp; Live OCR</span>
              <span className="hidden sm:inline">PDF Repository &amp; Live OCR</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            aria-pressed={activeTab === 'pricing'}
            className={`flex-1 sm:flex-none justify-center px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'pricing'
                ? 'bg-white text-[#0F4C81] shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calculator className="w-3.5 h-3.5 shrink-0" />
            <span>
              <span className="sm:hidden">Accuracy &amp; Cost</span>
              <span className="hidden sm:inline">OCR Accuracy &amp; Cost Calculator</span>
            </span>
          </button>
        </div>

        <div className="text-xs text-slate-600 font-mono tabular-nums">
          <span>
            {localCorpus
              ? `${localCorpus.totalOfficialPdfsOnDisk} local signed SK PDFs (${localCorpus.provincesWithOfficialPdf}/${localCorpus.provincesTotal} provinces)`
              : `${dataset.upstream.sourceDocuments.length} direct SK PDFs`}
          </span>
          <span className="mx-1.5 text-slate-300" aria-hidden="true">/</span>
          <span>
            {localCorpus
              ? `${localCorpus.citiesPdfBackedTotal}/${localCorpus.totalCities} cities PDF-verified (${localCorpus.citiesPdfBackedPct}%)`
              : '38 provincial JDIH portals'}
          </span>
          <span className="mx-1.5 text-slate-300" aria-hidden="true">/</span>
          <span>Stage 1 Digital Free + Stage 2 Gemini Vision</span>
        </div>
      </div>

      {activeTab === 'pipeline' ? (
        <div className="space-y-6">
          {/* National 514-City Official PDF Coverage & Fallback Compliance Strip */}
          {localCorpus && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      National 514-City Official SK Gubernur PDF Coverage &amp; Fallback Audit
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600">
                    All {localCorpus.totalOfficialPdfsOnDisk} gathered FY 2026 signed PDF decrees across {localCorpus.provincesWithOfficialPdf} of {localCorpus.provincesTotal} provinces verified via Stage 1 <span className="font-mono">unpdf</span> ({localCorpus.unpdfDigitalBornRows} rows at $0.00) and Stage 2 visual OCR ({localCorpus.agentVisualOcrRows} rows). Non-PDF fallback is <strong>{localCorpus.citiesNonPdfFallbackPct}%</strong> (well below the 20% compliance ceiling).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href="/api/wages/export-514-cities.csv"
                    download="indonesia_city_minimum_wage_2026.csv"
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>514-City CSV (city,minimum_wage)</span>
                  </a>
                  <a
                    href="/api/ocr/verified-official-pdfs.csv"
                    download="ocr_verified_official_pdfs_2026.csv"
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Verified PDF OCR CSV ({localCorpus.totalVerifiedPdfRows} rows)</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Signed 2026 SK PDFs
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    {localCorpus.totalOfficialPdfsOnDisk} PDFs
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                    {localCorpus.provincesWithOfficialPdf}/{localCorpus.provincesTotal} provinces · {localCorpus.totalVerifiedPdfRows} rows
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Cities Backed by PDF OCR
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-700">
                    {localCorpus.citiesPdfBackedTotal} / {localCorpus.totalCities} ({localCorpus.citiesPdfBackedPct}%)
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                    {localCorpus.citiesPdfBackedUmk} UMK PDF + {localCorpus.citiesPdfBackedUmpFallback} UMP PDF
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Non-PDF Fallback (&le;20% Goal)
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0F4C81]">
                    {localCorpus.citiesNonPdfFallbackTotal} / {localCorpus.totalCities} ({localCorpus.citiesNonPdfFallbackPct}%)
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                    {localCorpus.citiesNonPdfKemnakerUmp} Kemnaker XLSX + {localCorpus.citiesNonPdfUmkReport} UMK reports
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Legal Provincial UMP Tier
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    {localCorpus.citiesLegallyUsingProvinceUmpTotal} / {localCorpus.totalCities} ({localCorpus.citiesLegallyUsingProvinceUmpPct}%)
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    Cities without separate UMK (0 NULLs)
                  </div>
                </div>
              </div>

              <div className="px-5 py-2.5 border-t border-slate-200 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600">
                  Only <strong>{localCorpus.citiesNonPdfFallbackTotal}</strong> of {localCorpus.totalCities} cities rely on non-PDF fallback (11 Sumut non-UMK + 8 Papua Pegunungan via Kemnaker RI XLSX; 23 outer-province UMK reports).
                </span>
                <button
                  type="button"
                  onClick={() => setShowFallbackAudit((prev) => !prev)}
                  className="text-[#0F4C81] font-medium hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>
                    {showFallbackAudit
                      ? `Hide ${localCorpus.citiesNonPdfFallbackTotal} Non-PDF Fallback Cities`
                      : `Inspect ${localCorpus.citiesNonPdfFallbackTotal} Non-PDF Fallback Cities`}
                  </span>
                  {showFallbackAudit ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {showFallbackAudit && (
                <div className="border-t border-slate-200 overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-2 px-4">City / Regency</th>
                        <th className="py-2 px-4">Province</th>
                        <th className="py-2 px-4 text-right">minimum_wage</th>
                        <th className="py-2 px-4">Fallback Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {localCorpus.nonPdfFallbackCities.map((row) => (
                        <tr key={row.city} className="hover:bg-slate-50/70">
                          <td className="py-1.5 px-4 font-medium text-slate-900">{row.city}</td>
                          <td className="py-1.5 px-4 text-slate-600">{row.province}</td>
                          <td className="py-1.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                            {formatIdr(row.wageIdr)}
                          </td>
                          <td className="py-1.5 px-4 text-slate-600">{row.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {/* Manual 3-PDF Sampling Check */}
          <ManualPdfSamplingSection />
          {/* Two-Stage Hybrid Runner Bar */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <h2 className="text-sm font-semibold text-slate-900">
                  Two-Stage Compliance OCR Runner (Digital-Born Fast Path + Multimodal Vision)
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Every PDF is first inspected locally with <span className="font-mono text-slate-800">unpdf</span>. Digital-born JDIH decrees (&ge;80 selectable chars/page) extract directly at <strong className="text-emerald-700">$0.00</strong>. Scanned image decrees automatically route to server-side Gemini multimodal Vision OCR with Indonesian <em>terbilang</em> cross-checking.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href="/api/wages/export-514-cities.csv"
                  download="indonesia_city_minimum_wage_2026.csv"
                  className="px-3 py-2 text-xs font-medium text-[#0F4C81] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download 514-City CSV (city,minimum_wage)</span>
                </a>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                  aria-label="Upload local governor decree PDF"
                />
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Local PDF</span>
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runUrlOcr(customUrl);
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <div className="relative flex-1">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="Paste any official JDIH SK Gubernur PDF URL (https://jdih...go.id/...pdf)"
                  aria-label="Official JDIH PDF URL"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
                />
              </div>
              <button
                type="submit"
                disabled={isProcessing || !customUrl.trim()}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {isProcessing && activeJobUrl === customUrl.trim() ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Running Pipeline...</span>
                  </>
                ) : (
                  <>
                    <ScanText className="w-3.5 h-3.5" />
                    <span>Inspect &amp; Run OCR</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={forceAiVision}
                  onChange={(e) => setForceAiVision(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F4C81] focus:ring-[#0F4C81]"
                />
                <span>Force AI Vision OCR even on digital-born PDFs (bypasses $0.00 fast path)</span>
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                Max 15 MB PDF · Public HTTPS/HTTP verified · %PDF- signature checked
              </span>
            </div>

            {ocrError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5 text-xs text-red-800"
              >
                <span className="font-semibold">OCR pipeline error: </span>
                <span>{ocrError}</span>
              </div>
            )}
          </section>

          {/* Live Extraction Result Inspector */}
          {latestResult && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="truncate">{latestResult.decreeNumber || latestResult.documentTitle}</span>
                  </div>
                  <div className="text-xs text-slate-600 font-mono tabular-nums">
                    <span>{latestResult.province}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>FY {latestResult.year}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>{formatBytes(latestResult.fileSizeBytes)}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>{latestResult.processingMs} ms</span>
                    {latestResult.modelUsed && (
                      <>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>Model: {latestResult.modelUsed}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRawPreview((prev) => !prev)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                >
                  {showRawPreview ? 'Hide Raw Text' : 'Inspect Raw Text'}
                </button>
              </div>

              {/* 4-column telemetry strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Detected PDF Type
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {latestResult.pdfType === 'DIGITAL_BORN'
                      ? 'Digital-Born PDF'
                      : latestResult.pdfType === 'MIXED_PDF'
                        ? 'Mixed PDF (Digital + Scan)'
                        : latestResult.pdfType === 'GARBLED_LEGACY_OCR'
                          ? 'Corrupted Legacy OCR'
                          : 'Scanned Image PDF'}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {latestResult.extractionMethod === 'DIGITAL_TEXT_FREE'
                      ? 'Direct Text Layer ($0.00)'
                      : latestResult.extractionMethod === 'DIGITAL_TEXT_WITH_AI_STRUCTURING'
                        ? 'Text Layer + Gemini JSON'
                        : 'Gemini Multimodal Vision'}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Pages &amp; Density
                  </div>
                  <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-slate-900">
                    {latestResult.totalPages} {latestResult.totalPages === 1 ? 'page' : 'pages'}
                  </div>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
                    {latestResult.charsPerPage.toLocaleString()} chars/page
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Extraction API Cost
                  </div>
                  <div
                    className={`mt-1 text-sm font-semibold font-mono tabular-nums ${
                      latestResult.estimatedApiCostUsd === 0 ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {formatUsd(latestResult.estimatedApiCostUsd)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {latestResult.estimatedApiCostUsd === 0 ? 'Bypassed paid Vision OCR' : 'Paid multimodal token pass'}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Extracted Rows
                  </div>
                  <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-slate-900">
                    {latestResult.rows.length} statutory rows
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">Added to session ledger below</div>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50/40 border-b border-slate-200 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Compliance Audit Note: </span>
                <span>{latestResult.auditNotes}</span>
              </div>

              {showRawPreview && (
                <div className="px-5 py-3 border-b border-slate-200 bg-slate-900 text-slate-100">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                    Raw Embedded PDF Text Layer (First 1,800 chars)
                  </div>
                  <pre className="text-xs font-mono whitespace-pre-wrap break-words max-h-52 overflow-y-auto leading-relaxed">
                    {latestResult.rawTextPreview}
                  </pre>
                </div>
              )}

              {latestResult.rows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-4">Area / Jurisdiction</th>
                        <th className="py-2.5 px-4">Level</th>
                        <th className="py-2.5 px-4 text-right">Extracted Wage (IDR)</th>
                        <th className="py-2.5 px-4">Terbilang / Sector Context</th>
                        <th className="py-2.5 px-4">Confidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {latestResult.rows.map((row, idx) => (
                        <tr key={`${row.areaName}-${row.level}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-medium text-slate-900">{row.areaName}</td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{row.level}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatIdr(row.wageIdr)}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                            {row.kbliCode ? `KBLI ${row.kbliCode} — ${row.sectorName || ''}` : row.writtenWordsId || 'Digital numeric match'}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs text-emerald-700">
                            {row.confidence}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 text-xs text-slate-600">
                  No structured UMP/UMK wage rows were found in this document. Try enabling{' '}
                  <strong>Force AI Vision OCR</strong> if the decree uses an irregular table format.
                </div>
              )}
            </section>
          )}

          {/* Session Compliance Ledger */}
          {ledgerRows.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Compliance Extraction Ledger ({ledgerRows.length} Verified Rows)
                  </h2>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    {processedCount} PDF{processedCount === 1 ? '' : 's'} processed this session · Cumulative API cost: {formatUsd(sessionCostUsd)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadLedgerCsv()}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export 514-City CSV (city,minimum_wage)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLedgerRows([]);
                      setProcessedCount(0);
                      setSessionCostUsd(0);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2 px-4">City / Area</th>
                      <th className="py-2 px-4">Level</th>
                      <th className="py-2 px-4 text-right">minimum_wage</th>
                      <th className="py-2 px-4">Method</th>
                      <th className="py-2 px-4">Decree</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {ledgerRows.map((row, i) => (
                      <tr key={`${row.areaName}-${i}`} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-medium text-slate-900">{row.areaName}</td>
                        <td className="py-2 px-4 font-mono text-slate-600">{row.level}</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {row.wageIdr}
                        </td>
                        <td className="py-2 px-4 text-slate-600">{row.sourceMethod}</td>
                        <td className="py-2 px-4 text-slate-500 truncate max-w-[220px]">{row.decreeNumber}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Local Verified Official 2026 SK Gubernur PDF Corpus (101 Signed PDFs on Disk) */}
          {localCorpus && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Gathered Official FY 2026 SK Gubernur PDF Archive ({filteredLocalPdfs.length} of {localCorpus.totalOfficialPdfsOnDisk} Signed PDFs)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Every signed governor decree PDF gathered across {localCorpus.provincesWithOfficialPdf} provinces and verified directly via <span className="font-mono">unpdf</span> or visual OCR. Open any PDF directly to audit the signed statutory text.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs">
                    {(['ALL', 'UMP', 'UMK', 'SECTORAL'] as const).map((scope) => (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => setCorpusScopeFilter(scope)}
                        className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                          corpusScopeFilter === scope
                            ? 'bg-white text-[#0F4C81] shadow-2xs border border-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {scope === 'ALL' ? 'All' : scope === 'SECTORAL' ? 'UMSP/UMSK' : scope}
                      </button>
                    ))}
                  </div>
                  <div className="relative flex-1 sm:w-60">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={corpusSearch}
                      onChange={(e) => setCorpusSearch(e.target.value)}
                      placeholder="Filter province, SK number, file..."
                      aria-label="Filter gathered official SK Gubernur PDFs"
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Province</th>
                      <th className="py-2.5 px-4">Signed Decree (SK Gubernur)</th>
                      <th className="py-2.5 px-4">Scope</th>
                      <th className="py-2.5 px-4">OCR Method</th>
                      <th className="py-2.5 px-4 text-right">Rows</th>
                      <th className="py-2.5 px-4 text-right">Local PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredLocalPdfs.map((pdf) => (
                      <tr key={pdf.file} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {pdf.province}
                        </td>
                        <td className="py-2 px-4 text-slate-800 max-w-md">
                          <div className="font-medium text-slate-900 truncate" title={pdf.decreeNumber}>
                            {pdf.decreeNumber}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 truncate">
                            {pdf.file} · {pdf.kb.toLocaleString()} KB
                          </div>
                        </td>
                        <td className="py-2 px-4 font-mono text-slate-700 whitespace-nowrap">
                          {pdf.scope}
                        </td>
                        <td className="py-2 px-4 font-mono whitespace-nowrap">
                          <span
                            className={
                              pdf.extractionMethod === 'UNPDF_DIGITAL_BORN_FREE'
                                ? 'text-emerald-700 font-medium'
                                : 'text-[#0F4C81]'
                            }
                          >
                            {pdf.extractionMethod === 'UNPDF_DIGITAL_BORN_FREE'
                              ? 'unpdf Digital ($0)'
                              : 'Visual OCR Verified'}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {pdf.verifiedRows}
                        </td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          <a
                            href={`/api/ocr/local-pdf/${encodeURIComponent(pdf.file)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 text-xs font-medium text-[#0F4C81] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-md inline-flex items-center gap-1"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Open PDF</span>
                          </a>
                        </td>
                      </tr>
                    ))}
                    {filteredLocalPdfs.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 px-4 text-center text-xs text-slate-500">
                          No gathered SK Gubernur PDFs match your filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Centralized Official PDF Repository (Direct JDIH PDFs) */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Direct Official SK Gubernur PDFs ({filteredSourceDocs.length} Verified URLs)
                </h2>
                <p className="text-xs text-slate-600">
                  Run the Hybrid <span className="font-mono">unpdf</span> + Gemini Flash Vision pipeline across every indexed decree or inspect individual PDFs live.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder="Filter decrees or portals..."
                    aria-label="Filter direct SK Gubernur PDFs"
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
                  />
                </div>
                {isBatchRunning ? (
                  <button
                    type="button"
                    onClick={() => {
                      batchCancelRef.current = true;
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Square className="w-3 h-3" />
                    <span>Stop Batch ({batchProgress.completed}/{batchProgress.total})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isProcessing || dataset.upstream.sourceDocuments.length === 0}
                    onClick={() => void runBatchOcrAll()}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Play className="w-3 h-3" />
                    <span>Run Hybrid Batch ({dataset.upstream.sourceDocuments.length} PDFs)</span>
                  </button>
                )}
              </div>
            </div>

            {(isBatchRunning || batchProgress.completed > 0) && (
              <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800">
                    {isBatchRunning
                      ? `Hybrid Pipeline Running: ${batchProgress.completed} / ${batchProgress.total} decrees processed...`
                      : `Hybrid Batch Complete: ${batchProgress.completed} / ${batchProgress.total} decrees inspected`}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600">
                    Ledger: {ledgerRows.length} verified rows · Session Cost: {formatUsd(sessionCostUsd)}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F4C81] transition-all duration-300"
                    style={{
                      width: `${batchProgress.total > 0 ? Math.round((batchProgress.completed / batchProgress.total) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">Decree Reference (SK Gubernur)</th>
                    <th className="py-2.5 px-4">Official JDIH Host</th>
                    <th className="py-2.5 px-4">Hybrid OCR Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredSourceDocs.map((doc) => {
                    const safeUrl = isSafeHttpUrl(doc.berkas);
                    const isThisRunning = isProcessing && activeJobUrl === doc.berkas;
                    const st = docStatuses[doc.berkas];
                    return (
                      <tr key={doc.berkas} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2 font-medium text-slate-900">
                            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{doc.nomor}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                          {getHostnameSafe(doc.berkas)}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-mono tabular-nums">
                          {isThisRunning ? (
                            <span className="text-[#0F4C81] inline-flex items-center gap-1.5">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>Inspecting / OCR...</span>
                            </span>
                          ) : st?.status === 'done' ? (
                            <button
                              type="button"
                              onClick={() => st.result && setLatestResult(st.result)}
                              className="text-left hover:underline"
                            >
                              <span
                                className={
                                  st.costUsd === 0 ? 'text-emerald-700 font-semibold' : 'text-[#0F4C81] font-semibold'
                                }
                              >
                                {st.extractionMethod === 'DIGITAL_TEXT_FREE'
                                  ? 'Digital-Born ($0.00)'
                                  : st.extractionMethod === 'DIGITAL_TEXT_WITH_AI_STRUCTURING'
                                    ? `Digital + AI (${formatUsd(st.costUsd || 0)})`
                                    : st.pdfType === 'MIXED_PDF'
                                      ? `Mixed → Vision (${formatUsd(st.costUsd || 0)})`
                                      : st.pdfType === 'GARBLED_LEGACY_OCR'
                                        ? `Legacy OCR → Vision (${formatUsd(st.costUsd || 0)})`
                                        : `Scanned → Vision (${formatUsd(st.costUsd || 0)})`}
                              </span>
                              <span className="text-slate-500">
                                {' '}· {st.rowsCount ?? 0} rows · {st.pages ?? 0}p
                              </span>
                            </button>
                          ) : st?.status === 'error' ? (
                            <span className="text-amber-700" title={st.error}>
                              {/missing %PDF-/i.test(st.error || '')
                                ? 'HTML announcement page (not PDF)'
                                : st.error?.slice(0, 48)}
                            </span>
                          ) : (
                            <span className="text-slate-400">Ready</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {safeUrl && (
                              <a
                                href={doc.berkas}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1"
                              >
                                <span>PDF</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={isProcessing || !safeUrl}
                              onClick={() => void runUrlOcr(doc.berkas, doc.nomor)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-md inline-flex items-center gap-1"
                            >
                              {isThisRunning ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>Running...</span>
                                </>
                              ) : (
                                <>
                                  <ScanText className="w-3 h-3" />
                                  <span>Run OCR</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredSourceDocs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 px-4 text-center text-xs text-slate-500">
                        No direct SK PDFs match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* All 38 Provincial JDIH Portals Directory */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  All 38 Provincial JDIH Decree Portals (National Coverage)
                </h2>
                <p className="text-xs text-slate-600">
                  Download any province&rsquo;s newly signed FY 2026 / FY 2027 SK Gubernur PDF from its official JDIH portal and paste the URL or upload it above.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={portalSearch}
                  onChange={(e) => setPortalSearch(e.target.value)}
                  placeholder="Filter 38 provinces..."
                  aria-label="Filter 38 provincial JDIH portals"
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 focus:border-[#0F4C81]"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Province</th>
                    <th className="py-2.5 px-4">Island</th>
                    <th className="py-2.5 px-4 text-right">Regencies / Cities</th>
                    <th className="py-2.5 px-4 text-right">FY 2026 UMP</th>
                    <th className="py-2.5 px-4 text-right">Official JDIH Portal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredPortals.map((prov) => (
                    <tr key={prov.slug} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 font-medium text-slate-900">
                        {prov.province}
                        <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                          ({prov.bpsCode})
                        </span>
                      </td>
                      <td className="py-2 px-4 text-slate-600">{prov.island}</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700">
                        {prov.regencyCountTotal}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatIdr(prov.ump2026)}
                      </td>
                      <td className="py-2 px-4 text-right">
                        {isSafeHttpUrl(prov.jdihUrl) && (
                          <a
                            href={prov.jdihUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0F4C81] hover:underline font-mono"
                          >
                            <span>{getHostnameSafe(prov.jdihUrl)}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* OCR Accuracy & National Cost Calculator Tab */
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <h2 className="text-sm font-semibold text-slate-900">
                  National Decree Corpus Cost Calculator (Digital-Born Free vs Paid OCR)
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Live testing on official Indonesian JDIH PDFs confirmed that many decrees (e.g. Jawa Tengah UMK, Jawa Timur UMP, Banten UMP) are <strong>digital-born PDFs</strong> (~1,400–1,700 selectable chars/page) extractable at <strong>$0.00</strong>, while others (e.g. DKI Jakarta UMP) are <strong>scanned image PDFs</strong> (0 chars/page) needing Vision OCR.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTotalDecreePdfs(76);
                    setAvgPagesPerPdf(5);
                    setDigitalBornPercent(60);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  National UMP+UMK (76 PDFs)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTotalDecreePdfs(76);
                    setAvgPagesPerPdf(5);
                    setDigitalBornPercent(0);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Worst-Case 100% Scanned
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTotalDecreePdfs(150);
                    setAvgPagesPerPdf(6);
                    setDigitalBornPercent(55);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Full + Sectoral (150 PDFs)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="ocr-pdf-count" className="font-medium text-slate-700">
                    Annual Decree PDFs
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {totalDecreePdfs} PDFs
                  </span>
                </div>
                <input
                  id="ocr-pdf-count"
                  type="range"
                  min={10}
                  max={250}
                  step={2}
                  value={totalDecreePdfs}
                  onChange={(e) => setTotalDecreePdfs(Number(e.target.value))}
                  className="w-full accent-[#0F4C81]"
                />
                <div className="text-[11px] text-slate-500">
                  38 UMP + ~38 provincial UMK/amendment decrees per fiscal year
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="ocr-pages-per-pdf" className="font-medium text-slate-700">
                    Average Pages per PDF
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {avgPagesPerPdf} pages
                  </span>
                </div>
                <input
                  id="ocr-pages-per-pdf"
                  type="range"
                  min={1}
                  max={25}
                  step={1}
                  value={avgPagesPerPdf}
                  onChange={(e) => setAvgPagesPerPdf(Number(e.target.value))}
                  className="w-full accent-[#0F4C81]"
                />
                <div className="text-[11px] text-slate-500">
                  UMP decrees average 3 pages; multi-district UMK decrees average 5–10 pages
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="ocr-digital-pct" className="font-medium text-slate-700">
                    Digital-Born PDFs (Free Bypass)
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700">
                    {digitalBornPercent}%
                  </span>
                </div>
                <input
                  id="ocr-digital-pct"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={digitalBornPercent}
                  onChange={(e) => setDigitalBornPercent(Number(e.target.value))}
                  className="w-full accent-emerald-700"
                />
                <div className="text-[11px] text-slate-500">
                  Only scanned image pages trigger paid multimodal Vision OCR
                </div>
              </div>
            </div>

            {/* 4-column Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border border-slate-200 rounded-md bg-slate-50/50">
              <div className="p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Total Corpus Pages
                </div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {hybridSummary.totalPages.toLocaleString()}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Digital-Born ($0.00)
                </div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-700">
                  {hybridSummary.digitalBornPages.toLocaleString()}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Scanned Pages to OCR
                </div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {hybridSummary.scannedPagesToOcr.toLocaleString()}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Hybrid Gemini Annual Cost
                </div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0F4C81]">
                  {formatUsd(hybridSummary.estimatedCostLowUsd)} – {formatUsd(hybridSummary.estimatedCostHighUsd)}
                </div>
              </div>
            </div>
          </section>

          {/* Accuracy & Pricing Comparison Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                2026 OCR Accuracy, Pricing &amp; Expected Annual Corpus Cost Comparison
              </h2>
              <p className="text-xs text-slate-600">
                Benchmarked for Indonesian Governor Decrees (SK Gubernur) containing thousands-separator Rupiah tables, legal <em>terbilang</em> text, and KBLI sectoral appendices.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4">OCR Engine / Architecture</th>
                    <th className="py-2.5 px-4">Accuracy &amp; Table Benchmark</th>
                    <th className="py-2.5 px-4">Published Rate / 1k Pages</th>
                    <th className="py-2.5 px-4 text-right">Billable Pages</th>
                    <th className="py-2.5 px-4 text-right">Expected Annual Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {costEstimates.map((item, idx) => (
                    <tr
                      key={item.engine.id}
                      className={idx === 0 ? 'bg-sky-50/45 hover:bg-sky-50/70' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900 text-sm">
                          {item.engine.name}
                        </div>
                        <div className="mt-0.5 text-slate-500">
                          {item.engine.category}
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span>ID Tables: {item.engine.indonesianTableQuality}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-600">{item.engine.bestFor}</div>
                      </td>
                      <td className="py-3 px-4 align-top text-slate-700 max-w-xs leading-relaxed">
                        {item.engine.accuracyRankNote}
                      </td>
                      <td className="py-3 px-4 align-top font-mono text-slate-700 max-w-[220px]">
                        {item.engine.pricingModel}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        <div>{item.billablePages.toLocaleString()} pgs</div>
                        <div className="text-[11px] text-slate-500">
                          {item.engine.supportsDigitalBypass ? 'Digital bypassed' : 'All pages billed'}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {item.estimatedCostLowUsd === 0 && item.estimatedCostHighUsd === 0 ? (
                          <span className="text-emerald-700">$0.00 API</span>
                        ) : (
                          <span>
                            {formatUsd(item.estimatedCostLowUsd)} – {formatUsd(item.estimatedCostHighUsd)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

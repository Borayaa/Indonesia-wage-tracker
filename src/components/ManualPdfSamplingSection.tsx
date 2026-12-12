import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  RotateCcw,
  Shuffle,
  X,
  ZoomIn,
} from 'lucide-react';
import type { ManualSampleItem } from '../utils/sampleCheck';
import { formatIdr } from '../utils/wageEngine';

type AuditVerdict = 'verified' | 'flagged';

interface SampleResponse {
  mode: 'curated' | 'random';
  totalCorpusPdfs: number;
  samples: ManualSampleItem[];
}

export function ManualPdfSamplingSection() {
  const [samples, setSamples] = useState<ManualSampleItem[]>([]);
  const [mode, setMode] = useState<'curated' | 'random'>('curated');
  const [totalCorpusPdfs, setTotalCorpusPdfs] = useState<number>(101);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Per-sample active page, image load error, and manual audit verdict
  const [activePages, setActivePages] = useState<Record<string, number>>({});
  const [verdicts, setVerdicts] = useState<Record<string, AuditVerdict>>({});
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [zoomTarget, setZoomTarget] = useState<{
    sample: ManualSampleItem;
    page: number;
  } | null>(null);

  const loadSamples = useCallback(async (random = false) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const url = random ? `/api/ocr/sample-check?random=1&t=${Date.now()}` : '/api/ocr/sample-check';
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as SampleResponse;
      setSamples(data.samples);
      setMode(data.mode);
      setTotalCorpusPdfs(data.totalCorpusPdfs);

      const initialPages: Record<string, number> = {};
      for (const s of data.samples) {
        initialPages[s.id] = s.defaultPage;
      }
      setActivePages(initialPages);
      setVerdicts({});
      setImgErrors({});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load PDF manual samples.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSamples(false);
  }, [loadSamples]);

  useEffect(() => {
    if (!zoomTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomTarget]);

  const verifiedCount = samples.filter((s) => verdicts[s.id] === 'verified').length;
  const flaggedCount = samples.filter((s) => verdicts[s.id] === 'flagged').length;

  const setSamplePage = (sample: ManualSampleItem, nextPage: number) => {
    const clamped = Math.max(1, Math.min(sample.totalPages, nextPage));
    setActivePages((prev) => ({ ...prev, [sample.id]: clamped }));
    setImgErrors((prev) => ({ ...prev, [`${sample.id}:${clamped}`]: false }));
  };

  return (
    <section
      aria-label="Manual PDF Sampling Check"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header Toolbar */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50/60">
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">
            Manual PDF Sampling Check — 3 Signed SK Gubernur PDFs vs. Extracted Price
          </h2>
          <p className="text-xs text-slate-600">
            Compare each official signed PDF page on the left against its single extracted FY 2026 minimum wage on the right.
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-700">
              {verifiedCount}/{samples.length || 3} matched
              {flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''}
            </span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-500">
              Pool: {totalCorpusPdfs} signed PDFs
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mode === 'random' && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void loadSamples(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Default 3</span>
            </button>
          )}
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadSamples(true)}
            className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-50 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Draw 3 Random PDFs</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="px-5 py-3 bg-red-50 border-b border-red-200 text-xs text-red-800">
          Failed to load manual PDF samples: {errorMsg}
        </div>
      )}

      {isLoading && samples.length === 0 ? (
        <div className="divide-y divide-slate-200">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5">
              <div className="lg:col-span-7 h-80 bg-slate-100 rounded-md animate-pulse" />
              <div className="lg:col-span-5 space-y-3 py-2">
                <div className="h-4 w-36 bg-slate-200 rounded animate-pulse" />
                <div className="h-9 w-52 bg-slate-200 rounded animate-pulse" />
                <div className="h-16 w-full bg-slate-100 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {samples.map((sample, index) => {
            const currentPage = activePages[sample.id] ?? sample.defaultPage;
            const pageUrl = `/api/ocr/local-pdf-page/${encodeURIComponent(sample.pdfFile)}?page=${currentPage}`;
            const pdfUrl = `/api/ocr/local-pdf/${encodeURIComponent(sample.pdfFile)}`;
            const verdict = verdicts[sample.id];
            const imgKey = `${sample.id}:${currentPage}`;
            const hasImgError = imgErrors[imgKey] === true;

            return (
              <div
                key={sample.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 items-stretch"
              >
                {/* LEFT: Official Signed PDF Page Preview */}
                <div className="lg:col-span-7 flex flex-col border border-slate-200 rounded-md overflow-hidden bg-slate-100">
                  <div className="px-3 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 text-slate-700 font-mono">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate" title={sample.pdfFile}>
                        {sample.pdfFile}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="inline-flex items-center border border-slate-200 rounded bg-slate-50">
                        <button
                          type="button"
                          disabled={currentPage <= 1}
                          onClick={() => setSamplePage(sample, currentPage - 1)}
                          aria-label={`Previous page for ${sample.areaName}`}
                          className="p-1 text-slate-600 hover:text-slate-900 disabled:opacity-35"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 font-mono tabular-nums text-[11px] text-slate-700 whitespace-nowrap">
                          Page {currentPage}/{sample.totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={currentPage >= sample.totalPages}
                          onClick={() => setSamplePage(sample, currentPage + 1)}
                          aria-label={`Next page for ${sample.areaName}`}
                          className="p-1 text-slate-600 hover:text-slate-900 disabled:opacity-35"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setZoomTarget({ sample, page: currentPage })}
                        aria-label={`Zoom PDF page for ${sample.areaName}`}
                        className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <ZoomIn className="w-3 h-3" />
                        <span>Zoom</span>
                      </button>

                      <a
                        href={pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 text-[11px] font-medium text-[#0F4C81] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>Full PDF</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="relative h-[430px] overflow-y-auto p-3 flex justify-center items-start bg-slate-100">
                    {hasImgError ? (
                      <div className="my-auto text-center space-y-2 p-6">
                        <p className="text-xs text-slate-600">
                          Preview image unavailable for page {currentPage}.
                        </p>
                        <a
                          href={pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C81] rounded-md"
                        >
                          <span>Open Signed PDF Directly</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setZoomTarget({ sample, page: currentPage })}
                        className="block w-full max-w-[540px] text-left cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81]"
                        aria-label={`Inspect ${sample.areaName} signed PDF page ${currentPage} full screen`}
                      >
                        <img
                          src={pageUrl}
                          alt={`Official signed SK Gubernur PDF page ${currentPage} for ${sample.areaName} (${sample.province})`}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onLoad={(e) => {
                            const container = e.currentTarget.closest('.overflow-y-auto');
                            if (
                              container &&
                              currentPage === sample.defaultPage &&
                              typeof sample.initialScrollPct === 'number' &&
                              sample.initialScrollPct > 0
                            ) {
                              const maxScroll = container.scrollHeight - container.clientHeight;
                              if (maxScroll > 0) {
                                container.scrollTop = Math.round(
                                  container.scrollHeight * sample.initialScrollPct
                                );
                              }
                            }
                          }}
                          onError={() =>
                            setImgErrors((prev) => ({ ...prev, [imgKey]: true }))
                          }
                          className="w-full h-auto bg-white border border-slate-300 shadow-xs"
                        />
                      </button>
                    )}
                  </div>
                </div>

                {/* RIGHT: Single Extracted Price & Manual Verification Controls */}
                <div className="lg:col-span-5 flex flex-col justify-between py-1 space-y-5">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums font-semibold text-slate-700">
                          Sample {index + 1} of {samples.length}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{sample.province}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{sample.level} 2026</span>
                      </div>
                      <h3 className="text-lg font-bold tracking-tight text-slate-900">
                        {sample.areaName}
                      </h3>
                    </div>

                    {/* Single Extracted Price Focus Block */}
                    <div className="py-4 border-y border-slate-200 space-y-1.5">
                      <div className="text-xs font-medium text-slate-500">
                        Extracted Statutory Minimum Wage (1 Price / PDF)
                      </div>
                      <div className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[#0F4C81]">
                        {formatIdr(sample.wageIdr)}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-600">
                        CSV row: <span className="text-slate-900 font-medium">{sample.csvPreviewRow}</span>
                      </div>
                    </div>

                    {/* Verification Pointer & Provenance Metadata */}
                    <dl className="space-y-2.5 text-xs">
                      <div>
                        <dt className="text-slate-500">Where to check on the left PDF</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {sample.verificationHint}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Signed Governor Decree</dt>
                        <dd className="mt-0.5 text-slate-800">{sample.decreeNumber}</dd>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-slate-600 font-mono tabular-nums">
                        <span>
                          Method:{' '}
                          <strong
                            className={
                              sample.extractionMethod === 'UNPDF_DIGITAL_BORN_FREE'
                                ? 'text-emerald-700 font-semibold'
                                : 'text-slate-800 font-semibold'
                            }
                          >
                            {sample.extractionMethod === 'UNPDF_DIGITAL_BORN_FREE'
                              ? 'unpdf Digital ($0)'
                              : 'Visual OCR Verified'}
                          </strong>
                        </span>
                        <span>Size: {sample.fileKb.toLocaleString()} KB</span>
                      </div>
                    </dl>
                  </div>

                  {/* Manual Auditor Sign-Off */}
                  <div className="pt-4 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">Manual Sampling Verdict</span>
                      {verdict === 'verified' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Matches PDF</span>
                        </span>
                      ) : verdict === 'flagged' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Flagged for review</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">Pending check</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setVerdicts((prev) => {
                            const next = { ...prev };
                            if (next[sample.id] === 'verified') {
                              delete next[sample.id];
                            } else {
                              next[sample.id] = 'verified';
                            }
                            return next;
                          })
                        }
                        aria-pressed={verdict === 'verified'}
                        className={`flex-1 px-3 py-2 text-xs font-medium rounded-md border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          verdict === 'verified'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Matches PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setVerdicts((prev) => {
                            const next = { ...prev };
                            if (next[sample.id] === 'flagged') {
                              delete next[sample.id];
                            } else {
                              next[sample.id] = 'flagged';
                            }
                            return next;
                          })
                        }
                        aria-pressed={verdict === 'flagged'}
                        className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          verdict === 'flagged'
                            ? 'bg-red-700 text-white border-red-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50 hover:text-red-800 hover:border-red-300'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Flag</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Resolution PDF Page Zoom Lightbox */}
      {zoomTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed PDF page for ${zoomTarget.sample.areaName}`}
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomTarget(null);
          }}
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <div className="font-semibold text-slate-900">
                  {zoomTarget.sample.areaName} — Extracted: {formatIdr(zoomTarget.sample.wageIdr)}
                </div>
                <div className="font-mono text-slate-500">
                  {zoomTarget.sample.pdfFile} · Page {zoomTarget.page} of {zoomTarget.sample.totalPages}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/ocr/local-pdf/${encodeURIComponent(zoomTarget.sample.pdfFile)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Open Original PDF</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setZoomTarget(null)}
                  aria-label="Close zoomed PDF preview"
                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-slate-100 p-4 flex justify-center">
              <img
                src={`/api/ocr/local-pdf-page/${encodeURIComponent(zoomTarget.sample.pdfFile)}?page=${zoomTarget.page}`}
                alt={`Full resolution PDF page ${zoomTarget.page} for ${zoomTarget.sample.areaName}`}
                referrerPolicy="no-referrer"
                className="max-w-full h-auto bg-white border border-slate-300"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

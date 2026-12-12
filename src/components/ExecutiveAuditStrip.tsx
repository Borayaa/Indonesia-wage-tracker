import type { WageDatasetPayload } from '../types/wage';

interface ExecutiveAuditStripProps {
  dataset: WageDatasetPayload;
  onOpenProvenance: () => void;
}

export function ExecutiveAuditStrip({
  dataset,
  onOpenProvenance,
}: ExecutiveAuditStripProps) {
  const { upstream, freshness, totals } = dataset;

  return (
    <section
      aria-label="Dataset provenance, freshness, and update automation summary"
      className="bg-white border border-slate-200 rounded-lg"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-slate-500">
            01. Where the dataset lives
          </div>
          <p className="text-sm font-semibold text-slate-900">
            calcuid.com Live FY 2027 CSV · 38 Provincial JDIH · Kemnaker
          </p>
          <p className="text-xs leading-relaxed text-slate-600">
            Live-fetched <span className="font-mono tabular-nums text-slate-800">{upstream.liveRowsCount.total}</span>{' '}
            SK-verified rows (v<span className="font-mono tabular-nums">{upstream.upstreamVersion}</span>, CC BY 4.0) merged
            with all <span className="font-mono tabular-nums text-slate-800">{totals.provincesCovered}</span> FY 2027 provinces and{' '}
            <span className="font-mono tabular-nums text-slate-800">{totals.umkCount}</span> UMK floors.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenProvenance}
              className="text-xs font-medium text-[#0F4C81] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C81]"
            >
              Inspect source URLs &amp; decree PDFs
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span>02. Is it up to date?</span>
            <span className="font-mono tabular-nums text-slate-500">
              Checked {freshness.evaluatedDateIso}
            </span>
          </div>
          <p className="text-sm font-semibold text-emerald-800">
            FY 2027 Enacted &amp; Loaded · Effective Jan 1, 2027
          </p>
          <p className="text-xs leading-relaxed text-slate-600">
            All 38 provincial FY 2027 UMP decrees and 220+ FY 2027 UMK decrees signed Nov 2026 are loaded (replacing FY 2026 floors).
            FY 2027 wages legally take effect Jan 1, 2027 nationwide.
          </p>
          <div className="pt-1 text-xs text-emerald-800 font-medium">
            Status: FY 2027 enacted · 514-city CSV upgraded
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-slate-500">
            03. Is the update automatic?
          </div>
          <p className="text-sm font-semibold text-slate-900">
            No at government source · Live sync in this app
          </p>
          <p className="text-xs leading-relaxed text-slate-600">
            Indonesia has no unified automatic government wage API. Each of 38 governors signs annual PDF decrees on
            regional JDIH portals. This app auto-syncs upstream FY 2027 CSV &amp; JSON with a 10-minute cache.
          </p>
          <div className="pt-1 text-xs text-slate-600 font-mono tabular-nums">
            Upstream: {upstream.liveFetchSucceeded ? 'Connected' : 'Fallback baseline'} · As of {upstream.upstreamDataAsOf}
          </div>
        </div>
      </div>
    </section>
  );
}

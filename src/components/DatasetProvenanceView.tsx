import { ExternalLink, Download } from 'lucide-react';
import { OFFICIAL_DATASET_DIRECTORY } from '../data/indonesiaBaseline';
import type { WageDatasetPayload } from '../types/wage';

interface DatasetProvenanceViewProps {
  dataset: WageDatasetPayload;
  isSyncing: boolean;
  onForceSync: () => void;
}

export function DatasetProvenanceView({
  dataset,
}: DatasetProvenanceViewProps) {
  const { upstream, freshness, totals } = dataset;

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900">
              Live Freshness &amp; Automation Audit
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {freshness.summaryDetail}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/api/wages/export-514-cities.csv"
              download="indonesia_city_minimum_wage_2027.csv"
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download 514-City 2027 CSV</span>
            </a>
            <a
              href="/api/wages/export.json"
              download="indonesia-minimum-wage-2027-all-levels.json"
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Full JSON</span>
            </a>
            <a
              href={upstream.csvEndpointUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 text-xs font-medium text-[#0F4C81] bg-sky-50 hover:bg-sky-100 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Raw Upstream 2027 CSV</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <div className="text-xs text-slate-500">Active Dataset Target</div>
            <div className="mt-1 font-semibold text-emerald-800">
              FY 2027 Enacted (38/38 UMP)
            </div>
            <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
              2027-01-01 to 2027-12-31
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">FY 2027 Legal Effective Date</div>
            <div className="mt-1 font-semibold text-emerald-800">
              Signed Nov 2026 · Effective Jan 1
            </div>
            <div className="mt-1 text-xs text-slate-600">
              FY 2026 remains in force through Dec 31, 2026
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Government Source Updates</div>
            <div className="mt-1 font-semibold text-slate-900">
              Manual (Not Automatic)
            </div>
            <div className="mt-1 text-xs text-slate-600">
              38 governors sign annual PDF decrees
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Live Upstream Feed</div>
            <div className="mt-1 font-semibold text-slate-900 font-mono tabular-nums">
              v{upstream.upstreamVersion} ({upstream.liveRowsCount.total} rows)
            </div>
            <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
              Last fetched {new Date(upstream.fetchedAtIso).toLocaleTimeString()}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            01. Where the Datasets Live (Authoritative Sources &amp; Open Feeds)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Complete breakdown of Indonesia&apos;s official government registries and the live machine-readable open dataset synced by this server.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th scope="col" className="py-2.5 px-4">Dataset / Portal</th>
                  <th scope="col" className="py-2.5 px-4">Role &amp; Formats</th>
                  <th scope="col" className="py-2.5 px-4">Coverage</th>
                  <th scope="col" className="py-2.5 px-4">Update Cadence</th>
                  <th scope="col" className="py-2.5 px-4">Auto?</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {OFFICIAL_DATASET_DIRECTORY.map((src) => (
                  <tr key={src.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4 min-w-[210px]">
                      <div className="font-semibold text-slate-900 text-sm">{src.name}</div>
                      <div className="text-slate-500 mt-0.5">{src.maintainer}</div>
                    </td>
                    <td className="py-3 px-4 min-w-[180px]">
                      <div className="text-slate-800 font-medium">{src.role}</div>
                      <div className="font-mono text-[11px] text-slate-500 mt-1">{src.formats}</div>
                    </td>
                    <td className="py-3 px-4 min-w-[230px] text-slate-700 leading-relaxed">
                      {src.coverage}
                    </td>
                    <td className="py-3 px-4 min-w-[190px] text-slate-700 leading-relaxed">
                      {src.updateCadence}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-amber-800">
                      {src.isAutomatic ? 'Yes' : 'No (Manual)'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#0F4C81] hover:underline"
                      >
                        <span>Visit</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              02. Statutory FY 2027 Decree Calendar
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Statutory timeline for the enacted FY 2027 Governor Decrees (effective January 1, 2027).
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {freshness.schedule2027.map((step) => (
              <div key={step.milestone} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-900">{step.milestone}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{step.legalReference}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono tabular-nums font-medium text-slate-800">
                    {step.deadline}
                  </div>
                  <div className="text-[11px] text-[#0F4C81] font-medium mt-0.5">{step.status}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              03. Why Updates Are Manual at Source vs Synced Here
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Architecture of Indonesian statutory minimum wage publishing and how this application bridges it.
            </p>
          </div>

          <dl className="space-y-3 text-xs leading-relaxed">
            <div className="pb-3 border-b border-slate-100">
              <dt className="font-semibold text-slate-900">Decentralized Governor Decrees (Not Automatic)</dt>
              <dd className="text-slate-600 mt-1">
                Under Indonesian labor law (PP 36/2021 jo. PP 51/2023 jo. PP 49/2025), each of Indonesia&apos;s 38
                provincial governors signs independent PDF decrees every November/December. Many are scanned image PDFs
                published on 38 separate provincial JDIH websites — no central webhook or automatic national API exists.
              </dd>
            </div>
            <div className="pb-3 border-b border-slate-100">
              <dt className="font-semibold text-slate-900">Upstream Structured Open Feed (calcuid.com)</dt>
              <dd className="text-slate-600 mt-1">
                This server fetches live from{' '}
                <a
                  href={upstream.jsonEndpointUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[#0F4C81] hover:underline break-all"
                >
                  {upstream.jsonEndpointUrl}
                </a>{' '}
                (CC BY 4.0). Whenever calcuid publishes a new version (e.g. FY 2027 decrees), clicking{' '}
                <strong>Sync Live</strong> immediately ingests the new JSON without code changes.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900">4-Level Coverage Summary Loaded Now</dt>
              <dd className="text-slate-600 mt-1 font-mono tabular-nums">
                UMP: {totals.umpCount}/38 provinces · UMK: {totals.umkCount} regencies/cities · UMSP: {totals.umspCount} sectors · UMSK: {totals.umskCount} sectors (Total: {totals.allRecords} rows)
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {upstream.sourceDocuments.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              04. Live-Verified Official Governor Decree PDFs ({upstream.sourceDocuments.length} Documents)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Retrieved live from <span className="font-mono">calcuid.com/data/upah-minimum/metadata.json</span>.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {upstream.sourceDocuments.map((doc) => (
              <div
                key={doc.nomor}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50"
              >
                <span className="font-medium text-slate-900">{doc.nomor}</span>
                <a
                  href={doc.berkas}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0F4C81] font-medium hover:underline whitespace-nowrap"
                >
                  <span>Open Official PDF / Page</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileCode2,
  Play,
  RefreshCw,
  Terminal,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import {
  buildWatcherMermaidDiagram,
  type MermaidViewMode,
  type QualityGateResult,
  type WatcherCadenceInfo,
  type WatcherPersistedState,
  type WatcherRunRecord,
  type WatcherStageId,
  type WatcherStageSpec,
} from '../utils/wageWatcher';
import { MermaidDiagram } from './MermaidDiagram';

interface WatcherStatusApiPayload {
  cadence: WatcherCadenceInfo;
  stages: WatcherStageSpec[];
  state: WatcherPersistedState;
  latestRun: WatcherRunRecord | null;
  liveGates: QualityGateResult[];
  allGatesPassed: boolean;
  workflowYaml: string;
  codebaseFiles: Array<{ path: string; role: string }>;
}

const DIAGRAM_TABS: Array<{ id: MermaidViewMode; label: string; title: string }> = [
  {
    id: 'pipeline',
    label: 'End-to-End Pipeline',
    title: '6-Stage Indonesia Minimum Wage Watcher Workflow',
  },
  {
    id: 'cadence',
    label: 'Annual Polling Cadence',
    title: 'Indonesia Statutory Decree Calendar & Cron Routing',
  },
  {
    id: 'reconciliation',
    label: '514-City Reconciliation',
    title: '514-City PDF Priority, Floor Invariant & <=20% Fallback Gate',
  },
];

function formatTimestampShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export function WageWatcherView() {
  const [payload, setPayload] = useState<WatcherStatusApiPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [diagramMode, setDiagramMode] = useState<MermaidViewMode>('pipeline');
  const [selectedStageId, setSelectedStageId] = useState<WatcherStageId>('detect');
  const [artifactTab, setArtifactTab] = useState<'files' | 'yaml'>('files');

  const fetchStatus = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/watcher/status', {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`Watcher status returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as WatcherStatusApiPayload;
      setPayload(data);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load minimum wage watcher status.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const handleRunWatcherNow = async () => {
    setIsRunning(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/watcher/run', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`Watcher run failed with HTTP ${res.status}`);
      }
      const data = (await res.json()) as WatcherStatusApiPayload;
      setPayload(data);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to execute watcher run.');
    } finally {
      setIsRunning(false);
    }
  };

  const activeDiagramDefinition = useMemo(
    () =>
      buildWatcherMermaidDiagram(
        diagramMode,
        diagramMode === 'pipeline' ? selectedStageId : undefined
      ),
    [diagramMode, selectedStageId]
  );

  const activeTabMeta = DIAGRAM_TABS.find((t) => t.id === diagramMode) ?? DIAGRAM_TABS[0];

  const selectedStage = useMemo(() => {
    if (!payload) return null;
    return payload.stages.find((s) => s.id === selectedStageId) ?? payload.stages[0] ?? null;
  }, [payload, selectedStageId]);

  const selectedStageTrace = useMemo(() => {
    if (!payload?.latestRun || !selectedStage) return null;
    return payload.latestRun.stageTraces.find((t) => t.stageId === selectedStage.id) ?? null;
  }, [payload, selectedStage]);

  if (isLoading && !payload) {
    return (
      <div className="space-y-6" aria-label="Loading minimum wage watcher workflow">
        <div className="h-32 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="h-[460px] bg-white border border-slate-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-red-900"
        >
          <div>
            <span className="font-semibold">Watcher error: </span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchStatus()}
            className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md"
          >
            Retry
          </button>
        </div>
      )}

      {payload && (
        <>
          {/* Executive Watcher Control & Cadence Summary Strip */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="space-y-1 max-w-2xl">
                <h2 className="text-base font-semibold text-slate-900">
                  Live Automated Watcher Control &amp; Statutory Schedule
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {payload.latestRun?.diff.summary ??
                    'Monitors Indonesia Governor Decrees (UMP/UMK/UMSP/UMSK), verifies the 514-city CSV against 5 compliance gates, and records immutable SHA-256 audit snapshots.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void fetchStatus()}
                  disabled={isLoading || isRunning}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Reload State</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRunWatcherNow()}
                  disabled={isRunning}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] disabled:opacity-60 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-pulse' : ''}`} />
                  <span>{isRunning ? 'Running Watcher...' : 'Run Watcher Now'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
              <div>
                <div className="text-xs text-slate-500">Active Statutory Window</div>
                <div className="mt-1 font-semibold text-slate-900">{payload.cadence.label}</div>
                <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  {payload.cadence.windowRange} · {payload.cadence.cronExpression}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Upstream &amp; PDF Corpus</div>
                <div className="mt-1 font-semibold text-slate-900 font-mono tabular-nums">
                  {payload.latestRun
                    ? `v${payload.latestRun.snapshot.upstreamVersion} · ${payload.latestRun.snapshot.localOfficialPdfCount} PDFs`
                    : 'Not probed yet'}
                </div>
                <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  {payload.latestRun
                    ? `${payload.latestRun.snapshot.provincesWithOfficialPdf}/38 provinces · ${payload.latestRun.snapshot.nonPdfFallbackPct.toFixed(2)}% fallback`
                    : 'Run watcher to initialize'}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">514-City CSV Fingerprint</div>
                <div className="mt-1 font-semibold text-slate-900 font-mono tabular-nums">
                  {payload.latestRun
                    ? `SHA ${payload.latestRun.snapshot.csvSha256.slice(0, 12)}`
                    : 'Pending'}
                </div>
                <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  {payload.latestRun
                    ? `${payload.latestRun.snapshot.totalCities} cities · ${payload.latestRun.snapshot.nullWageCities} NULLs`
                    : '514 target cities'}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Compliance Gates</div>
                <div
                  className={`mt-1 font-semibold font-mono tabular-nums ${
                    payload.allGatesPassed ? 'text-emerald-800' : 'text-red-700'
                  }`}
                >
                  {payload.liveGates.filter((g) => g.passed).length}/{payload.liveGates.length}{' '}
                  {payload.allGatesPassed ? 'Passed' : 'Attention Required'}
                </div>
                <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  {payload.state.runs.length} recorded run{payload.state.runs.length === 1 ? '' : 's'}
                </div>
              </div>
            </div>
          </section>

          {/* Focal Anchor: Interactive Mermaid.js Workflow Visualizer */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 max-w-xl">
                <h3 className="text-base font-semibold text-slate-900">
                  01. Workflow Architecture Visualization (Mermaid.js)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Switch between the 6-stage pipeline, seasonal decree cron cadence, and 514-city reconciliation flow.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Mermaid workflow diagram views"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
              >
                {DIAGRAM_TABS.map((tab) => {
                  const active = diagramMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDiagramMode(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#0F4C81] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <MermaidDiagram
              definition={activeDiagramDefinition}
              diagramKey={`${diagramMode}-${diagramMode === 'pipeline' ? selectedStageId : 'all'}`}
              title={activeTabMeta.title}
            />

            {/* Interactive Stage Inspector (synced to Mermaid node highlight) */}
            {diagramMode === 'pipeline' && selectedStage && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-800">
                    Inspect Pipeline Stage (highlights active node in Mermaid diagram)
                  </div>
                  <div className="text-xs font-mono text-slate-500">{selectedStage.codeFile}</div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {payload.stages.map((stage) => {
                    const active = stage.id === selectedStage.id;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => setSelectedStageId(stage.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-sky-50 border-[#0F4C81] text-[#0F4C81]'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {stage.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2 text-xs">
                  <div className="space-y-2 lg:col-span-2">
                    <div className="text-sm font-semibold text-slate-900">
                      {selectedStage.order}. {selectedStage.title}
                    </div>
                    <p className="text-slate-600 leading-relaxed">{selectedStage.summary}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">Inputs</div>
                        <ul className="space-y-1 text-slate-600">
                          {selectedStage.inputs.map((item) => (
                            <li key={item} className="font-mono text-[11px]">
                              • {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">Outputs</div>
                        <ul className="space-y-1 text-slate-600">
                          {selectedStage.outputs.map((item) => (
                            <li key={item} className="font-mono text-[11px]">
                              • {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 pt-3 lg:pt-0 lg:pl-5">
                    <div>
                      <div className="font-semibold text-slate-700">Latest Run Trace</div>
                      {selectedStageTrace ? (
                        <div className="mt-1 space-y-1">
                          <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px]">
                            {selectedStageTrace.status === 'PASSED' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            ) : selectedStageTrace.status === 'WARNING' ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                            )}
                            <span className="font-semibold text-slate-900">
                              {selectedStageTrace.status}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500">{selectedStageTrace.durationMs} ms</span>
                          </div>
                          <p className="text-slate-600 leading-relaxed">{selectedStageTrace.detail}</p>
                        </div>
                      ) : (
                        <p className="text-slate-500 mt-1">Run watcher to capture trace.</p>
                      )}
                    </div>
                    <div className="pt-2 border-t border-slate-100">
                      <div className="font-semibold text-slate-700">Failure &amp; Quarantine Policy</div>
                      <p className="text-slate-600 mt-1 leading-relaxed">
                        {selectedStage.failurePolicy}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 2-Column Balanced Section: Quality Gates + Codebase Watcher Artifacts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">
                  02. Live 5-Gate Compliance Verification
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Evaluated directly against workspace files before any automated publish is allowed.
                </p>
              </div>
              <div className="divide-y divide-slate-200">
                {payload.liveGates.map((gate) => (
                  <div key={gate.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        {gate.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-700 shrink-0" />
                        )}
                        <span>{gate.label}</span>
                      </div>
                      <p className="text-xs text-slate-600 pl-6">{gate.detail}</p>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div
                        className={`text-xs font-semibold ${
                          gate.passed ? 'text-emerald-800' : 'text-red-700'
                        }`}
                      >
                        {gate.passed ? 'PASS' : 'FAIL'} · {gate.actual}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Rule: {gate.threshold}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    03. Codebase Watcher Modules &amp; Cron YAML
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Runnable locally via <span className="font-mono text-slate-800">npm run watch:wages</span> or scheduled via GitHub Actions.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setArtifactTab('files')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                      artifactTab === 'files'
                        ? 'bg-white text-[#0F4C81] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Repo Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setArtifactTab('yaml')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                      artifactTab === 'yaml'
                        ? 'bg-white text-[#0F4C81] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Workflow YAML</span>
                  </button>
                </div>
              </div>

              {artifactTab === 'files' ? (
                <div className="divide-y divide-slate-200">
                  {payload.codebaseFiles.map((file) => (
                    <div key={file.path} className="px-5 py-3.5 space-y-1">
                      <div className="font-mono text-xs font-semibold text-[#0F4C81] break-all">
                        {file.path}
                      </div>
                      <div className="text-xs text-slate-600">{file.role}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 bg-slate-900 text-slate-100 overflow-x-auto max-h-[360px]">
                  <pre className="text-[11px] font-mono leading-relaxed whitespace-pre">
                    {payload.workflowYaml || '# Workflow YAML file not found.'}
                  </pre>
                </div>
              )}
            </section>
          </div>

          {/* Persisted Watcher Run History Table */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  04. Persisted Watcher Audit Log ({payload.state.runs.length} Runs)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Stored in <span className="font-mono">data/watcher-state.json</span> with upstream feed versions, CSV hashes, and gate verdicts.
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th scope="col" className="py-2.5 px-4">Timestamp</th>
                      <th scope="col" className="py-2.5 px-4">Trigger</th>
                      <th scope="col" className="py-2.5 px-4">Feed / PDFs</th>
                      <th scope="col" className="py-2.5 px-4">Diff Verdict</th>
                      <th scope="col" className="py-2.5 px-4 text-right">Gates</th>
                      <th scope="col" className="py-2.5 px-4 text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {payload.state.runs.map((run) => {
                      const passedCount = run.gates.filter((g) => g.passed).length;
                      return (
                        <tr key={run.runId} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {formatTimestampShort(run.finishedAtIso)}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                            {run.trigger}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            v{run.snapshot.upstreamVersion} · {run.snapshot.localOfficialPdfCount} PDFs
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 min-w-[260px]">
                            <span className="font-mono font-semibold text-slate-900 mr-2">
                              [{run.diff.severity}]
                            </span>
                            <span>{run.diff.summary}</span>
                          </td>
                          <td
                            className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                              run.allGatesPassed ? 'text-emerald-800' : 'text-red-700'
                            }`}
                          >
                            {passedCount}/{run.gates.length} {run.allGatesPassed ? 'PASS' : 'FAIL'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {run.durationMs} ms
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export type WatcherWindowId =
  | 'PEAK_DECREE_WINDOW'
  | 'SECTORAL_REVISION_WINDOW'
  | 'MAINTENANCE_WINDOW';

export type WatcherStageId =
  | 'schedule'
  | 'detect'
  | 'acquire'
  | 'ocr'
  | 'reconcile'
  | 'publish';

export type MermaidViewMode = 'pipeline' | 'cadence' | 'reconciliation';

export interface WatcherCadenceInfo {
  windowId: WatcherWindowId;
  label: string;
  cronExpression: string;
  intervalHours: number;
  targetFiscalYear: number;
  legalBasis: string;
  windowRange: string;
  nextMilestone: string;
}

export interface WatcherStageSpec {
  id: WatcherStageId;
  order: string;
  title: string;
  shortLabel: string;
  codeFile: string;
  summary: string;
  inputs: string[];
  outputs: string[];
  failurePolicy: string;
}

export interface QualityGateInput {
  totalCities: number;
  nullWageCities: number;
  nonPdfFallbackPct: number;
  provincesWithOfficialPdf: number;
  provincesTotal: number;
  umkBelowUmpViolations: number;
  csvSha256: string;
}

export interface QualityGateResult {
  id: string;
  label: string;
  passed: boolean;
  actual: string;
  threshold: string;
  detail: string;
}

export interface WatcherSnapshotSummary {
  capturedAtIso: string;
  upstreamVersion: string;
  upstreamDataAsOf: string;
  upstreamSourceDocumentsCount: number;
  upstreamLiveOk: boolean;
  localOfficialPdfCount: number;
  provincesWithOfficialPdf: number;
  totalCities: number;
  nullWageCities: number;
  nonPdfFallbackPct: number;
  csvSha256: string;
}

export interface WatcherDiffReport {
  hasChanges: boolean;
  severity: 'NONE' | 'INFO' | 'ACTION_REQUIRED' | 'ALERT';
  summary: string;
  changes: string[];
}

export interface WatcherStageTrace {
  stageId: WatcherStageId;
  status: 'PASSED' | 'WARNING' | 'FAILED';
  durationMs: number;
  detail: string;
}

export interface WatcherRunRecord {
  runId: string;
  startedAtIso: string;
  finishedAtIso: string;
  durationMs: number;
  trigger: 'manual' | 'cli' | 'scheduled';
  cadenceWindow: WatcherWindowId;
  snapshot: WatcherSnapshotSummary;
  diff: WatcherDiffReport;
  gates: QualityGateResult[];
  allGatesPassed: boolean;
  stageTraces: WatcherStageTrace[];
}

export interface WatcherPersistedState {
  schemaVersion: 1;
  lastUpdatedIso: string;
  latestSnapshot: WatcherSnapshotSummary | null;
  runs: WatcherRunRecord[];
}

export const WATCHER_STAGES: WatcherStageSpec[] = [
  {
    id: 'schedule',
    order: '01',
    title: 'Statutory Window Scheduler',
    shortLabel: '01. Schedule Gate',
    codeFile: '.github/workflows/indonesia-minimum-wage-watcher.yml',
    summary:
      'Adjusts check frequency automatically against Indonesia’s statutory decree calendar (PP 36/2021 jo. PP 51/2023 jo. PP 49/2025).',
    inputs: ['UTC/WIB clock', 'Nov 21 UMP & Nov 25 UMK statutory deadlines'],
    outputs: ['Active polling cadence (6h peak / 24h sectoral / weekly maintenance)', 'Target fiscal year'],
    failurePolicy: 'Defaults to safe 24h check cadence and logs schedule drift without skipping verification.',
  },
  {
    id: 'detect',
    order: '02',
    title: 'Multi-Source Change Detection',
    shortLabel: '02. Source Probe',
    codeFile: 'src/server/wageWatcherService.ts',
    summary:
      'Probes calcuid.com metadata, provincial JDIH decree directories, and local corpus manifests to detect new SK Gubernur publications.',
    inputs: ['calcuid metadata.json', '38 provincial JDIH portal index', 'data/watcher-state.json'],
    outputs: ['Version & source-document delta', 'Candidate decree PDF URLs'],
    failurePolicy: 'If upstream feed times out, preserves last verified snapshot and emits non-blocking warning.',
  },
  {
    id: 'acquire',
    order: '03',
    title: 'Signed PDF Acquisition & Hashing',
    shortLabel: '03. PDF Archive',
    codeFile: 'src/server/ocrService.ts',
    summary:
      'Downloads official signed Governor Decree PDFs with SSRF guardrails, validates %PDF- headers, and deduplicates via SHA-256.',
    inputs: ['Candidate JDIH / PPID / Kemnaker PDF URLs'],
    outputs: ['Immutable PDFs under data/jdih-pdfs/', 'Verified source URL & byte size catalog'],
    failurePolicy: 'Blocks private IPs/non-PDF responses and retries transient provincial portal timeouts.',
  },
  {
    id: 'ocr',
    order: '04',
    title: 'Hybrid OCR & Terbilang Verification',
    shortLabel: '04. Hybrid OCR',
    codeFile: 'src/utils/ocrEngine.ts',
    summary:
      'Extracts digital-born PDFs at $0 via unpdf; routes scanned or garbled decrees to Gemini Vision OCR with Indonesian written-word (terbilang) cross-checking.',
    inputs: ['Local signed SK Gubernur PDF buffer'],
    outputs: ['Structured UMP/UMK/UMSP/UMSK rows', 'Confidence score & extraction method tag'],
    failurePolicy: 'Flags any numeric vs. terbilang mismatch for manual PDF sampling audit before publish.',
  },
  {
    id: 'reconcile',
    order: '05',
    title: '514-City Merge & Compliance Gates',
    shortLabel: '05. Quality Gates',
    codeFile: 'scripts/build2027CityCsv.ts',
    summary:
      'Merges verified PDF & live FY 2027 rows into the exact 514 Kemendagri city list, applies newest-decree-wins deduplication, and enforces statutory & fallback gates.',
    inputs: ['calcuid FY 2027 CSV + verified JDIH decrees', '514 canonical Kemendagri city list'],
    outputs: ['indonesia_city_minimum_wage_2027.csv (0 NULLs)', '5-gate compliance scorecard'],
    failurePolicy: 'Halts auto-publish and routes to manual review if NULLs > 0, city count != 514, or non-PDF fallback > 20%.',
  },
  {
    id: 'publish',
    order: '06',
    title: 'Atomic Publish, Diff & Audit Log',
    shortLabel: '06. Publish & Alert',
    codeFile: 'scripts/watchMinimumWages.ts',
    summary:
      'Persists CSV SHA-256 fingerprint, records the run in data/watcher-state.json, refreshes UpahID API endpoints, and surfaces diff alerts.',
    inputs: ['Passed 5-gate dataset', 'Previous watcher snapshot'],
    outputs: ['Updated /api/wages/* & /api/ocr/* exports', 'Persisted run history & diff report'],
    failurePolicy: 'Keeps previous verified CSV intact on disk if any downstream write or gate check fails.',
  },
];

export function determineWatcherCadence(now: Date = new Date()): WatcherCadenceInfo {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1; // 1..12

  if (month >= 11) {
    return {
      windowId: 'PEAK_DECREE_WINDOW',
      label: 'Peak Decree Window',
      cronExpression: '0 */6 * 11-12 *',
      intervalHours: 6,
      targetFiscalYear: year + 1,
      legalBasis: 'PP 36/2021 jo. PP 51/2023 jo. PP 49/2025 (UMP Nov 21 · UMK Nov 25)',
      windowRange: 'Nov 1 – Dec 31',
      nextMilestone: `FY ${year + 1} Governor UMP/UMK decrees effective Jan 1, ${year + 1}`,
    };
  }

  if (month <= 2) {
    return {
      windowId: 'SECTORAL_REVISION_WINDOW',
      label: 'Sectoral & Revision Window',
      cronExpression: '0 2 * 1-2 *',
      intervalHours: 24,
      targetFiscalYear: year,
      legalBasis: 'Post-enactment UMSP/UMSK sectoral decrees & judicial revisions',
      windowRange: 'Jan 1 – Feb 28',
      nextMilestone: `FY ${year} UMSP/UMSK sectoral addenda & revision decrees`,
    };
  }

  return {
    windowId: 'MAINTENANCE_WINDOW',
    label: 'Steady Maintenance Window',
    cronExpression: '0 2 * * 1',
    intervalHours: 168,
    targetFiscalYear: year,
    legalBasis: 'Mid-year court revisions & upstream open-feed sync',
    windowRange: 'Mar 1 – Oct 31',
    nextMilestone: `FY ${year + 1} Wage Council deliberations start Nov 1, ${year}`,
  };
}

export function evaluateQualityGates(input: QualityGateInput): QualityGateResult[] {
  const fallbackPctRounded = Math.round(input.nonPdfFallbackPct * 100) / 100;

  return [
    {
      id: 'exact-514-cities',
      label: 'Exact 514 Kemendagri Cities',
      passed: input.totalCities === 514,
      actual: `${input.totalCities} cities`,
      threshold: '== 514',
      detail: 'Matches official Kemendagri level-1 regency/city registry line-for-line.',
    },
    {
      id: 'zero-null-wages',
      label: 'Zero NULL or Invalid Wages',
      passed: input.nullWageCities === 0,
      actual: `${input.nullWageCities} NULLs`,
      threshold: '== 0',
      detail: 'Every city resolves to a positive integer IDR minimum wage.',
    },
    {
      id: 'fallback-under-20',
      label: 'Non-PDF Fallback Ceiling',
      passed: fallbackPctRounded <= 20,
      actual: `${fallbackPctRounded.toFixed(2)}%`,
      threshold: '<= 20.00%',
      detail: 'Guarantees >=80% of all 514 cities trace directly to signed SK Gubernur PDFs.',
    },
    {
      id: 'province-pdf-coverage',
      label: 'Provincial Decree PDF Coverage',
      passed: input.provincesWithOfficialPdf >= Math.ceil(input.provincesTotal * 0.9),
      actual: `${input.provincesWithOfficialPdf}/${input.provincesTotal} provinces`,
      threshold: '>= 35/38',
      detail: 'Signed official provincial decrees archived in data/jdih-pdfs/.',
    },
    {
      id: 'umk-floor-invariant',
      label: 'Statutory Floor (UMK >= UMP)',
      passed: input.umkBelowUmpViolations === 0 && input.csvSha256.length >= 16,
      actual:
        input.umkBelowUmpViolations === 0
          ? `0 violations · SHA ${input.csvSha256.slice(0, 8)}`
          : `${input.umkBelowUmpViolations} violations`,
      threshold: '0 violations',
      detail: 'Per PP 51/2023, no regency/city wage may fall below its binding provincial UMP.',
    },
  ];
}

export function diffWatcherSnapshots(
  previous: WatcherSnapshotSummary | null,
  current: WatcherSnapshotSummary
): WatcherDiffReport {
  const changes: string[] = [];

  if (current.nonPdfFallbackPct > 20) {
    changes.push(
      `Non-PDF fallback breached 20% ceiling (${current.nonPdfFallbackPct.toFixed(2)}%) — repeat JDIH PDF search required.`
    );
  }
  if (current.nullWageCities > 0) {
    changes.push(`Detected ${current.nullWageCities} cities with missing/NULL minimum wages.`);
  }
  if (current.totalCities !== 514) {
    changes.push(`City row count drifted to ${current.totalCities} (expected 514).`);
  }

  if (!previous) {
    return {
      hasChanges: changes.length > 0,
      severity: changes.length > 0 ? 'ALERT' : 'INFO',
      summary:
        changes.length > 0
          ? `Baseline initialized with ${changes.length} compliance alert(s).`
          : `Baseline initialized: feed v${current.upstreamVersion}, ${current.localOfficialPdfCount} signed PDFs, 514/514 cities verified.`,
      changes,
    };
  }

  if (previous.upstreamVersion !== current.upstreamVersion) {
    changes.push(
      `Upstream feed version changed: v${previous.upstreamVersion} -> v${current.upstreamVersion} (data as of ${current.upstreamDataAsOf}).`
    );
  }
  if (previous.upstreamSourceDocumentsCount !== current.upstreamSourceDocumentsCount) {
    const delta = current.upstreamSourceDocumentsCount - previous.upstreamSourceDocumentsCount;
    const sign = delta > 0 ? '+' : '';
    changes.push(
      `Upstream SK Gubernur source documents changed: ${previous.upstreamSourceDocumentsCount} -> ${current.upstreamSourceDocumentsCount} (${sign}${delta}).`
    );
  }
  if (previous.localOfficialPdfCount !== current.localOfficialPdfCount) {
    const delta = current.localOfficialPdfCount - previous.localOfficialPdfCount;
    const sign = delta > 0 ? '+' : '';
    changes.push(
      `Local verified PDF archive updated: ${previous.localOfficialPdfCount} -> ${current.localOfficialPdfCount} PDFs (${sign}${delta}).`
    );
  }
  if (previous.csvSha256 !== current.csvSha256) {
    changes.push(
      `514-city CSV content hash updated: ${previous.csvSha256.slice(0, 8)} -> ${current.csvSha256.slice(0, 8)}.`
    );
  }

  const hasAlert = current.nonPdfFallbackPct > 20 || current.nullWageCities > 0 || current.totalCities !== 514;
  if (changes.length === 0) {
    return {
      hasChanges: false,
      severity: 'NONE',
      summary: `No upstream or local corpus changes since ${previous.capturedAtIso.slice(0, 10)} (feed v${current.upstreamVersion}, SHA ${current.csvSha256.slice(0, 8)}).`,
      changes: [],
    };
  }

  return {
    hasChanges: true,
    severity: hasAlert ? 'ALERT' : 'ACTION_REQUIRED',
    summary: hasAlert
      ? `Compliance alert detected across ${changes.length} check(s).`
      : `Detected ${changes.length} dataset update(s) ready for sync.`,
    changes,
  };
}

const STAGE_TO_NODE_ID: Record<WatcherStageId, string> = {
  schedule: 'S1',
  detect: 'S2',
  acquire: 'S3',
  ocr: 'S4',
  reconcile: 'S5',
  publish: 'S6',
};

export function buildWatcherMermaidDiagram(
  mode: MermaidViewMode,
  activeStageId?: WatcherStageId | null
): string {
  const sharedClasses = [
    '  classDef stage fill:#ffffff,stroke:#94a3b8,stroke-width:1.5px,color:#0f172a;',
    '  classDef decision fill:#f8fafc,stroke:#0f4c81,stroke-width:1.5px,color:#0f172a;',
    '  classDef success fill:#ecfdf5,stroke:#059669,stroke-width:1.5px,color:#065f46;',
    '  classDef warn fill:#fffbeb,stroke:#d97706,stroke-width:1.5px,color:#92400e;',
    '  classDef active fill:#e0f2fe,stroke:#0f4c81,stroke-width:2.5px,color:#0c4a6e;',
  ].join('\n');

  if (mode === 'cadence') {
    return [
      'flowchart LR',
      '  T0["GitHub Actions / Local Cron<br/>watchMinimumWages.ts"] --> W{"Current Date<br/>in WIB?"}',
      '  W -->|"Nov 1 - Dec 31<br/>Peak Statutory Window"| C1["Every 6 Hours<br/>0 */6 * 11-12 *<br/>Watch 38 UMP & 514 UMK"]',
      '  W -->|"Jan 1 - Feb 28<br/>Sectoral & Revisions"| C2["Daily 09:00 WIB<br/>0 2 * 1-2 *<br/>Watch UMSP / UMSK / Court Fixes"]',
      '  W -->|"Mar 1 - Oct 31<br/>Maintenance"| C3["Weekly Monday<br/>0 2 * * 1<br/>Heartbeat & Feed Sync"]',
      '  C1 --> P["Probe calcuid.com +<br/>38 Provincial JDIH Portals"]',
      '  C2 --> P',
      '  C3 --> P',
      '  P --> D{"New SK Gubernur<br/>or Version Delta?"}',
      '  D -->|"No Change"| N["Record Heartbeat<br/>watcher-state.json"]',
      '  D -->|"Delta Found"| R["Trigger Hybrid OCR &<br/>514-City Rebuild"]',
      sharedClasses,
      '  class T0,P stage;',
      '  class W,D decision;',
      '  class C1 warn;',
      '  class C2,C3,N stage;',
      '  class R success;',
    ].join('\n');
  }

  if (mode === 'reconciliation') {
    return [
      'flowchart LR',
      '  A["514 Canonical Cities<br/>Kemendagri Registry"] --> B{"Signed UMK<br/>PDF Row?"}',
      '  B -->|"Yes (225)"| C["Verified UMK PDF<br/>Newest Decree Wins"]',
      '  B -->|"No"| D{"Signed UMP<br/>PDF?"}',
      '  D -->|"Yes (247)"| E["Legal Provincial<br/>UMP PDF Floor"]',
      '  D -->|"No (42 / 8.17%)"| F["Kemnaker / Report<br/>Fallback Audit List"]',
      '  C --> G["Floor Check<br/>UMK >= UMP"]',
      '  E --> G',
      '  F --> G',
      '  G --> H{"514 Rows · 0 NULL<br/>Fallback <= 20%?"}',
      '  H -->|"Pass"| I["Atomic 514-City CSV<br/>+ SHA-256 Snapshot"]',
      '  H -->|"Breach > 20%"| J["Block Publish &<br/>Repeat JDIH Hunt"]',
      sharedClasses,
      '  class A,C,E,G stage;',
      '  class B,D,H decision;',
      '  class F,J warn;',
      '  class I success;',
    ].join('\n');
  }

  // Default: 'pipeline' — 6-stage end-to-end watcher workflow (clean landscape LR)
  const activeNode = activeStageId ? STAGE_TO_NODE_ID[activeStageId] : null;
  const stageNodes = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'].filter((n) => n !== activeNode);

  return [
    'flowchart LR',
    '  S1["01. Schedule Gate<br/>6h Nov-Dec · Daily Jan-Feb<br/>Weekly Mar-Oct"] --> S2["02. Source Probe<br/>calcuid JSON +<br/>38 JDIH Portals"]',
    '  S2 --> D1{"New Decree<br/>or Delta?"}',
    '  D1 -->|"No Change"| NOOP["Log Heartbeat<br/>watcher-state.json"]',
    '  D1 -->|"Delta Found"| S3["03. PDF Archive<br/>SSRF Guard +<br/>SHA-256 Store"]',
    '  S3 --> D2{"Digital Text<br/>>= 80 ch/pg?"}',
    '  D2 -->|"Yes"| OCR1["unpdf Extractor<br/>$0.00 / page"]',
    '  D2 -->|"Scan"| OCR2["Gemini Vision<br/>Terbilang Check"]',
    '  OCR1 --> S4["04. Hybrid OCR<br/>UMP/UMK/UMSP<br/>Structured Rows"]',
    '  OCR2 --> S4',
    '  S4 --> S5["05. Quality Gates<br/>514 Cities · 0 NULL<br/>Fallback <= 20%"]',
    '  S5 --> D3{"All 5 Gates<br/>Pass?"}',
    '  D3 -->|"Fail"| HOLD["Quarantine to<br/>Manual Sampling"]',
    '  D3 -->|"Pass"| S6["06. Atomic Publish<br/>514-City CSV +<br/>API Diff Alert"]',
    sharedClasses,
    `  class ${stageNodes.join(',')},OCR1,OCR2,NOOP stage;`,
    '  class D1,D2,D3 decision;',
    '  class HOLD warn;',
    activeNode ? `  class ${activeNode} active;` : '  class S6 success;',
  ].join('\n');
}

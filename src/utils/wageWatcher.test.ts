import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWatcherMermaidDiagram,
  determineWatcherCadence,
  diffWatcherSnapshots,
  evaluateQualityGates,
  WATCHER_STAGES,
  type WatcherSnapshotSummary,
} from './wageWatcher';

test('determineWatcherCadence maps Indonesia statutory windows accurately', () => {
  const peak = determineWatcherCadence(new Date('2026-11-22T02:00:00Z'));
  assert.equal(peak.windowId, 'PEAK_DECREE_WINDOW');
  assert.equal(peak.intervalHours, 6);
  assert.equal(peak.targetFiscalYear, 2027);

  const sectoral = determineWatcherCadence(new Date('2026-01-18T02:00:00Z'));
  assert.equal(sectoral.windowId, 'SECTORAL_REVISION_WINDOW');
  assert.equal(sectoral.intervalHours, 24);
  assert.equal(sectoral.targetFiscalYear, 2026);

  const maintenance = determineWatcherCadence(new Date('2026-07-10T02:00:00Z'));
  assert.equal(maintenance.windowId, 'MAINTENANCE_WINDOW');
  assert.equal(maintenance.intervalHours, 168);
  assert.equal(maintenance.targetFiscalYear, 2026);
});

test('evaluateQualityGates passes healthy 514-city corpus and fails on >20% fallback or NULLs', () => {
  const healthy = evaluateQualityGates({
    totalCities: 514,
    nullWageCities: 0,
    nonPdfFallbackPct: 8.17,
    provincesWithOfficialPdf: 37,
    provincesTotal: 38,
    umkBelowUmpViolations: 0,
    csvSha256: 'a1b2c3d4e5f678901234567890abcdef',
  });
  assert.equal(healthy.length, 5);
  assert.equal(healthy.every((g) => g.passed), true);

  const breached = evaluateQualityGates({
    totalCities: 512,
    nullWageCities: 3,
    nonPdfFallbackPct: 24.5,
    provincesWithOfficialPdf: 28,
    provincesTotal: 38,
    umkBelowUmpViolations: 2,
    csvSha256: 'a1b2c3d4e5f678901234567890abcdef',
  });
  assert.equal(breached.every((g) => !g.passed), true);
});

test('diffWatcherSnapshots detects unchanged baseline, version update, and fallback alert', () => {
  const base: WatcherSnapshotSummary = {
    capturedAtIso: '2026-12-01T00:00:00Z',
    upstreamVersion: '2026.08.27',
    upstreamDataAsOf: '2026-08-27',
    upstreamSourceDocumentsCount: 62,
    upstreamLiveOk: true,
    localOfficialPdfCount: 101,
    provincesWithOfficialPdf: 37,
    totalCities: 514,
    nullWageCities: 0,
    nonPdfFallbackPct: 8.17,
    csvSha256: '11112222333344445555666677778888',
  };

  const firstRun = diffWatcherSnapshots(null, base);
  assert.equal(firstRun.severity, 'INFO');
  assert.equal(firstRun.hasChanges, false);

  const unchanged = diffWatcherSnapshots(base, { ...base, capturedAtIso: '2026-12-02T00:00:00Z' });
  assert.equal(unchanged.severity, 'NONE');
  assert.equal(unchanged.hasChanges, false);

  const bumped = diffWatcherSnapshots(base, {
    ...base,
    upstreamVersion: '2027.11.25',
    upstreamDataAsOf: '2026-11-25',
    upstreamSourceDocumentsCount: 74,
    csvSha256: '99998888777766665555444433332222',
  });
  assert.equal(bumped.hasChanges, true);
  assert.equal(bumped.severity, 'ACTION_REQUIRED');
  assert.equal(bumped.changes.length, 3);

  const breached = diffWatcherSnapshots(base, {
    ...base,
    nonPdfFallbackPct: 23.4,
  });
  assert.equal(breached.severity, 'ALERT');
  assert.equal(breached.hasChanges, true);
});

test('buildWatcherMermaidDiagram generates valid Mermaid definitions for all 3 modes', () => {
  assert.equal(WATCHER_STAGES.length, 6);

  const pipeline = buildWatcherMermaidDiagram('pipeline', 'ocr');
  assert.match(pipeline, /^flowchart LR/);
  assert.match(pipeline, /class S4 active;/);
  assert.match(pipeline, /unpdf Extractor/);
  assert.match(pipeline, /Gemini Vision/);

  const cadence = buildWatcherMermaidDiagram('cadence');
  assert.match(cadence, /^flowchart LR/);
  assert.match(cadence, /Nov 1 - Dec 31/);

  const reconciliation = buildWatcherMermaidDiagram('reconciliation');
  assert.match(reconciliation, /^flowchart LR/);
  assert.match(reconciliation, /514 Canonical Cities/);
});

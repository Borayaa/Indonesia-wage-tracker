import { runWageWatcher } from '../src/server/wageWatcherService.ts';

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const jsonOutput = args.has('--json');

  const { run } = await runWageWatcher({
    trigger: process.env.GITHUB_ACTIONS === 'true' ? 'scheduled' : 'cli',
    dryRun,
  });

  if (jsonOutput) {
    console.log(JSON.stringify(run, null, 2));
  } else {
    console.log('=== UpahID Indonesia Minimum Wage Watcher ===');
    console.log(`Run ID:        ${run.runId}`);
    console.log(`Trigger:       ${run.trigger}${dryRun ? ' (dry-run)' : ''}`);
    console.log(`Window:        ${run.cadenceWindow}`);
    console.log(`Upstream Feed: v${run.snapshot.upstreamVersion} (${run.snapshot.upstreamLiveOk ? 'LIVE' : 'FALLBACK'})`);
    console.log(`PDF Archive:   ${run.snapshot.localOfficialPdfCount} signed PDFs (${run.snapshot.provincesWithOfficialPdf}/38 provinces)`);
    console.log(`514-City CSV:  ${run.snapshot.totalCities} cities, ${run.snapshot.nullWageCities} NULLs, SHA ${run.snapshot.csvSha256.slice(0, 12)}`);
    console.log(`Fallback Rate: ${run.snapshot.nonPdfFallbackPct.toFixed(2)}% (limit <= 20.00%)`);
    console.log(`Diff Summary:  [${run.diff.severity}] ${run.diff.summary}`);
    console.log('Quality Gates:');
    for (const gate of run.gates) {
      console.log(`  [${gate.passed ? 'PASS' : 'FAIL'}] ${gate.label}: ${gate.actual} (threshold ${gate.threshold})`);
    }
  }

  if (!run.allGatesPassed) {
    console.error('One or more minimum wage compliance gates failed.');
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Watcher execution failed:', err);
  process.exitCode = 1;
});

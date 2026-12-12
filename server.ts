import express from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getDocumentProxy } from 'unpdf';
import {
  assembleDatasetPayload,
  parseCalcuid2027Csv,
  parseCalcuidDataset,
  serializeWagesToCsv,
  type CalcuidRawMetadata,
  type CalcuidRawPayload,
} from './src/utils/wageEngine.ts';
import type { UpstreamMetadata, WageDatasetPayload, WageRecord } from './src/types/wage.ts';
import { fetchVerifiedPublicPdf, processDecreePdfBuffer } from './src/server/ocrService.ts';
import { mergeOcrRowsInto514CityCsv, type ExtractedWageRow } from './src/utils/ocrEngine.ts';
import {
  buildManualSampleSet,
  parseVerifiedPdfCsv,
  type PdfCatalogMeta,
} from './src/utils/sampleCheck.ts';
import { getWatcherStatusPayload, runWageWatcher } from './src/server/wageWatcherService.ts';

const execFileAsync = promisify(execFile);
const pdfPageCountCache = new Map<string, number>();
const PDF_PREVIEW_CACHE_DIR = path.join(os.tmpdir(), 'upahid-pdf-previews');

async function getLocalPdfPageCount(resolvedPdfPath: string): Promise<number> {
  const cached = pdfPageCountCache.get(resolvedPdfPath);
  if (cached) return cached;
  try {
    const data = new Uint8Array(fs.readFileSync(resolvedPdfPath));
    const doc = await getDocumentProxy(data);
    const numPages = Math.max(1, doc.numPages || 1);
    pdfPageCountCache.set(resolvedPdfPath, numPages);
    return numPages;
  } catch {
    return 2;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CALCUID_DATASET_PAGE = 'https://calcuid.com/data/upah-minimum/';
const CALCUID_JSON_URL = 'https://calcuid.com/data/upah-minimum/upah-minimum-indonesia-2026.json';
const CALCUID_CSV_URL = 'https://calcuid.com/data/upah-minimum/ump-umk-indonesia.csv';
const CALCUID_META_URL = 'https://calcuid.com/data/upah-minimum/metadata.json';

const CACHE_TTL_MS = 10 * 60 * 1000;

interface CachedDataset {
  payload: WageDatasetPayload;
  cachedAtMs: number;
}

let cachedDataset: CachedDataset | null = null;

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'UpahID-Registry/2.0 (+https://calcuid.com/data/upah-minimum/)',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 8000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'text/csv,text/plain,*/*',
        'User-Agent': 'UpahID-Registry/2.0 (+https://calcuid.com/data/upah-minimum/)',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function loadWageDataset(forceRefresh = false): Promise<WageDatasetPayload> {
  const nowMs = Date.now();
  if (!forceRefresh && cachedDataset && nowMs - cachedDataset.cachedAtMs < CACHE_TTL_MS) {
    return {
      ...cachedDataset.payload,
      upstream: {
        ...cachedDataset.payload.upstream,
        cacheHit: true,
      },
    };
  }

  let liveRecords: WageRecord[] = [];
  let liveFetchSucceeded = false;
  let liveFetchError: string | undefined;
  let datasetTitle = 'Upah Minimum Indonesia 2027';
  let upstreamVersion = '2026.11.30';
  let upstreamDataAsOf = '2026-11-30';
  let license = 'CC BY 4.0';
  let legalBasis = 'Keputusan Gubernur FY 2027 (Surat Menaker No. B-M/209/HI.01.00/XI/2026); PP 36/2021 jo. PP 51/2023';
  let sourceDocuments: Array<{ nomor: string; berkas: string }> = [];

  try {
    const [rawCsv2027, rawData, rawMeta] = await Promise.all([
      fetchTextWithTimeout(CALCUID_CSV_URL, 9000).catch(() => null),
      fetchJsonWithTimeout<CalcuidRawPayload>(CALCUID_JSON_URL, 9000).catch(() => null),
      fetchJsonWithTimeout<CalcuidRawMetadata>(CALCUID_META_URL, 7000).catch(() => null),
    ]);

    const live2027Records = rawCsv2027 ? parseCalcuid2027Csv(rawCsv2027) : [];
    const liveLegacyRecords = rawData ? parseCalcuidDataset(rawData) : [];
    // Keep only sectoral (UMSP/UMSK) from 2026 JSON + all live 2027 UMP/UMK from CSV
    const sectoralFromLegacy = liveLegacyRecords.filter(
      (r) => r.level === 'UMSP' || r.level === 'UMSK'
    );
    liveRecords = [...live2027Records, ...sectoralFromLegacy];
    liveFetchSucceeded = liveRecords.length > 0;

    if (rawData?.lisensi) license = rawData.lisensi;
    if (rawData?.sumber) legalBasis = rawData.sumber;

    if (rawMeta) {
      if (rawMeta.data_per) upstreamDataAsOf = rawMeta.data_per;
      if (rawMeta.versi) upstreamVersion = rawMeta.versi;
      if (Array.isArray(rawMeta.dokumen_sumber)) {
        sourceDocuments = rawMeta.dokumen_sumber;
      }
    }
    if (live2027Records.length > 0) {
      const maxVerifiedAt = live2027Records
        .map((r) => r.verifiedAt)
        .filter(Boolean)
        .sort()
        .pop();
      if (maxVerifiedAt && maxVerifiedAt > upstreamDataAsOf) {
        upstreamDataAsOf = maxVerifiedAt;
      }
    }
  } catch (err) {
    liveFetchSucceeded = false;
    liveFetchError =
      err instanceof Error
        ? `Upstream fetch failed (${err.message}); serving verified 38-province FY 2027 baseline + UMK records.`
        : 'Upstream fetch failed; serving verified 38-province FY 2027 baseline.';
  }

  const upstream: UpstreamMetadata = {
    providerName: 'calcuid.com (Open SK Gubernur Dataset — FY 2027 CSV)',
    datasetTitle,
    datasetPageUrl: CALCUID_DATASET_PAGE,
    jsonEndpointUrl: CALCUID_JSON_URL,
    csvEndpointUrl: CALCUID_CSV_URL,
    license,
    upstreamVersion,
    upstreamDataAsOf,
    legalBasis,
    liveFetchSucceeded,
    liveFetchError,
    fetchedAtIso: new Date(nowMs).toISOString(),
    cacheHit: false,
    liveRowsCount: {
      ump: liveRecords.filter((r) => r.level === 'UMP').length,
      umk: liveRecords.filter((r) => r.level === 'UMK').length,
      umsp: liveRecords.filter((r) => r.level === 'UMSP').length,
      umsk: liveRecords.filter((r) => r.level === 'UMSK').length,
      total: liveRecords.length,
    },
    sourceDocumentsCount: sourceDocuments.length,
    sourceDocuments,
  };

  const payload = assembleDatasetPayload(liveRecords, upstream, new Date(nowMs));
  cachedDataset = { payload, cachedAtMs: nowMs };
  return payload;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.get('/api/wages/live', async (req, res) => {
    try {
      const force = req.query.force === '1' || req.query.force === 'true';
      const payload = await loadWageDataset(force);
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load minimum wage dataset',
      });
    }
  });

  app.get('/api/wages/export.csv', async (_req, res) => {
    try {
      const payload = await loadWageDataset(false);
      const csv = serializeWagesToCsv(payload.records);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="indonesia-minimum-wage-2027-all-levels.csv"'
      );
      res.send(csv);
    } catch (err) {
      res.status(500).send(err instanceof Error ? err.message : 'CSV export failed');
    }
  });

  app.get('/api/wages/export-514-cities.csv', (_req, res) => {
    const csvPath = path.resolve(__dirname, 'indonesia_city_minimum_wage_2027.csv');
    if (!fs.existsSync(csvPath)) {
      res.status(404).send('514-city FY 2027 CSV file not found');
      return;
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="indonesia_city_minimum_wage_2027.csv"'
    );
    res.sendFile(csvPath);
  });

  app.get('/api/ocr/verified-official-pdfs.csv', (_req, res) => {
    const csvPath = path.resolve(__dirname, 'ocr_verified_official_pdfs_2026.csv');
    if (!fs.existsSync(csvPath)) {
      res.status(404).send('Verified official PDF OCR CSV file not found');
      return;
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="ocr_verified_official_pdfs_2026.csv"'
    );
    res.sendFile(csvPath);
  });

  app.get('/api/ocr/local-corpus', (_req, res) => {
    const summaryPath = path.resolve(__dirname, 'data', 'jdih-pdfs', 'coverage-summary.json');
    if (!fs.existsSync(summaryPath)) {
      res.status(404).json({ error: 'Local verified PDF corpus summary not found.' });
      return;
    }
    try {
      const raw = fs.readFileSync(summaryPath, 'utf8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.send(raw);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load local PDF corpus summary.',
      });
    }
  });

  app.get('/api/ocr/local-pdf/:filename', (req, res) => {
    const rawName = typeof req.params.filename === 'string' ? req.params.filename : '';
    if (!/^[a-zA-Z0-9._-]+\.pdf$/i.test(rawName) || rawName.includes('..')) {
      res.status(400).json({ error: 'Invalid PDF filename.' });
      return;
    }
    const baseDir = path.resolve(__dirname, 'data', 'jdih-pdfs');
    const resolved = path.resolve(baseDir, rawName);
    if (!resolved.startsWith(`${baseDir}${path.sep}`)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'PDF file not found in local verified corpus.' });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${rawName}"`);
    res.sendFile(resolved);
  });

  app.get('/api/ocr/sample-check', async (req, res) => {
    try {
      const csvPath = path.resolve(__dirname, 'ocr_verified_official_pdfs_2026.csv');
      const summaryPath = path.resolve(__dirname, 'data', 'jdih-pdfs', 'coverage-summary.json');
      if (!fs.existsSync(csvPath) || !fs.existsSync(summaryPath)) {
        res.status(404).json({ error: 'Verified PDF OCR dataset not found.' });
        return;
      }

      const csvRows = parseVerifiedPdfCsv(fs.readFileSync(csvPath, 'utf8'));
      const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8')) as {
        totalOfficialPdfsOnDisk?: number;
        pdfs?: PdfCatalogMeta[];
      };
      const pdfCatalog = Array.isArray(summary.pdfs) ? summary.pdfs : [];
      const isRandom = req.query.random === '1' || req.query.random === 'true';

      const initialSamples = buildManualSampleSet(csvRows, pdfCatalog, {}, { random: isRandom });
      const baseDir = path.resolve(__dirname, 'data', 'jdih-pdfs');

      const enrichedSamples = await Promise.all(
        initialSamples.map(async (sample) => {
          const resolved = path.resolve(baseDir, sample.pdfFile);
          const totalPages =
            resolved.startsWith(`${baseDir}${path.sep}`) && fs.existsSync(resolved)
              ? await getLocalPdfPageCount(resolved)
              : sample.totalPages;
          const clampedDefaultPage = Math.max(1, Math.min(totalPages, sample.defaultPage));
          return {
            ...sample,
            totalPages,
            defaultPage: clampedDefaultPage,
          };
        })
      );

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        mode: isRandom ? 'random' : 'curated',
        totalCorpusPdfs: summary.totalOfficialPdfsOnDisk ?? pdfCatalog.length,
        samples: enrichedSamples,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to build PDF manual samples.',
      });
    }
  });

  app.get('/api/ocr/local-pdf-page/:filename', async (req, res) => {
    const rawName = typeof req.params.filename === 'string' ? req.params.filename : '';
    if (!/^[a-zA-Z0-9._-]+\.pdf$/i.test(rawName) || rawName.includes('..')) {
      res.status(400).json({ error: 'Invalid PDF filename.' });
      return;
    }
    const baseDir = path.resolve(__dirname, 'data', 'jdih-pdfs');
    const resolved = path.resolve(baseDir, rawName);
    if (!resolved.startsWith(`${baseDir}${path.sep}`)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'PDF file not found in local verified corpus.' });
      return;
    }

    const parsedPage = Number.parseInt(String(req.query.page ?? '1'), 10);
    if (!Number.isFinite(parsedPage) || parsedPage < 1 || parsedPage > 50) {
      res.status(400).json({ error: 'Page number must be an integer between 1 and 50.' });
      return;
    }

    try {
      fs.mkdirSync(PDF_PREVIEW_CACHE_DIR, { recursive: true });
      const cacheFile = path.join(PDF_PREVIEW_CACHE_DIR, `${rawName}__p${parsedPage}.jpg`);

      if (!fs.existsSync(cacheFile) || fs.statSync(cacheFile).size === 0) {
        await execFileAsync(
          'gs',
          [
            '-q',
            '-dSAFER',
            '-dNOPAUSE',
            '-dBATCH',
            '-sDEVICE=jpeg',
            '-dJPEGQ=86',
            '-r135',
            `-dFirstPage=${parsedPage}`,
            `-dLastPage=${parsedPage}`,
            `-sOutputFile=${cacheFile}`,
            resolved,
          ],
          { timeout: 15000, maxBuffer: 4 * 1024 * 1024 }
        );
      }

      if (!fs.existsSync(cacheFile) || fs.statSync(cacheFile).size === 0) {
        res.status(404).json({ error: 'Requested PDF page could not be rendered.' });
        return;
      }

      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(cacheFile);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'PDF page preview rendering failed.',
      });
    }
  });

  app.get('/api/wages/export.json', async (_req, res) => {
    try {
      const payload = await loadWageDataset(false);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="indonesia-minimum-wage-2027-all-levels.json"'
      );
      res.send(JSON.stringify(payload, null, 2));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'JSON export failed' });
    }
  });

  app.get('/api/watcher/status', async (_req, res) => {
    try {
      const payload = await getWatcherStatusPayload();
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load watcher workflow status.',
      });
    }
  });

  app.post('/api/watcher/run', async (_req, res) => {
    try {
      await runWageWatcher({ trigger: 'manual', dryRun: false });
      const payload = await getWatcherStatusPayload();
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Manual watcher run failed.',
      });
    }
  });

  const ocrJsonParser = express.json({ limit: '22mb' });

  app.post('/api/ocr/process-url', ocrJsonParser, async (req, res) => {
    try {
      const body = req.body as {
        url?: unknown;
        documentTitle?: unknown;
        forceAiVision?: unknown;
      };
      if (typeof body?.url !== 'string' || body.url.trim().length === 0) {
        res.status(400).json({ error: 'A valid public PDF URL is required.' });
        return;
      }

      const targetUrl = body.url.trim();
      const documentTitle =
        typeof body.documentTitle === 'string' && body.documentTitle.trim().length > 0
          ? body.documentTitle.trim().slice(0, 200)
          : targetUrl.split('/').pop() || 'Official Decree PDF';
      const forceAiVision = body.forceAiVision === true;

      const { buffer, finalUrl } = await fetchVerifiedPublicPdf(targetUrl);
      const result = await processDecreePdfBuffer({
        buffer,
        documentTitle,
        sourceUrl: finalUrl,
        forceAiVision,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF OCR processing failed.';
      const isClientError =
        /Invalid URL|Only http|Local or internal|Private or reserved|Blocked outbound|missing %PDF-|too small|exceeds the 15 MB/i.test(
          message
        );
      res.status(isClientError ? 400 : 502).json({ error: message });
    }
  });

  app.post('/api/ocr/process-upload', ocrJsonParser, async (req, res) => {
    try {
      const body = req.body as {
        fileName?: unknown;
        pdfBase64?: unknown;
        forceAiVision?: unknown;
      };
      if (typeof body?.pdfBase64 !== 'string' || body.pdfBase64.trim().length === 0) {
        res.status(400).json({ error: 'Uploaded PDF data (base64) is required.' });
        return;
      }

      const fileName =
        typeof body.fileName === 'string' && body.fileName.trim().length > 0
          ? body.fileName.trim().slice(0, 180)
          : 'uploaded-decree.pdf';
      const forceAiVision = body.forceAiVision === true;

      const cleanBase64 = body.pdfBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.byteLength > 15 * 1024 * 1024) {
        res.status(400).json({ error: 'Uploaded PDF exceeds the 15 MB processing limit.' });
        return;
      }

      const result = await processDecreePdfBuffer({
        buffer,
        documentTitle: fileName,
        fileName,
        forceAiVision,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Uploaded PDF OCR processing failed.';
      const isClientError = /missing %PDF-|too small|exceeds the 15 MB/i.test(message);
      res.status(isClientError ? 400 : 502).json({ error: message });
    }
  });

  app.post('/api/ocr/export-514-cities.csv', ocrJsonParser, (req, res) => {
    try {
      const csvPath = path.resolve(__dirname, 'indonesia_city_minimum_wage_2027.csv');
      if (!fs.existsSync(csvPath)) {
        res.status(404).send('Base 514-city FY 2027 CSV file not found');
        return;
      }
      const body = req.body as { rows?: unknown };
      const rows = Array.isArray(body?.rows) ? (body.rows as ExtractedWageRow[]) : [];
      const baseCsv = fs.readFileSync(csvPath, 'utf8');
      const mergedCsv = mergeOcrRowsInto514CityCsv(baseCsv, rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="indonesia_city_minimum_wage_2027.csv"'
      );
      res.send(mergedCsv);
    } catch (err) {
      res.status(500).send(err instanceof Error ? err.message : 'Failed to build 514-city CSV');
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UpahID server listening on http://localhost:${PORT}`);
  });
}

startServer();

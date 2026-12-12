export interface VerifiedPdfCsvRow {
  level: string;
  province: string;
  areaName: string;
  wageIdr: number;
  kbliCode: string;
  sectorName: string;
  writtenWordsId: string;
  decreeNumber: string;
  extractionMethod: string;
  pdfType: string;
  pdfFile: string;
  sourceUrl: string;
}

export interface PdfCatalogMeta {
  file: string;
  province: string;
  scope: string;
  decreeNumber: string;
  pdfType: string;
  extractionMethod: string;
  kb: number;
  verifiedRows: number;
}

export interface ManualSampleItem {
  id: string;
  pdfFile: string;
  province: string;
  areaName: string;
  level: string;
  wageIdr: number;
  csvPreviewRow: string;
  decreeNumber: string;
  extractionMethod: string;
  pdfType: string;
  fileKb: number;
  defaultPage: number;
  totalPages: number;
  verificationHint: string;
  initialScrollPct?: number;
}

/**
 * RFC-4180 compliant single-line CSV parser for local OCR verification datasets.
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

export function parseVerifiedPdfCsv(csvText: string): VerifiedPdfCsvRow[] {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const rows: VerifiedPdfCsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = parseCsvLine(line);
    if (cols.length < 11) continue;

    const wageIdr = Math.round(Number(cols[3]));
    if (!Number.isFinite(wageIdr) || wageIdr <= 0) continue;

    rows.push({
      level: cols[0].trim(),
      province: cols[1].trim(),
      areaName: cols[2].trim(),
      wageIdr,
      kbliCode: cols[4]?.trim() || '',
      sectorName: cols[5]?.trim() || '',
      writtenWordsId: cols[6]?.trim() || '',
      decreeNumber: cols[7]?.trim() || '',
      extractionMethod: cols[8]?.trim() || '',
      pdfType: cols[9]?.trim() || '',
      pdfFile: cols[10]?.trim() || '',
      sourceUrl: cols[11]?.trim() || '',
    });
  }
  return rows;
}

interface CuratedSampleSpec {
  pdfFile: string;
  matchArea: string;
  csvCityLabel: string;
  defaultPage: number;
  verificationHint: string;
  initialScrollPct?: number;
}

export const CURATED_DEFAULT_SAMPLES: CuratedSampleSpec[] = [
  {
    pdfFile: '16-keputusan-gubernur-no-1142-tahun-2025.pdf',
    matchArea: 'DKI Jakarta',
    csvCityLabel: 'Kota Administrasi Jakarta Pusat',
    defaultPage: 2,
    verificationHint: 'Page 2 · Diktum KESATU — Rp5.729.876,00 (scanned governor decree)',
    initialScrollPct: 0.48,
  },
  {
    pdfFile: '21-jabar-umk-2026.pdf',
    matchArea: 'Kota Bekasi',
    csvCityLabel: 'Kota Bekasi',
    defaultPage: 3,
    verificationHint: 'Page 3 · Table Row 1 — Kota Bekasi: 5.999.443 (digital-born BSrE PDF)',
    initialScrollPct: 0.04,
  },
  {
    pdfFile: '52-aceh-ump-2026.pdf',
    matchArea: 'Aceh',
    csvCityLabel: 'Kabupaten Aceh Besar',
    defaultPage: 2,
    verificationHint: 'Page 2 · Diktum KESATU — Rp3.932.552,00 (wet-ink signed & stamped)',
    initialScrollPct: 0.14,
  },
];

function guessWagePage(level: string, totalPages: number): number {
  if (totalPages <= 1) return 1;
  if (level === 'UMP') return Math.min(2, totalPages);
  if (totalPages >= 4) return Math.min(3, totalPages);
  return Math.min(2, totalPages);
}

/**
 * Builds 3 PDF samples paired with exactly 1 verified wage figure per PDF.
 * Curated mode returns 3 high-clarity benchmark decrees (DKI Jakarta, Jawa Barat, Aceh).
 * Random mode picks 3 distinct provinces from all PDFs with UMP/UMK rows.
 */
export function buildManualSampleSet(
  csvRows: VerifiedPdfCsvRow[],
  pdfCatalog: PdfCatalogMeta[],
  pageCounts: Record<string, number>,
  options: { random?: boolean; rng?: () => number } = {}
): ManualSampleItem[] {
  const catalogByFile = new Map<string, PdfCatalogMeta>();
  for (const meta of pdfCatalog) {
    catalogByFile.set(meta.file, meta);
  }

  const rowsByFile = new Map<string, VerifiedPdfCsvRow[]>();
  for (const row of csvRows) {
    if (!row.pdfFile) continue;
    // Focus manual sampling on UMP / UMK statutory wage floors
    if (row.level !== 'UMP' && row.level !== 'UMK') continue;
    const list = rowsByFile.get(row.pdfFile) ?? [];
    list.push(row);
    rowsByFile.set(row.pdfFile, list);
  }

  if (!options.random) {
    const curated: ManualSampleItem[] = [];
    for (const spec of CURATED_DEFAULT_SAMPLES) {
      const fileRows = rowsByFile.get(spec.pdfFile) ?? [];
      const row =
        fileRows.find((r) => r.areaName.toLowerCase() === spec.matchArea.toLowerCase()) ??
        fileRows[0];
      if (!row) continue;

      const meta = catalogByFile.get(spec.pdfFile);
      const totalPages = Math.max(1, pageCounts[spec.pdfFile] ?? spec.defaultPage);
      const defaultPage = Math.min(spec.defaultPage, totalPages);

      curated.push({
        id: `${spec.pdfFile}::${row.areaName}`,
        pdfFile: spec.pdfFile,
        province: row.province,
        areaName: row.areaName,
        level: row.level,
        wageIdr: row.wageIdr,
        csvPreviewRow: `${spec.csvCityLabel},${row.wageIdr}`,
        decreeNumber: row.decreeNumber || meta?.decreeNumber || spec.pdfFile,
        extractionMethod: row.extractionMethod || meta?.extractionMethod || 'AGENT_DIRECT_VISUAL_OCR',
        pdfType: row.pdfType || meta?.pdfType || 'SCANNED_IMAGE',
        fileKb: meta?.kb ?? 0,
        defaultPage,
        totalPages,
        verificationHint: spec.verificationHint,
        initialScrollPct: spec.initialScrollPct,
      });
    }
    if (curated.length === 3) return curated;
  }

  // Random sampling across distinct provinces
  const rng = options.rng ?? Math.random;
  const eligibleFiles = Array.from(rowsByFile.keys()).filter((f) => catalogByFile.has(f));

  // Fisher-Yates shuffle
  const shuffled = [...eligibleFiles];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  const chosen: ManualSampleItem[] = [];
  const usedProvinces = new Set<string>();

  for (const pdfFile of shuffled) {
    if (chosen.length >= 3) break;
    const meta = catalogByFile.get(pdfFile);
    const fileRows = rowsByFile.get(pdfFile);
    if (!meta || !fileRows || fileRows.length === 0) continue;
    if (usedProvinces.has(meta.province)) continue;

    usedProvinces.add(meta.province);
    const pickedRow = fileRows[Math.floor(rng() * fileRows.length)];
    const totalPages = Math.max(1, pageCounts[pdfFile] ?? 2);
    const defaultPage = guessWagePage(pickedRow.level, totalPages);

    chosen.push({
      id: `${pdfFile}::${pickedRow.areaName}`,
      pdfFile,
      province: pickedRow.province,
      areaName: pickedRow.areaName,
      level: pickedRow.level,
      wageIdr: pickedRow.wageIdr,
      csvPreviewRow: `${pickedRow.areaName},${pickedRow.wageIdr}`,
      decreeNumber: pickedRow.decreeNumber || meta.decreeNumber,
      extractionMethod: pickedRow.extractionMethod || meta.extractionMethod,
      pdfType: pickedRow.pdfType || meta.pdfType,
      fileKb: meta.kb,
      defaultPage,
      totalPages,
      verificationHint:
        pickedRow.level === 'UMP'
          ? `Check Page ${defaultPage} of ${totalPages} (Diktum KESATU / UMP 2026)`
          : `Check Page ${defaultPage} of ${totalPages} for ${pickedRow.areaName} (use arrows if on another page)`,
    });
  }

  return chosen;
}

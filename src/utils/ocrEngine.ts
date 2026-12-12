export interface OcrBenchmarkEngine {
  id: string;
  name: string;
  category: 'Hybrid AI VLM (Recommended)' | 'Frontier Multimodal VLM' | 'Specialized Document Parser' | 'AI-Native OCR API' | 'Cloud Enterprise OCR' | 'Open-Weight Self-Hosted';
  accuracyRankNote: string;
  indonesianTableQuality: 'Excellent' | 'Very High' | 'High' | 'Moderate';
  pricingModel: string;
  pricePer1kPagesUsd: number;
  pricePer1kPagesHighUsd?: number;
  supportsDigitalBypass: boolean;
  outputsStructuredJson: boolean;
  bestFor: string;
}

export interface CostEstimateInput {
  totalDecreePdfs: number;
  avgPagesPerPdf: number;
  digitalBornPercent: number; // 0 to 100
}

export interface EngineCostEstimate {
  engine: OcrBenchmarkEngine;
  totalPages: number;
  digitalBornPages: number;
  scannedPagesToOcr: number;
  billablePages: number;
  estimatedCostLowUsd: number;
  estimatedCostHighUsd: number;
}

export interface ExtractedWageRow {
  areaName: string;
  province: string;
  level: 'UMP' | 'UMK' | 'UMSP' | 'UMSK';
  wageIdr: number;
  writtenWordsId?: string;
  kbliCode?: string;
  sectorName?: string;
  pageNumber?: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface OcrExtractionResult {
  documentTitle: string;
  sourceUrl?: string;
  fileName?: string;
  fileSizeBytes: number;
  totalPages: number;
  totalExtractedChars: number;
  charsPerPage: number;
  pdfType: 'DIGITAL_BORN' | 'SCANNED_IMAGE' | 'MIXED_PDF' | 'GARBLED_LEGACY_OCR';
  scannedPagesCount?: number;
  extractionMethod: 'DIGITAL_TEXT_FREE' | 'DIGITAL_TEXT_WITH_AI_STRUCTURING' | 'GEMINI_MULTIMODAL_VISION_OCR';
  modelUsed?: string;
  estimatedApiCostUsd: number;
  processingMs: number;
  decreeNumber: string;
  decreeDate: string;
  province: string;
  year: number;
  effectiveFrom: string;
  rows: ExtractedWageRow[];
  rawTextPreview: string;
  auditNotes: string;
}

export const OCR_BENCHMARK_ENGINES: OcrBenchmarkEngine[] = [
  {
    id: 'hybrid-gemini-flash',
    name: 'Hybrid Digital Extractor (unpdf) + Gemini Flash Vision',
    category: 'Hybrid AI VLM (Recommended)',
    accuracyRankNote: 'Zero-error text layer on digital PDFs; strong multimodal table + Indonesian terbilang verification on scans',
    indonesianTableQuality: 'Very High',
    pricingModel: '$0.00 digital-born + ~$0.50–$1.00 / 1,000 scanned pages (token-based)',
    pricePer1kPagesUsd: 0.5,
    pricePer1kPagesHighUsd: 1.0,
    supportsDigitalBypass: true,
    outputsStructuredJson: true,
    bestFor: 'Active pipeline in this app — lowest cost with native structured JSON & legal wording cross-check',
  },
  {
    id: 'gemini-pro-vlm',
    name: 'Gemini Pro Multimodal Vision (Frontier VLM)',
    category: 'Frontier Multimodal VLM',
    accuracyRankNote: 'Top-tier OCR Arena ranking (~1751 ELO); excels on skewed scans, stamps, and merged KBLI cells',
    indonesianTableQuality: 'Excellent',
    pricingModel: 'Token-based (~$3.50–$6.00 equivalent / 1,000 scanned pages)',
    pricePer1kPagesUsd: 3.5,
    pricePer1kPagesHighUsd: 6.0,
    supportsDigitalBypass: true,
    outputsStructuredJson: true,
    bestFor: 'Severely degraded fax/MRC scanned decrees or high-stakes legal audits',
  },
  {
    id: 'llamaparse-agentic',
    name: 'LlamaParse (OCRia-1 — Cost-Effective / Agentic)',
    category: 'Specialized Document Parser',
    accuracyRankNote: 'ParseBench table leader (~90.9 table reconstruction score) on complex multi-page grids',
    indonesianTableQuality: 'Excellent',
    pricingModel: '$3.75–$4.50 / 1k pages (Cost-Effective) · $12.50–$15.00 / 1k pages (Agentic)',
    pricePer1kPagesUsd: 4.5,
    pricePer1kPagesHighUsd: 15.0,
    supportsDigitalBypass: false,
    outputsStructuredJson: true,
    bestFor: 'Dense multi-page sectoral UMSK tables with merged cells',
  },
  {
    id: 'mistral-ocr-4',
    name: 'Mistral OCR (v4.1 — Batch / Standard / Annotated)',
    category: 'AI-Native OCR API',
    accuracyRankNote: 'High multilingual accuracy (170+ languages) with native Markdown/HTML tables & bounding boxes',
    indonesianTableQuality: 'Very High',
    pricingModel: '$2.00 / 1k pages (Batch) · $4.00 (Standard) · $5.00 (Annotated JSON)',
    pricePer1kPagesUsd: 2.0,
    pricePer1kPagesHighUsd: 5.0,
    supportsDigitalBypass: false,
    outputsStructuredJson: true,
    bestFor: 'Predictable per-page pricing with bounding boxes for audit trails',
  },
  {
    id: 'cloud-docai-textract',
    name: 'Google Document AI / AWS Textract / Azure Doc Intelligence',
    category: 'Cloud Enterprise OCR',
    accuracyRankNote: 'Enterprise SLA plain OCR ($1.50–$2.00/1k); Table/Layout parsers cost $10–$15/1k pages',
    indonesianTableQuality: 'High',
    pricingModel: '$1.50 / 1k pages (Basic OCR) · $10.00–$15.00 / 1k pages (Layout/Tables)',
    pricePer1kPagesUsd: 1.5,
    pricePer1kPagesHighUsd: 15.0,
    supportsDigitalBypass: false,
    outputsStructuredJson: false,
    bestFor: 'Standardized cloud compliance pipelines already locked to GCP/AWS/Azure IAM',
  },
  {
    id: 'open-weight-chandra-mineru',
    name: 'Chandra OCR 2 / MinerU 2.5-Pro / PaddleOCR-VL',
    category: 'Open-Weight Self-Hosted',
    accuracyRankNote: 'Top open-source olmOCR & OmniDocBench layout accuracy; $0 API fee (requires GPU host)',
    indonesianTableQuality: 'Very High',
    pricingModel: '$0.00 API fee (GPU hosting ~$0.40–$1.20/hr self-managed)',
    pricePer1kPagesUsd: 0.0,
    pricePer1kPagesHighUsd: 0.0,
    supportsDigitalBypass: true,
    outputsStructuredJson: true,
    bestFor: 'Air-gapped / on-premise enterprise compliance where PDFs cannot leave private VPCs',
  },
];

export function estimateOcrCorpusCosts(input: CostEstimateInput): EngineCostEstimate[] {
  const totalDecreePdfs = Math.max(1, Math.round(input.totalDecreePdfs));
  const avgPagesPerPdf = Math.max(1, Math.round(input.avgPagesPerPdf));
  const digitalPct = Math.min(100, Math.max(0, input.digitalBornPercent));

  const totalPages = totalDecreePdfs * avgPagesPerPdf;
  const digitalBornPages = Math.round((totalPages * digitalPct) / 100);
  const scannedPagesToOcr = Math.max(0, totalPages - digitalBornPages);

  return OCR_BENCHMARK_ENGINES.map((engine) => {
    const billablePages = engine.supportsDigitalBypass ? scannedPagesToOcr : totalPages;
    const low = Number(((billablePages / 1000) * engine.pricePer1kPagesUsd).toFixed(4));
    const highRate = engine.pricePer1kPagesHighUsd ?? engine.pricePer1kPagesUsd;
    const high = Number(((billablePages / 1000) * highRate).toFixed(4));

    return {
      engine,
      totalPages,
      digitalBornPages,
      scannedPagesToOcr,
      billablePages,
      estimatedCostLowUsd: low,
      estimatedCostHighUsd: high,
    };
  });
}

export function classifyPdfType(totalPages: number, totalChars: number): {
  pdfType: 'DIGITAL_BORN' | 'SCANNED_IMAGE';
  charsPerPage: number;
} {
  const safePages = Math.max(1, totalPages);
  const charsPerPage = Math.round(totalChars / safePages);
  return {
    pdfType: charsPerPage >= 80 ? 'DIGITAL_BORN' : 'SCANNED_IMAGE',
    charsPerPage,
  };
}

/**
 * Detects PDFs whose embedded text layer was produced by broken legacy OCR
 * (e.g., Lampung JDIH decrees containing garbled symbols like `*'{}[];` inside words).
 */
export function detectGarbledOcrText(rawText: string): boolean {
  const sample = rawText.slice(0, 6000);
  if (sample.length < 120) return false;
  // Count unusual OCR artifact punctuation that rarely appears in clean legal Indonesian text
  const noiseMatches = sample.match(/[\[\]{}*~^`=|\\<>]|['";][A-Za-z]|[A-Za-z][*'^~][A-Za-z]/g);
  const noiseCount = noiseMatches ? noiseMatches.length : 0;
  const noisePer1k = (noiseCount / sample.length) * 1000;
  return noisePer1k >= 12;
}

/**
 * Per-page PDF classifier that catches:
 * - SCANNED_IMAGE: all pages have < 80 selectable chars
 * - MIXED_PDF: some pages are digital-born and some pages are scanned images (e.g., digital cover + scanned SK appendix)
 * - GARBLED_LEGACY_OCR: text layer exists but is corrupted legacy OCR output
 * - DIGITAL_BORN: clean selectable text across all pages
 */
export function classifyPdfPages(pageTexts: string[]): {
  pdfType: 'DIGITAL_BORN' | 'SCANNED_IMAGE' | 'MIXED_PDF' | 'GARBLED_LEGACY_OCR';
  totalPages: number;
  totalChars: number;
  charsPerPage: number;
  scannedPagesCount: number;
} {
  const safePages = pageTexts.length > 0 ? pageTexts : [''];
  const totalPages = safePages.length;
  const pageLengths = safePages.map((p) => p.trim().length);
  const totalChars = pageLengths.reduce((sum, n) => sum + n, 0);
  const charsPerPage = Math.round(totalChars / totalPages);
  const scannedPagesCount = pageLengths.filter((len) => len < 80).length;

  if (scannedPagesCount === totalPages) {
    return { pdfType: 'SCANNED_IMAGE', totalPages, totalChars, charsPerPage, scannedPagesCount };
  }
  if (scannedPagesCount > 0) {
    return { pdfType: 'MIXED_PDF', totalPages, totalChars, charsPerPage, scannedPagesCount };
  }
  const merged = safePages.join('\n');
  if (detectGarbledOcrText(merged)) {
    return { pdfType: 'GARBLED_LEGACY_OCR', totalPages, totalChars, charsPerPage, scannedPagesCount: 0 };
  }
  return { pdfType: 'DIGITAL_BORN', totalPages, totalChars, charsPerPage, scannedPagesCount: 0 };
}

export function parseIndonesianRupiahToken(raw: string): number {
  const trimmed = raw.trim();
  // Remove leading Rp / Rp. and whitespace
  let withoutPrefix = trimmed.replace(/^Rp\.?\s*/i, '').replace(/\s+/g, '');
  // Handle common Indonesian decree typo where cents use a dot instead of comma: e.g. 2.335.126.00
  if (/^\d{1,2}\.\d{3}\.\d{3}\.\d{2}$/.test(withoutPrefix)) {
    withoutPrefix = withoutPrefix.slice(0, -3) + ',' + withoutPrefix.slice(-2);
  }
  // Indonesian format uses '.' for thousands and optional ',dd' for cents
  const normalized = withoutPrefix.replace(/\./g, '').replace(',', '.');
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 1000000 && num <= 25000000 ? Math.round(num) : 0;
}

/**
 * Deterministic zero-cost parser for digital-born Indonesian SK Gubernur PDFs.
 * Extracts UMK table lines (Kabupaten/Kota + Rp amount) or UMP single-decree lines.
 */
export function parseDigitalBornDecreeText(
  rawText: string,
  fallbackProvince = ''
): {
  decreeNumber: string;
  province: string;
  year: number;
  rows: ExtractedWageRow[];
} {
  const cleanText = rawText.replace(/\r/g, '\n');

  // Extract Decree number
  const skMatch = cleanText.match(
    /(?:KEPUTUSAN\s+GUBERNUR[^.\n]{0,60}?NOMOR\s+([A-Z0-9./-]+\s+TAHUN\s+\d{4})|NOMOR\s+([A-Z0-9./-]+\s+TAHUN\s+\d{4})|NOMOR\s*[:.]?\s*([0-9A-Z./-]{5,40}))/i
  );
  const decreeNumber = skMatch
    ? `Keputusan Gubernur No. ${(skMatch[1] || skMatch[2] || skMatch[3] || '').trim()}`
    : 'Keputusan Gubernur (Digital PDF)';

  // Extract province name
  const provMatch = cleanText.match(
    /(?:GUBERNUR|PROVINSI)\s+(DKI\s+JAKARTA|JAWA\s+TENGAH|JAWA\s+TIMUR|JAWA\s+BARAT|BANTEN|BALI|LAMPUNG|DI\s+YOGYAKARTA|DAERAH\s+ISTIMEWA\s+YOGYAKARTA|ACEH|SUMATERA\s+UTARA|SUMATERA\s+BARAT|SUMATERA\s+SELATAN|RIAU|KEPULAUAN\s+RIAU|JAMBI|BENGKULU|KEPULAUAN\s+BANGKA\s+BELITUNG|NUSA\s+TENGGARA\s+BARAT|NUSA\s+TENGGARA\s+TIMUR|KALIMANTAN\s+BARAT|KALIMANTAN\s+TENGAH|KALIMANTAN\s+SELATAN|KALIMANTAN\s+TIMUR|KALIMANTAN\s+UTARA|SULAWESI\s+UTARA|SULAWESI\s+TENGAH|SULAWESI\s+SELATAN|SULAWESI\s+TENGGARA|GORONTALO|SULAWESI\s+BARAT|MALUKU\s+UTARA|MALUKU|PAPUA\s+BARAT\s+DAYA|PAPUA\s+BARAT|PAPUA\s+SELATAN|PAPUA\s+TENGAH|PAPUA\s+PEGUNUNGAN|PAPUA)/i
  );
  const toTitle = (s: string) =>
    s
      .toLowerCase()
      .split(/\s+/)
      .map((w) => (w === 'dki' || w === 'di' ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(' ');
  const province = provMatch ? toTitle(provMatch[1]) : fallbackProvince || 'Unknown Province';

  const wageYearMatch = cleanText.match(/UPAH\s+MINIMUM[^.\n]{0,100}?TAHUN\s+(202[5-8])/i);
  const allYearMatches = Array.from(cleanText.slice(0, 2000).matchAll(/TAHUN\s+(202[5-8])/gi)).map((ym) =>
    Number(ym[1])
  );
  const year = wageYearMatch
    ? Number(wageYearMatch[1])
    : allYearMatches.length > 0
      ? Math.max(...allYearMatches)
      : 2026;

  // Match UMK regency/city rows like:
  // "1. Kabupaten Cilacap Rp 2.773.184,00", "12. Kabupaten Wonogiri Rp.2.335.126.00",
  // or header-unit tables like Jawa Timur "1 KOTA SURABAYA 5.288.796"
  const rows: ExtractedWageRow[] = [];
  const seenAreas = new Set<string>();

  const normalizeAreaCase = (raw: string) => {
    const expanded = raw
      .replace(/^Kab\.\s*/i, 'Kabupaten ')
      .replace(/\s+/g, ' ')
      .trim();
    if (expanded === expanded.toUpperCase()) {
      return toTitle(expanded);
    }
    return expanded;
  };

  const umkWithRpRegex =
    /(?:^|[\n|;])\s*(?:\d{1,2}\.?\s+)?((?:Kabupaten|Kota|Kab\.)\s+[A-Za-z][A-Za-z .-]{2,38}?)\s+Rp\.?\s*([1-9][0-9.]{5,13}(?:[,.]\d{2})?)/gim;

  let m: RegExpExecArray | null;
  while ((m = umkWithRpRegex.exec(cleanText)) !== null) {
    const rawArea = normalizeAreaCase(m[1]);
    const wageIdr = parseIndonesianRupiahToken(m[2]);
    const key = rawArea.toLowerCase();
    if (wageIdr > 0 && !seenAreas.has(key)) {
      seenAreas.add(key);
      rows.push({
        areaName: rawArea,
        province,
        level: 'UMK',
        wageIdr,
        confidence: 'HIGH',
      });
    }
  }

  // Fallback UMK table pattern where "(Rp)" is in the column header and each row is "1 KOTA SURABAYA 5.288.796"
  if (rows.length === 0) {
    const umkNoRpRegex =
      /(?:^|[\n|;])\s*\d{1,2}\.?\s+((?:Kabupaten|Kota|Kab\.)\s+[A-Za-z][A-Za-z .-]{2,38}?)\s+([1-9]\.\d{3}\.\d{3}(?:[,.]\d{2})?)/gim;
    while ((m = umkNoRpRegex.exec(cleanText)) !== null) {
      const rawArea = normalizeAreaCase(m[1]);
      const wageIdr = parseIndonesianRupiahToken(m[2]);
      const key = rawArea.toLowerCase();
      if (wageIdr > 0 && !seenAreas.has(key)) {
        seenAreas.add(key);
        rows.push({
          areaName: rawArea,
          province,
          level: 'UMK',
          wageIdr,
          confidence: 'HIGH',
        });
      }
    }
  }

  // If no UMK table rows found, check for provincial UMP decree amount (e.g. "sebesar\nRp2.446.880,68 (dua juta ... rupiah)")
  if (rows.length === 0) {
    const umpMatch = cleanText.match(
      /(?:sebesar|ditetapkan\s+sebesar|upah\s+minimum\s+provinsi[\s\S]{0,140}?)\s*Rp\.?\s*([1-9][0-9.]{5,13}(?:[,.]\d{2})?)(?:\s*\(([^)]{10,180}rupiah)\))?/i
    );
    if (umpMatch) {
      const wageIdr = parseIndonesianRupiahToken(umpMatch[1]);
      const writtenWordsId = umpMatch[2] ? umpMatch[2].replace(/\s+/g, ' ').trim() : undefined;
      if (wageIdr > 0) {
        rows.push({
          areaName: province,
          province,
          level: 'UMP',
          wageIdr,
          writtenWordsId,
          confidence: 'HIGH',
        });
      }
    }
  }

  return { decreeNumber, province, year, rows };
}

/**
 * Validates that a user-supplied PDF URL is strictly public HTTP(S) and blocks
 * loopback, link-local, metadata, and RFC1918 private network hostnames/IPs.
 */
export function validatePublicPdfUrl(rawUrl: string): { valid: boolean; url?: URL; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Invalid URL format. Provide a full https:// URL to a PDF decree.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only http:// and https:// URLs are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { valid: false, error: 'Local or internal hostnames are not allowed.' };
  }

  if (isPrivateOrReservedIp(host)) {
    return { valid: false, error: 'Private or reserved IP addresses are not allowed.' };
  }

  return { valid: true, url: parsed };
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (clean === '::1' || clean === '::' || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) {
    return true;
  }
  const ipv4Match = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4Match) return false;
  const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

export function serializeExtractedRowsToSimpleCsv(rows: ExtractedWageRow[]): string {
  const lines = ['city,minimum_wage'];
  for (const r of rows) {
    const city = r.areaName.includes(',') ? `"${r.areaName.replace(/"/g, '""')}"` : r.areaName;
    lines.push(`${city},${Math.round(r.wageIdr)}`);
  }
  return lines.join('\n') + '\n';
}

/**
 * Merges newly OCR-extracted UMK/UMP rows into the complete 514-city `city,minimum_wage` CSV
 * (matching city_Indonesia.csv row-for-row with non-null provincial UMP fallbacks).
 */
export function mergeOcrRowsInto514CityCsv(
  base514Csv: string,
  ocrRows: ExtractedWageRow[]
): string {
  const lines = base514Csv.trim().split(/\r?\n/);
  if (lines.length === 0) return 'city,minimum_wage\n';

  const overrideByCity = new Map<string, number>();
  for (const row of ocrRows) {
    if (!row || !row.areaName || !Number.isFinite(row.wageIdr) || row.wageIdr <= 0) continue;
    const rounded = Math.round(row.wageIdr);
    if (row.level === 'UMK') {
      overrideByCity.set(row.areaName.toLowerCase().trim(), rounded);
    } else if (row.level === 'UMP' && /jakarta/i.test(row.province || row.areaName)) {
      for (const area of [
        'kota administrasi jakarta pusat',
        'kota administrasi jakarta utara',
        'kota administrasi jakarta barat',
        'kota administrasi jakarta selatan',
        'kota administrasi jakarta timur',
        'kabupaten administrasi kepulauan seribu',
      ]) {
        overrideByCity.set(area, rounded);
      }
    }
  }

  const out: string[] = ['city,minimum_wage'];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const lastComma = line.lastIndexOf(',');
    if (lastComma === -1) continue;
    const cityRaw = line.slice(0, lastComma).replace(/^"|"$/g, '').trim();
    const baseWage = Number(line.slice(lastComma + 1).trim());
    const overridden = overrideByCity.get(cityRaw.toLowerCase());
    const finalWage = overridden !== undefined && overridden > 0 ? overridden : Math.round(baseWage);
    const cityCell = cityRaw.includes(',') ? `"${cityRaw.replace(/"/g, '""')}"` : cityRaw;
    out.push(`${cityCell},${finalWage}`);
  }
  return out.join('\n') + '\n';
}

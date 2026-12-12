import dns from 'node:dns/promises';
import { GoogleGenAI, Type } from '@google/genai';
import { extractText, getDocumentProxy } from 'unpdf';
import {
  classifyPdfPages,
  isPrivateOrReservedIp,
  parseDigitalBornDecreeText,
  validatePublicPdfUrl,
  type ExtractedWageRow,
  type OcrExtractionResult,
} from '../utils/ocrEngine.ts';

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB strict safety cap

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets to run AI Vision OCR on scanned PDFs.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function assertPdfMagicBytes(buf: Buffer): void {
  if (buf.byteLength < 8) {
    throw new Error('Downloaded or uploaded file is too small to be a valid PDF.');
  }
  const header = buf.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new Error('The target resource did not return a valid PDF document (missing %PDF- signature).');
  }
}

async function assertPublicDnsResolution(hostname: string): Promise<void> {
  const resolved = await dns.lookup(hostname, { all: true });
  if (resolved.length === 0) {
    throw new Error('Could not resolve target hostname.');
  }
  for (const addr of resolved) {
    if (isPrivateOrReservedIp(addr.address)) {
      throw new Error('Blocked outbound request to private or reserved network address.');
    }
  }
}

export async function fetchVerifiedPublicPdf(rawUrl: string): Promise<{
  buffer: Buffer;
  finalUrl: string;
}> {
  const MAX_REDIRECTS = 5;
  let currentUrl = rawUrl.trim();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    let res: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const check = validatePublicPdfUrl(currentUrl);
      if (!check.valid || !check.url) {
        throw new Error(check.error || 'Invalid URL.');
      }

      await assertPublicDnsResolution(check.url.hostname);

      res = await fetch(check.url.toString(), {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          Accept: 'application/pdf,application/octet-stream;q=0.9,*/*;q=0.8',
          'User-Agent': 'UpahID-Decree-OCR/1.0',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          throw new Error(`Remote portal returned redirect HTTP ${res.status} without a Location header.`);
        }
        currentUrl = new URL(location, check.url).toString();
        continue;
      }

      break;
    }

    if (!res) {
      throw new Error('No response received from remote portal.');
    }
    if (res.status >= 300 && res.status < 400) {
      throw new Error('Too many redirects while downloading PDF.');
    }
    if (!res.ok) {
      throw new Error(`Remote portal returned HTTP ${res.status} when downloading PDF.`);
    }

    const declaredLength = Number(res.headers.get('content-length') || '0');
    if (declaredLength > MAX_PDF_BYTES) {
      throw new Error('PDF exceeds the 15 MB processing limit.');
    }

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength > MAX_PDF_BYTES) {
      throw new Error('PDF exceeds the 15 MB processing limit.');
    }

    const buffer = Buffer.from(arrayBuf);
    assertPdfMagicBytes(buffer);
    return { buffer, finalUrl: currentUrl };
  } finally {
    clearTimeout(timer);
  }
}

interface GeminiStructuredDecree {
  decreeNumber: string;
  decreeDate: string;
  province: string;
  year: number;
  effectiveFrom: string;
  auditNotes: string;
  rows: Array<{
    areaName: string;
    province: string;
    level: 'UMP' | 'UMK' | 'UMSP' | 'UMSK';
    wageIdr: number;
    writtenWordsId?: string;
    kbliCode?: string;
    sectorName?: string;
    pageNumber?: number;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  }>;
}

const DECREE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    decreeNumber: { type: Type.STRING, description: 'Full official SK Gubernur number, e.g. Keputusan Gubernur No. 1142 Tahun 2025' },
    decreeDate: { type: Type.STRING, description: 'Decree signature date in YYYY-MM-DD format if visible' },
    province: { type: Type.STRING, description: 'Official Indonesian province name' },
    year: { type: Type.INTEGER, description: 'Fiscal year the minimum wage applies to, e.g. 2026 or 2027' },
    effectiveFrom: { type: Type.STRING, description: 'Effective start date in YYYY-MM-DD, e.g. 2026-01-01' },
    auditNotes: { type: Type.STRING, description: 'Short compliance note on scan clarity, terbilang digit verification, or merged table cells' },
    rows: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          areaName: { type: Type.STRING, description: 'Exact Regency/City (Kabupaten .../Kota ...) or Province name' },
          province: { type: Type.STRING, description: 'Parent Indonesian province name' },
          level: { type: Type.STRING, description: 'One of UMP, UMK, UMSP, UMSK' },
          wageIdr: { type: Type.NUMBER, description: 'Numeric IDR monthly wage rounded to nearest rupiah (no formatting dots)' },
          writtenWordsId: { type: Type.STRING, description: 'Indonesian terbilang written words if printed in the decree' },
          kbliCode: { type: Type.STRING, description: '5-digit KBLI sector code if UMSP/UMSK' },
          sectorName: { type: Type.STRING, description: 'Official industry sector name if UMSP/UMSK' },
          pageNumber: { type: Type.INTEGER, description: '1-indexed PDF page number where this row appears' },
          confidence: { type: Type.STRING, description: 'HIGH, MEDIUM, or LOW based on scan legibility and digit-vs-terbilang match' },
        },
        required: ['areaName', 'province', 'level', 'wageIdr', 'confidence'],
      },
    },
  },
  required: ['decreeNumber', 'province', 'year', 'rows', 'auditNotes'],
};

const OCR_PRIMARY_MODEL = 'gemini-4-hydrogen';
const OCR_FALLBACK_MODEL = 'gemini-3.8-flash';

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runGeminiStructuredExtraction(params: {
  mode: 'VISION_PDF' | 'TEXT_CLEANUP';
  pdfBuffer?: Buffer;
  extractedText?: string;
  hintTitle: string;
}): Promise<GeminiStructuredDecree & { modelUsed: string }> {
  const ai = createGeminiClient();
  const systemInstruction =
    'You are an Indonesian legal compliance OCR specialist extracting statutory minimum wages (UMP, UMK, UMSP, UMSK) from official Keputusan Gubernur (SK Gubernur) documents. ' +
    'Read every single table row verbatim. Never fabricate or omit regencies/cities. ' +
    'Cross-check Indonesian thousands dots (e.g. Rp5.729.876,00 -> 5729876) against Indonesian written words (terbilang) whenever printed, and note any discrepancy in auditNotes.';

  const promptText =
    params.mode === 'VISION_PDF'
      ? `Perform high-accuracy visual OCR on this scanned Indonesian Governor Decree PDF ("${params.hintTitle}"). Extract the decree metadata and ALL minimum wage rows (UMP, UMK, UMSP, or UMSK) into the exact JSON schema. Preserve exact Kabupaten/Kota names and numeric Rupiah amounts.`
      : `Structure the following raw digital-born PDF text extracted from Indonesian Governor Decree ("${params.hintTitle}") into the exact JSON schema. Extract ALL minimum wage rows accurately without dropping any Kabupaten/Kota.\n\n--- RAW PDF TEXT ---\n${(params.extractedText || '').slice(0, 65000)}`;

  const contents =
    params.mode === 'VISION_PDF' && params.pdfBuffer
      ? {
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: params.pdfBuffer.toString('base64'),
              },
            },
            { text: promptText },
          ],
        }
      : promptText;

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
  let modelUsed = OCR_PRIMARY_MODEL;

  const attempts: Array<{ model: string; delayBeforeMs: number }> = [
    { model: OCR_PRIMARY_MODEL, delayBeforeMs: 0 },
    { model: OCR_PRIMARY_MODEL, delayBeforeMs: 1500 },
    { model: OCR_FALLBACK_MODEL, delayBeforeMs: 500 },
  ];
  let lastError: unknown = null;

  for (const attempt of attempts) {
    if (attempt.delayBeforeMs > 0) {
      await sleepMs(attempt.delayBeforeMs);
    }
    try {
      response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: DECREE_RESPONSE_SCHEMA,
        },
      });
      modelUsed = attempt.model;
      break;
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      const isTransient = /503|UNAVAILABLE|429|RESOURCE_EXHAUSTED|high demand|404|NOT_FOUND/i.test(errMsg);
      if (!isTransient) {
        throw err;
      }
    }
  }

  if (!response) {
    const rawMsg = lastError instanceof Error ? lastError.message : 'Gemini Vision OCR temporarily unavailable.';
    throw new Error(`AI Vision OCR service temporarily unavailable (${rawMsg.slice(0, 220)}). Please retry shortly.`);
  }

  const jsonText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(jsonText) as GeminiStructuredDecree;

  const normalizedRows: ExtractedWageRow[] = Array.isArray(parsed.rows)
    ? parsed.rows
        .filter((r) => r && r.areaName && Number(r.wageIdr) > 0)
        .map((r) => ({
          areaName: String(r.areaName).trim(),
          province: String(r.province || parsed.province || '').trim(),
          level: (['UMP', 'UMK', 'UMSP', 'UMSK'].includes(String(r.level).toUpperCase())
            ? String(r.level).toUpperCase()
            : 'UMK') as ExtractedWageRow['level'],
          wageIdr: Math.round(Number(r.wageIdr)),
          writtenWordsId: r.writtenWordsId ? String(r.writtenWordsId).trim() : undefined,
          kbliCode: r.kbliCode ? String(r.kbliCode).trim() : undefined,
          sectorName: r.sectorName ? String(r.sectorName).trim() : undefined,
          pageNumber: r.pageNumber ? Number(r.pageNumber) : undefined,
          confidence: (['HIGH', 'MEDIUM', 'LOW'].includes(String(r.confidence).toUpperCase())
            ? String(r.confidence).toUpperCase()
            : 'HIGH') as ExtractedWageRow['confidence'],
        }))
    : [];

  return {
    decreeNumber: parsed.decreeNumber || params.hintTitle,
    decreeDate: parsed.decreeDate || '',
    province: parsed.province || '',
    year: Number(parsed.year) || 2026,
    effectiveFrom: parsed.effectiveFrom || '2026-01-01',
    auditNotes: parsed.auditNotes || 'Extracted via Gemini multimodal PDF pipeline.',
    rows: normalizedRows,
    modelUsed,
  };
}

export async function processDecreePdfBuffer(params: {
  buffer: Buffer;
  documentTitle: string;
  sourceUrl?: string;
  fileName?: string;
  forceAiVision?: boolean;
}): Promise<OcrExtractionResult> {
  const startedAt = Date.now();
  assertPdfMagicBytes(params.buffer);
  const fileSizeBytes = params.buffer.byteLength;

  // Pass a slice copy to unpdf because pdf.js transfers/detaches the underlying ArrayBuffer
  const pdfCopy = new Uint8Array(params.buffer);
  const pdfDoc = await getDocumentProxy(pdfCopy);
  const { totalPages, text: perPageRaw } = await extractText(pdfDoc, { mergePages: false });
  const pageTexts = Array.isArray(perPageRaw)
    ? perPageRaw.map((p) => (typeof p === 'string' ? p : ''))
    : [typeof perPageRaw === 'string' ? perPageRaw : ''];
  const rawText = pageTexts.join('\n').trim();

  const { pdfType, charsPerPage, scannedPagesCount } = classifyPdfPages(pageTexts);

  // Fast Path 1: Clean Digital-born PDF -> zero-cost deterministic parser first!
  if (pdfType === 'DIGITAL_BORN' && !params.forceAiVision) {
    const deterministic = parseDigitalBornDecreeText(rawText);
    if (deterministic.rows.length > 0) {
      return {
        documentTitle: params.documentTitle,
        sourceUrl: params.sourceUrl,
        fileName: params.fileName,
        fileSizeBytes,
        totalPages,
        totalExtractedChars: rawText.length,
        charsPerPage,
        pdfType: 'DIGITAL_BORN',
        scannedPagesCount: 0,
        extractionMethod: 'DIGITAL_TEXT_FREE',
        estimatedApiCostUsd: 0,
        processingMs: Date.now() - startedAt,
        decreeNumber: deterministic.decreeNumber,
        decreeDate: '',
        province: deterministic.province,
        year: deterministic.year,
        effectiveFrom: `${deterministic.year}-01-01`,
        rows: deterministic.rows,
        rawTextPreview: rawText.slice(0, 1800),
        auditNotes: `Digital-born PDF detected (${charsPerPage} selectable chars/page across all ${totalPages} pages). Extracted directly at $0.00 OCR cost via embedded PDF text layer.`,
      };
    }

    // Digital-born PDF with complex/non-standard layout (e.g. sectoral UMSP/UMSK appendix): structure extracted text with Gemini
    const structured = await runGeminiStructuredExtraction({
      mode: 'TEXT_CLEANUP',
      extractedText: rawText,
      hintTitle: params.documentTitle,
    });
    return {
      documentTitle: params.documentTitle,
      sourceUrl: params.sourceUrl,
      fileName: params.fileName,
      fileSizeBytes,
      totalPages,
      totalExtractedChars: rawText.length,
      charsPerPage,
      pdfType: 'DIGITAL_BORN',
      scannedPagesCount: 0,
      extractionMethod: 'DIGITAL_TEXT_WITH_AI_STRUCTURING',
      modelUsed: structured.modelUsed,
      estimatedApiCostUsd: Number(((rawText.length / 4 / 1_000_000) * 0.3).toFixed(5)),
      processingMs: Date.now() - startedAt,
      decreeNumber: structured.decreeNumber,
      decreeDate: structured.decreeDate,
      province: structured.province,
      year: structured.year,
      effectiveFrom: structured.effectiveFrom,
      rows: structured.rows,
      rawTextPreview: rawText.slice(0, 1800),
      auditNotes: `${structured.auditNotes} (Clean digital-born text layer extracted first; structured with ${structured.modelUsed}.)`,
    };
  }

  // Stage 2: Scanned Image, Mixed PDF (digital cover + scanned appendix), or Garbled Legacy OCR -> Gemini Multimodal Vision OCR
  const visionResult = await runGeminiStructuredExtraction({
    mode: 'VISION_PDF',
    pdfBuffer: params.buffer,
    hintTitle: params.documentTitle,
  });

  // Estimate cost (~$0.00075/page for Flash-class multimodal vision)
  const estimatedApiCostUsd = Number(((totalPages / 1000) * 0.75).toFixed(5));
  const routingReason =
    pdfType === 'MIXED_PDF'
      ? `Mixed PDF detected (${scannedPagesCount} of ${totalPages} pages are scanned images); routed full PDF to ${visionResult.modelUsed} Vision OCR so scanned appendices are not missed.`
      : pdfType === 'GARBLED_LEGACY_OCR'
        ? `Corrupted legacy OCR text layer detected; bypassed broken embedded text and re-parsed visually via ${visionResult.modelUsed} Vision OCR.`
        : pdfType === 'SCANNED_IMAGE'
          ? `Pure scanned image PDF (0 selectable chars/page); parsed visually via ${visionResult.modelUsed} Vision OCR.`
          : `Forced visual OCR mode via ${visionResult.modelUsed}.`;

  return {
    documentTitle: params.documentTitle,
    sourceUrl: params.sourceUrl,
    fileName: params.fileName,
    fileSizeBytes,
    totalPages,
    totalExtractedChars: rawText.length,
    charsPerPage,
    pdfType,
    scannedPagesCount,
    extractionMethod: 'GEMINI_MULTIMODAL_VISION_OCR',
    modelUsed: visionResult.modelUsed,
    estimatedApiCostUsd,
    processingMs: Date.now() - startedAt,
    decreeNumber: visionResult.decreeNumber,
    decreeDate: visionResult.decreeDate,
    province: visionResult.province,
    year: visionResult.year,
    effectiveFrom: visionResult.effectiveFrom,
    rows: visionResult.rows,
    rawTextPreview:
      rawText.length > 0
        ? rawText.slice(0, 1800)
        : 'Scanned image PDF (0 selectable text characters) — parsed visually via Gemini multimodal PDF OCR.',
    auditNotes: `${visionResult.auditNotes} (${routingReason})`,
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPdfPages,
  classifyPdfType,
  detectGarbledOcrText,
  estimateOcrCorpusCosts,
  isPrivateOrReservedIp,
  mergeOcrRowsInto514CityCsv,
  parseDigitalBornDecreeText,
  parseIndonesianRupiahToken,
  serializeExtractedRowsToSimpleCsv,
  validatePublicPdfUrl,
} from './ocrEngine';
import { buildManualSampleSet, parseVerifiedPdfCsv } from './sampleCheck';

test('classifyPdfType distinguishes digital-born PDFs from scanned image PDFs', () => {
  const scanned = classifyPdfType(3, 0);
  assert.equal(scanned.pdfType, 'SCANNED_IMAGE');
  assert.equal(scanned.charsPerPage, 0);

  const digital = classifyPdfType(8, 13100);
  assert.equal(digital.pdfType, 'DIGITAL_BORN');
  assert.equal(digital.charsPerPage, 1638);
});

test('classifyPdfPages detects MIXED_PDF and GARBLED_LEGACY_OCR layers accurately', () => {
  const mixed = classifyPdfPages(['A'.repeat(1069), '', '', '']);
  assert.equal(mixed.pdfType, 'MIXED_PDF');
  assert.equal(mixed.scannedPagesCount, 3);

  const garbledText =
    "HI'[NA&4-2-2.SuratBripatiMesujiN*mor;=100.1'5'5i833511V.]6lMSJlzo2SHa1 Reko*.rr***l i*r.,ur..p*n upah Niinimum Kabr-rpaten {ufuI1i}totesuji 'ranun i0i6, '*t\"tggal 24 Desember 2025;";
  assert.equal(detectGarbledOcrText(garbledText), true);
  const garbled = classifyPdfPages([garbledText, garbledText]);
  assert.equal(garbled.pdfType, 'GARBLED_LEGACY_OCR');
});

test('estimateOcrCorpusCosts applies digital-born free bypass accurately', () => {
  const estimates = estimateOcrCorpusCosts({
    totalDecreePdfs: 76,
    avgPagesPerPdf: 5,
    digitalBornPercent: 60,
  });
  const hybrid = estimates.find((e) => e.engine.id === 'hybrid-gemini-flash');
  const mistral = estimates.find((e) => e.engine.id === 'mistral-ocr-4');
  assert.ok(hybrid && mistral);

  assert.equal(hybrid.totalPages, 380);
  assert.equal(hybrid.digitalBornPages, 228);
  assert.equal(hybrid.scannedPagesToOcr, 152);
  assert.equal(hybrid.billablePages, 152);
  assert.equal(mistral.billablePages, 380);
  assert.ok(hybrid.estimatedCostHighUsd < 0.2);
});

test('parseIndonesianRupiahToken parses Indonesian thousands separators, cents, and .00 typos', () => {
  assert.equal(parseIndonesianRupiahToken('Rp 5.729.876,00'), 5729876);
  assert.equal(parseIndonesianRupiahToken('2.446.880,68'), 2446881);
  assert.equal(parseIndonesianRupiahToken('Rp.2.335.126.00'), 2335126);
  assert.equal(parseIndonesianRupiahToken('Rp 5 191.541'), 5191541);
  assert.equal(parseIndonesianRupiahToken('not-a-number'), 0);
});

test('parseDigitalBornDecreeText extracts UMK table rows, header-only (Rp) tables, and decree metadata', () => {
  const jatengSample = `
    KEPUTUSAN GUBERNUR JAWA TENGAH
    NOMOR 100.3.3.1/505 TAHUN 2025
    TENTANG UPAH MINIMUM KABUPATEN/KOTA TAHUN 2026
    1. Kabupaten Cilacap Rp 2.773.184,00
    12. Kabupaten Wonogiri Rp.2.335.126.00
    33. Kota Semarang Rp 3.701.709,00
  `;
  const parsed = parseDigitalBornDecreeText(jatengSample);
  assert.equal(parsed.province, 'Jawa Tengah');
  assert.equal(parsed.year, 2026);
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[0].areaName, 'Kabupaten Cilacap');
  assert.equal(parsed.rows[1].wageIdr, 2335126);
  assert.equal(parsed.rows[2].areaName, 'Kota Semarang');

  const jatimSample = `
    KEPUTUSAN GUBERNUR JAWA TIMUR
    NOMOR 100.3.3.1/937/013/2025
    TENTANG UPAH MINIMUM KABUPATEN/KOTA DI JAWA TIMUR TAHUN 2026
    1 KOTA SURABAYA 5.288.796
    2 KABUPATEN GRESIK 5.195.401
  `;
  const parsedJatim = parseDigitalBornDecreeText(jatimSample);
  assert.equal(parsedJatim.province, 'Jawa Timur');
  assert.equal(parsedJatim.rows.length, 2);
  assert.equal(parsedJatim.rows[0].areaName, 'Kota Surabaya');
  assert.equal(parsedJatim.rows[0].wageIdr, 5288796);
});

test('validatePublicPdfUrl allows official JDIH URLs and blocks private/loopback SSRF targets', () => {
  assert.equal(
    validatePublicPdfUrl('https://jdih.jakarta.go.id/dokumen/2025KEPGUB00311142.pdf').valid,
    true
  );
  assert.equal(validatePublicPdfUrl('http://127.0.0.1/secret.pdf').valid, false);
  assert.equal(validatePublicPdfUrl('http://169.254.169.254/latest/meta-data/').valid, false);
  assert.equal(validatePublicPdfUrl('http://localhost:3000/test.pdf').valid, false);
  assert.equal(validatePublicPdfUrl('file:///etc/passwd').valid, false);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
});

test('serializeExtractedRowsToSimpleCsv produces exact city,minimum_wage format', () => {
  const csv = serializeExtractedRowsToSimpleCsv([
    { areaName: 'Kota Surabaya', province: 'Jawa Timur', level: 'UMK', wageIdr: 5288796, confidence: 'HIGH' },
    { areaName: 'DKI Jakarta', province: 'DKI Jakarta', level: 'UMP', wageIdr: 5729876, confidence: 'HIGH' },
  ]);
  assert.equal(csv, 'city,minimum_wage\nKota Surabaya,5288796\nDKI Jakarta,5729876\n');
});

test('mergeOcrRowsInto514CityCsv merges UMK/Jakarta UMP overrides while preserving all cities non-null', () => {
  const baseCsv = [
    'city,minimum_wage',
    'Kota Surabaya,5000000',
    'Kota Administrasi Jakarta Pusat,5500000',
    'Kabupaten Administrasi Kepulauan Seribu,5500000',
    'Kabupaten Bangli,3207459',
  ].join('\n');

  const merged = mergeOcrRowsInto514CityCsv(baseCsv, [
    { areaName: 'Kota Surabaya', province: 'Jawa Timur', level: 'UMK', wageIdr: 5288796, confidence: 'HIGH' },
    { areaName: 'DKI Jakarta', province: 'DKI Jakarta', level: 'UMP', wageIdr: 5729876, confidence: 'HIGH' },
  ]);

  assert.equal(
    merged,
    [
      'city,minimum_wage',
      'Kota Surabaya,5288796',
      'Kota Administrasi Jakarta Pusat,5729876',
      'Kabupaten Administrasi Kepulauan Seribu,5729876',
      'Kabupaten Bangli,3207459',
      '',
    ].join('\n')
  );
});

test('parseVerifiedPdfCsv and buildManualSampleSet return 3 distinct PDFs with 1 price each', () => {
  const sampleCsv = [
    'level,province,area_name,wage_idr,kbli_code,sector_name,terbilang,decree_number,extraction_method,pdf_type,pdf_file,source_url',
    'UMP,DKI Jakarta,DKI Jakarta,5729876,,,lima juta,SK 1142,AGENT_DIRECT_VISUAL_OCR,SCANNED_IMAGE,16-keputusan-gubernur-no-1142-tahun-2025.pdf,https://jdih.jakarta.go.id/',
    'UMK,Jawa Barat,Kota Bekasi,5999443,,,,SK 862,UNPDF_DIGITAL_BORN_FREE,DIGITAL_BORN,21-jabar-umk-2026.pdf,https://jdih.jabarprov.go.id/',
    'UMK,Jawa Barat,Kota Bandung,4737678,,,,SK 862,UNPDF_DIGITAL_BORN_FREE,DIGITAL_BORN,21-jabar-umk-2026.pdf,https://jdih.jabarprov.go.id/',
    'UMP,Aceh,Aceh,3932552,,,tiga juta,SK 1488,AGENT_DIRECT_VISUAL_OCR,SCANNED_IMAGE,52-aceh-ump-2026.pdf,https://jdih.acehprov.go.id/',
    'UMP,Bali,Bali,3207459,,,,SK 1011,AGENT_DIRECT_VISUAL_OCR,MIXED_PDF,01-keputusan-gubernur-bali-no-1011-03-m-hk-2025.pdf,https://disnakeresdm.baliprov.go.id/',
  ].join('\n');

  const rows = parseVerifiedPdfCsv(sampleCsv);
  assert.equal(rows.length, 5);

  const catalog = [
    { file: '16-keputusan-gubernur-no-1142-tahun-2025.pdf', province: 'DKI Jakarta', scope: 'UMP', decreeNumber: 'SK 1142', pdfType: 'SCANNED_IMAGE', extractionMethod: 'AGENT_DIRECT_VISUAL_OCR', kb: 186, verifiedRows: 1 },
    { file: '21-jabar-umk-2026.pdf', province: 'Jawa Barat', scope: 'UMK', decreeNumber: 'SK 862', pdfType: 'DIGITAL_BORN', extractionMethod: 'UNPDF_DIGITAL_BORN_FREE', kb: 631, verifiedRows: 27 },
    { file: '52-aceh-ump-2026.pdf', province: 'Aceh', scope: 'UMP', decreeNumber: 'SK 1488', pdfType: 'SCANNED_IMAGE', extractionMethod: 'AGENT_DIRECT_VISUAL_OCR', kb: 1068, verifiedRows: 1 },
    { file: '01-keputusan-gubernur-bali-no-1011-03-m-hk-2025.pdf', province: 'Bali', scope: 'UMP_UMSP', decreeNumber: 'SK 1011', pdfType: 'MIXED_PDF', extractionMethod: 'AGENT_DIRECT_VISUAL_OCR', kb: 2505, verifiedRows: 2 },
  ];

  const curated = buildManualSampleSet(rows, catalog, {
    '16-keputusan-gubernur-no-1142-tahun-2025.pdf': 3,
    '21-jabar-umk-2026.pdf': 4,
    '52-aceh-ump-2026.pdf': 2,
  });
  assert.equal(curated.length, 3);
  assert.equal(curated[0].wageIdr, 5729876);
  assert.equal(curated[1].wageIdr, 5999443);
  assert.equal(curated[2].wageIdr, 3932552);

  const random = buildManualSampleSet(rows, catalog, {}, { random: true, rng: () => 0.25 });
  assert.equal(random.length, 3);
  const distinctFiles = new Set(random.map((s) => s.pdfFile));
  assert.equal(distinctFiles.size, 3);
});



import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleDatasetPayload,
  evaluateFreshnessAudit,
  evaluateSalaryCompliance,
  filterAndSortWages,
  mergeWageRecords,
  parseCalcuid2027Csv,
  parseCalcuidDataset,
  serializeWagesToCsv,
  type CalcuidRawPayload,
} from './wageEngine';
import { PROVINCE_UMP_BASELINE } from '../data/indonesiaBaseline';
import type { UpstreamMetadata } from '../types/wage';

const SAMPLE_CALCUID_2027_CSV = `wilayah,nama,tingkat,induk,tahun,nilai_rupiah,sk_nomor,sk_tanggal,berlaku_dari,berlaku_sampai,sumber_url,jenis_upah,kbli,sector_name_official,sector_name_normalized,business_scale,source_document_type,source_page_url,source_file_url,source_diktum,verification_method,verification_status,verified_at,is_derived,derived_formula,effective_from_source,normalized_period_end,notes
dki-jakarta,DKI Jakarta,provinsi,,2027,6136941,Keputusan Gubernur No. 1270 Tahun 2026,2026-11-20,2027-01-01,2027-12-31,https://jdih.jakarta.go.id/2026KEPGUB00311270.pdf,UMP,,,,,Keputusan Gubernur,https://jdih.jakarta.go.id/15150,https://jdih.jakarta.go.id/2026KEPGUB00311270.pdf,KESATU,"PDF verified, Rp6.136.941,00",VERIFIED,2026-11-30,false,,2027-01-01,2027-12-31,
banten,Banten,provinsi,,2027,,,,2027-01-01,2027-12-31,,UMP,,,,,,,,,,SOURCE IDENTIFIED / VALUE NOT READ,2026-08-27,false,,2027-01-01,2027-12-31,"Pending JDIH upload"
jawa-tengah/kota-semarang,Kota Semarang,kabupaten-kota,Jawa Tengah,2027,4011616,Keputusan Gubernur No. 100.3.3.1/452 Tahun 2026,2026-11-25,2027-01-01,2027-12-31,https://jdih.jatengprov.go.id/452.pdf,UMK,,,,,Keputusan Gubernur,https://jdih.jatengprov.go.id/452,https://jdih.jatengprov.go.id/452.pdf,KESATU,"Table verified",VERIFIED,2026-11-30,false,,2027-01-01,2027-12-31,
dki-jakarta,DKI Jakarta,provinsi,,2026,5729876,Keputusan Gubernur No. 1142 Tahun 2025,2025-12-23,2026-01-01,2026-12-31,https://jdih.jakarta.go.id/old.pdf,UMP,,,,,Keputusan Gubernur,https://jdih.jakarta.go.id/old,https://jdih.jakarta.go.id/old.pdf,KESATU,"Old 2026",VERIFIED,2026-08-27,false,,2026-01-01,2026-12-31,
`;

const SAMPLE_CALCUID_RAW: CalcuidRawPayload = {
  dataset: 'Upah minimum Indonesia 2026',
  versi: '2026.08.27',
  lisensi: 'CC BY 4.0',
  umum: [
    [
      'wilayah',
      'nama',
      'tingkat',
      'induk',
      'tahun',
      'nilai_rupiah',
      'sk_nomor',
      'sk_tanggal',
      'berlaku_dari',
      'berlaku_sampai',
      'sumber_url',
      'jenis_upah',
      'source_page_url',
      'source_file_url',
      'verification_method',
      'verification_status',
      'verified_at',
      'notes',
    ],
    [
      'dki-jakarta',
      'DKI Jakarta',
      'provinsi',
      '',
      2026,
      5729876,
      'Keputusan Gubernur No. 1142 Tahun 2025',
      '2025-12-23',
      '2026-01-01',
      '2026-12-31',
      'https://jdih.jakarta.go.id/pdf',
      'UMP',
      'https://jdih.jakarta.go.id/detail',
      'https://jdih.jakarta.go.id/pdf',
      'PDF scan verified',
      'VERIFIED',
      '2026-08-27',
      '',
    ],
    [
      'jawa-timur/kota-surabaya',
      'Kota Surabaya',
      'kabupaten-kota',
      'Jawa Timur',
      2026,
      5288796,
      'Keputusan Gubernur No. 100.3.3.1/936/013/2025',
      '2025-12-24',
      '2026-01-01',
      '2026-12-31',
      'https://jdih.jatimprov.go.id/pdf',
      'UMK',
      'https://jdih.jatimprov.go.id/detail',
      'https://jdih.jatimprov.go.id/pdf',
      'Table parsed',
      'VERIFIED',
      '2026-08-27',
      '',
    ],
  ],
  sektoral: [
    [
      'provinsi_slug',
      'provinsi',
      'kabupaten_kota',
      'jenis_upah',
      'kbli_as_published',
      'sector_name_official',
      'nilai_rupiah',
      'general_wage_rupiah',
      'premium_rupiah',
      'premium_percent',
      'sk_nomor',
      'sk_tanggal',
      'source_page_url',
      'source_file_url',
      'verification_method',
      'verification_status',
      'verified_at',
      'effective_from_source',
      'normalized_period_end',
      'notes',
    ],
    [
      'dki-jakarta',
      'DKI Jakarta',
      '',
      'UMSP',
      '10437',
      'INDUSTRI MINYAK GORENG KELAPA SAWIT',
      5741201,
      5729876,
      11325,
      0.1976,
      'Keputusan Gubernur No. 33 Tahun 2026',
      '2026-01-20',
      'https://jdih.jakarta.go.id/14796',
      'https://jdih.jakarta.go.id/33.pdf',
      'PDF verified',
      'VERIFIED',
      '2026-08-27',
      '2026-01-01',
      '2026-12-31',
      '',
    ],
    [
      'jawa-timur',
      'Jawa Timur',
      'Kabupaten Gresik',
      'UMSK',
      '25920',
      'Jasa Industri Pengerjaan Khusus Logam',
      5348757,
      5195401,
      153356,
      2.9518,
      'Keputusan Gubernur No. 100.3.3.1/938/013/2025',
      '2025-12-24',
      'https://jdih.jatimprov.go.id/938',
      'https://files.jdih.jatimprov.go.id/938.pdf',
      'Table verified',
      'VERIFIED',
      '2026-08-27',
      '2026-01-01',
      '2026-12-31',
      '',
    ],
  ],
};

test('baseline covers all 38 Indonesian provinces and 514 regencies/cities with FY 2027 UMPs', () => {
  assert.equal(PROVINCE_UMP_BASELINE.length, 38);
  const totalRegencies = PROVINCE_UMP_BASELINE.reduce((sum, p) => sum + p.regencyCountTotal, 0);
  assert.equal(totalRegencies, 514);
  for (const p of PROVINCE_UMP_BASELINE) {
    assert.ok(p.ump2027 > 2000000, `${p.province} must have valid FY 2027 UMP`);
  }
});

test('parseCalcuid2027Csv parses verified 2027 rows, handles quoted commas, and skips blank placeholders', () => {
  const parsed = parseCalcuid2027Csv(SAMPLE_CALCUID_2027_CSV);
  assert.equal(parsed.length, 2);

  const jakarta = parsed.find((r) => r.level === 'UMP' && r.province === 'DKI Jakarta');
  assert.ok(jakarta);
  assert.equal(jakarta.year, 2027);
  assert.equal(jakarta.wageIdr, 6136941);
  assert.equal(jakarta.previousYearWageIdr, 5729876);
  assert.equal(jakarta.yoyChangePct, 7.1);
  assert.equal(jakarta.origin, 'calcuid-live');

  const semarang = parsed.find((r) => r.level === 'UMK' && r.areaName === 'Kota Semarang');
  assert.ok(semarang);
  assert.equal(semarang.wageIdr, 4011616);
  assert.equal(semarang.province, 'Jawa Tengah');
});

test('parseCalcuidDataset parses UMP, UMK, UMSP, and UMSK with KBLI and YoY calculations', () => {
  const parsed = parseCalcuidDataset(SAMPLE_CALCUID_RAW);
  assert.equal(parsed.length, 4);

  const jakarta = parsed.find((r) => r.level === 'UMP');
  assert.ok(jakarta);
  assert.equal(jakarta.wageIdr, 5729876);
  assert.equal(jakarta.previousYearWageIdr, 5396760);
  assert.equal(jakarta.yoyChangePct, 6.17);

  const umsp = parsed.find((r) => r.level === 'UMSP');
  assert.ok(umsp);
  assert.equal(umsp.kbliCode, '10437');
  assert.equal(umsp.sectoralPremiumIdr, 11325);

  const umsk = parsed.find((r) => r.level === 'UMSK');
  assert.ok(umsk);
  assert.equal(umsk.areaName, 'Kabupaten Gresik');
  assert.equal(umsk.kbliCode, '25920');
});

test('mergeWageRecords enforces newest-year precedence (FY 2027 supersedes FY 2026; live 2027 beats baseline 2027)', () => {
  const legacy2026 = parseCalcuidDataset(SAMPLE_CALCUID_RAW);
  const live2027 = parseCalcuid2027Csv(SAMPLE_CALCUID_2027_CSV);
  const merged = mergeWageRecords([...legacy2026, ...live2027]);

  const jakartaUmps = merged.filter((r) => r.level === 'UMP' && r.province === 'DKI Jakarta');
  assert.equal(jakartaUmps.length, 1);
  assert.equal(jakartaUmps[0].year, 2027);
  assert.equal(jakartaUmps[0].wageIdr, 6136941);
  assert.equal(jakartaUmps[0].origin, 'calcuid-live');

  // Kota Surabaya 2026 live record MUST NOT overwrite our newer FY 2027 Surabaya UMK (5,659,012)
  const surabaya = merged.find((r) => r.level === 'UMK' && r.areaName === 'Kota Surabaya');
  assert.ok(surabaya);
  assert.equal(surabaya.year, 2027);
  assert.equal(surabaya.wageIdr, 5659012);

  // Banten blank row in 2027 CSV falls back cleanly to our verified FY 2027 Banten baseline (3,372,829)
  const banten = merged.find((r) => r.level === 'UMP' && r.province === 'Banten');
  assert.ok(banten);
  assert.equal(banten.year, 2027);
  assert.equal(banten.wageIdr, 3372829);

  const allUmps = merged.filter((r) => r.level === 'UMP');
  assert.equal(allUmps.length, 38);
});

test('filterAndSortWages filters by level, province, island, and KBLI search accurately', () => {
  const merged = mergeWageRecords([
    ...parseCalcuidDataset(SAMPLE_CALCUID_RAW),
    ...parseCalcuid2027Csv(SAMPLE_CALCUID_2027_CSV),
  ]);

  const papuaUmps = filterAndSortWages(merged, {
    level: 'UMP',
    province: 'ALL',
    island: 'Papua',
    search: '',
    sortBy: 'wage_desc',
  });
  assert.equal(papuaUmps.length, 6);
  assert.equal(papuaUmps[0].province, 'Papua Selatan');
  assert.equal(papuaUmps[0].wageIdr, 4771600);

  const kbliSearch = filterAndSortWages(merged, {
    level: 'ALL',
    province: 'ALL',
    island: 'ALL',
    search: '25920',
    sortBy: 'wage_desc',
  });
  assert.equal(kbliSearch.length, 1);
  assert.equal(kbliSearch[0].level, 'UMSK');
});

test('evaluateFreshnessAudit reports FY 2027 enacted status accurately', () => {
  const audit = evaluateFreshnessAudit('2026-11-30', new Date('2026-12-11T12:00:00Z'));
  assert.equal(audit.activeFiscalYear, 2027);
  assert.equal(audit.isCurrentYearUpToDate, true);
  assert.equal(audit.upcomingWindowStatus, 'ENACTED');
  assert.equal(audit.governmentSourceAutomatic, false);
  assert.equal(audit.schedule2027.length, 5);
});

test('evaluateSalaryCompliance computes exact shortfall and compliance boolean against FY 2027 Kota Bekasi UMK', () => {
  const merged = mergeWageRecords(parseCalcuid2027Csv(SAMPLE_CALCUID_2027_CSV));
  const bekasi = merged.find((r) => r.areaName === 'Kota Bekasi');
  assert.ok(bekasi);
  assert.equal(bekasi.wageIdr, 6480058);

  const below = evaluateSalaryCompliance(6000000, bekasi);
  assert.equal(below.isCompliant, false);
  assert.equal(below.differenceIdr, 6000000 - 6480058);

  const above = evaluateSalaryCompliance(7000000, bekasi);
  assert.equal(above.isCompliant, true);
  assert.ok(above.differencePct > 8);
});

test('assembleDatasetPayload and serializeWagesToCsv produce consistent FY 2027 totals and valid CSV', () => {
  const live = [
    ...parseCalcuid2027Csv(SAMPLE_CALCUID_2027_CSV),
    ...parseCalcuidDataset(SAMPLE_CALCUID_RAW).filter(
      (r) => r.level === 'UMSP' || r.level === 'UMSK'
    ),
  ];
  const mockUpstream: UpstreamMetadata = {
    providerName: 'calcuid.com',
    datasetTitle: 'Upah Minimum Indonesia 2027',
    datasetPageUrl: 'https://calcuid.com/data/upah-minimum/',
    jsonEndpointUrl: 'https://calcuid.com/data/upah-minimum/upah-minimum-indonesia-2026.json',
    csvEndpointUrl: 'https://calcuid.com/data/upah-minimum/ump-umk-indonesia.csv',
    license: 'CC BY 4.0',
    upstreamVersion: '2026.11.30',
    upstreamDataAsOf: '2026-11-30',
    legalBasis: 'Surat Menaker No. B-M/209/HI.01.00/XI/2026',
    liveFetchSucceeded: true,
    fetchedAtIso: '2026-12-11T20:00:00Z',
    cacheHit: false,
    liveRowsCount: { ump: 1, umk: 1, umsp: 1, umsk: 1, total: 4 },
    sourceDocumentsCount: 0,
    sourceDocuments: [],
  };

  const payload = assembleDatasetPayload(live, mockUpstream, new Date('2026-12-11T12:00:00Z'));
  assert.equal(payload.totals.provincesCovered, 38);
  assert.equal(payload.totals.nationalRegenciesCount, 514);
  assert.equal(payload.totals.umpCount, 38);

  const bali = payload.provinces.find((p) => p.province === 'Bali');
  assert.ok(bali);
  assert.equal(bali.ump2026, 3207459);
  assert.equal(bali.ump2027, 4559287);
  assert.equal(bali.yoyChangePct, 42.15);

  const csv = serializeWagesToCsv(payload.records.slice(0, 3));
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[0].startsWith('level,admin_tier,area_name,province'));
});

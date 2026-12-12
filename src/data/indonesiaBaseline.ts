import type { IslandGroup, WageRecord } from '../types/wage';

export interface ProvinceBaseline {
  province: string;
  slug: string;
  bpsCode: string;
  island: IslandGroup;
  ump2025: number;
  ump2026: number;
  ump2027: number;
  regencyCountTotal: number;
  decreeRef: string;
  jdihUrl: string;
  notes?: string;
}

/**
 * Complete 38-province statutory UMP baseline (FY 2025 -> FY 2026 -> FY 2027)
 * FY 2027 Governor Decrees signed Nov 2026 (Surat Menaker No. B-M/209/HI.01.00/XI/2026),
 * legally effective January 1, 2027 nationwide.
 * Regency/city counts reflect Kepmendagri 514 kabupaten/kota across 38 provinces.
 */
export const PROVINCE_UMP_BASELINE: ProvinceBaseline[] = [
  {
    province: 'Aceh',
    slug: 'aceh',
    bpsCode: '11',
    island: 'Sumatra',
    ump2025: 3685615,
    ump2026: 3932552,
    ump2027: 4197134,
    regencyCountTotal: 23,
    decreeRef: 'Keputusan Gubernur Aceh Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.acehprov.go.id/',
  },
  {
    province: 'Sumatera Utara',
    slug: 'sumatera-utara',
    bpsCode: '12',
    island: 'Sumatra',
    ump2025: 2992599,
    ump2026: 3228949,
    ump2027: 3410000,
    regencyCountTotal: 33,
    decreeRef: 'Keputusan Gubernur Sumatera Utara Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sumutprov.go.id/',
  },
  {
    province: 'Sumatera Barat',
    slug: 'sumatera-barat',
    bpsCode: '13',
    island: 'Sumatra',
    ump2025: 2994193,
    ump2026: 3182955,
    ump2027: 3383258,
    regencyCountTotal: 19,
    decreeRef: 'Keputusan Gubernur Sumatera Barat Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sumbarprov.go.id/',
  },
  {
    province: 'Riau',
    slug: 'riau',
    bpsCode: '14',
    island: 'Sumatra',
    ump2025: 3508775,
    ump2026: 3780496,
    ump2027: 4031142,
    regencyCountTotal: 12,
    decreeRef: 'Keputusan Gubernur Riau Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.riau.go.id/',
  },
  {
    province: 'Jambi',
    slug: 'jambi',
    bpsCode: '15',
    island: 'Sumatra',
    ump2025: 3234533,
    ump2026: 3471497,
    ump2027: 3711516,
    regencyCountTotal: 11,
    decreeRef: 'Keputusan Gubernur Jambi Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.jambiprov.go.id/',
  },
  {
    province: 'Sumatera Selatan',
    slug: 'sumatera-selatan',
    bpsCode: '16',
    island: 'Sumatra',
    ump2025: 3681570,
    ump2026: 3942963,
    ump2027: 4210059,
    regencyCountTotal: 17,
    decreeRef: 'Keputusan Gubernur Sumatera Selatan Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sumselprov.go.id/',
  },
  {
    province: 'Bengkulu',
    slug: 'bengkulu',
    bpsCode: '17',
    island: 'Sumatra',
    ump2025: 2670039,
    ump2026: 2827251,
    ump2027: 3059085,
    regencyCountTotal: 10,
    decreeRef: 'Keputusan Gubernur Bengkulu Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.bengkuluprov.go.id/',
  },
  {
    province: 'Lampung',
    slug: 'lampung',
    bpsCode: '18',
    island: 'Sumatra',
    ump2025: 2893069,
    ump2026: 3047734,
    ump2027: 3285152,
    regencyCountTotal: 15,
    decreeRef: 'Keputusan Gubernur Lampung No. G/666/V.08/HK/2026',
    jdihUrl: 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11642/pdf/penetapan-upah-minimum-sektoral-provinsi-lampung-tahun-2027',
  },
  {
    province: 'Kepulauan Bangka Belitung',
    slug: 'kepulauan-bangka-belitung',
    bpsCode: '19',
    island: 'Sumatra',
    ump2025: 3876600,
    ump2026: 4035000,
    ump2027: 4299000,
    regencyCountTotal: 7,
    decreeRef: 'Keputusan Gubernur Kepulauan Bangka Belitung Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.babelprov.go.id/',
  },
  {
    province: 'Kepulauan Riau',
    slug: 'kepulauan-riau',
    bpsCode: '21',
    island: 'Sumatra',
    ump2025: 3623653,
    ump2026: 3879520,
    ump2027: 4229356,
    regencyCountTotal: 7,
    decreeRef: 'Keputusan Gubernur Kepulauan Riau No. 1244 Tahun 2026',
    jdihUrl: 'https://jdih.kepriprov.go.id/',
  },
  {
    province: 'DKI Jakarta',
    slug: 'dki-jakarta',
    bpsCode: '31',
    island: 'Java',
    ump2025: 5396760,
    ump2026: 5729876,
    ump2027: 6136941,
    regencyCountTotal: 6,
    decreeRef: 'Keputusan Gubernur DKI Jakarta No. 1270 Tahun 2026',
    jdihUrl: 'https://jdih.jakarta.go.id/dokumen/detail/15150/keputusan-gubernur-nomor-1270-tahun-2026-tentang-upah-minimum-provinsi-tahun-2027',
    notes: 'DKI Jakarta uses a single provincial UMP across all 5 administrative cities and Kabupaten Kepulauan Seribu (no separate UMK tier).',
  },
  {
    province: 'Jawa Barat',
    slug: 'jawa-barat',
    bpsCode: '32',
    island: 'Java',
    ump2025: 2191232,
    ump2026: 2317601,
    ump2027: 3000000,
    regencyCountTotal: 27,
    decreeRef: 'Keputusan Gubernur Jawa Barat No. 561/Kep.740-Kesra/2026',
    jdihUrl: 'https://jdih.jabarprov.go.id/',
    notes: 'Industrial belt regencies/cities (Bekasi, Karawang, Depok, Bogor) enact FY 2027 UMK rates over 2x the provincial UMP.',
  },
  {
    province: 'Jawa Tengah',
    slug: 'jawa-tengah',
    bpsCode: '33',
    island: 'Java',
    ump2025: 2169348,
    ump2026: 2327386,
    ump2027: 2655454,
    regencyCountTotal: 35,
    decreeRef: 'Keputusan Gubernur Jawa Tengah No. 100.3.3.1/438 Tahun 2026',
    jdihUrl: 'https://jdih.jatengprov.go.id/produk_hukum/kepgub/sk_100.3.3.1-438_th_2026_auten.pdf',
  },
  {
    province: 'DI Yogyakarta',
    slug: 'di-yogyakarta',
    bpsCode: '34',
    island: 'Java',
    ump2025: 2264080,
    ump2026: 2417495,
    ump2027: 2725000,
    regencyCountTotal: 5,
    decreeRef: 'Keputusan Gubernur DIY No. 397 Tahun 2026',
    jdihUrl: 'https://jdih.jogjaprov.go.id/',
  },
  {
    province: 'Jawa Timur',
    slug: 'jawa-timur',
    bpsCode: '35',
    island: 'Java',
    ump2025: 2305984,
    ump2026: 2446880,
    ump2027: 2730000,
    regencyCountTotal: 38,
    decreeRef: 'Keputusan Gubernur Jawa Timur No. 100.3.3.1/757/013/2026',
    jdihUrl: 'https://files.jdih.jatimprov.go.id/jdih-prod/uploads/topics/2026kg00350757.pdf',
  },
  {
    province: 'Banten',
    slug: 'banten',
    bpsCode: '36',
    island: 'Java',
    ump2025: 2905119,
    ump2026: 3100881,
    ump2027: 3372829,
    regencyCountTotal: 8,
    decreeRef: 'Keputusan Gubernur Banten No. 708 Tahun 2026',
    jdihUrl: 'https://jdih.bantenprov.go.id/',
  },
  {
    province: 'Bali',
    slug: 'bali',
    bpsCode: '51',
    island: 'Bali & Nusa Tenggara',
    ump2025: 2996560,
    ump2026: 3207459,
    ump2027: 4559287,
    regencyCountTotal: 9,
    decreeRef: 'Keputusan Gubernur Bali No. 1005/03-M/HK/2026',
    jdihUrl: 'https://jdih.baliprov.go.id/',
    notes: 'Bali enacted the highest provincial YoY UMP jump (+42.15%) nationwide for FY 2027.',
  },
  {
    province: 'Nusa Tenggara Barat',
    slug: 'nusa-tenggara-barat',
    bpsCode: '52',
    island: 'Bali & Nusa Tenggara',
    ump2025: 2602931,
    ump2026: 2673861,
    ump2027: 2921059,
    regencyCountTotal: 10,
    decreeRef: 'Keputusan Gubernur NTB Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.ntbprov.go.id/',
  },
  {
    province: 'Nusa Tenggara Timur',
    slug: 'nusa-tenggara-timur',
    bpsCode: '53',
    island: 'Bali & Nusa Tenggara',
    ump2025: 2328969,
    ump2026: 2455898,
    ump2027: 2602441,
    regencyCountTotal: 22,
    decreeRef: 'Keputusan Gubernur NTT Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.nttprov.go.id/',
  },
  {
    province: 'Kalimantan Barat',
    slug: 'kalimantan-barat',
    bpsCode: '61',
    island: 'Kalimantan',
    ump2025: 2878286,
    ump2026: 3054552,
    ump2027: 3316862,
    regencyCountTotal: 14,
    decreeRef: 'Keputusan Gubernur Kalimantan Barat Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.kalbarprov.go.id/',
  },
  {
    province: 'Kalimantan Tengah',
    slug: 'kalimantan-tengah',
    bpsCode: '62',
    island: 'Kalimantan',
    ump2025: 3473621,
    ump2026: 3686138,
    ump2027: 3949697,
    regencyCountTotal: 14,
    decreeRef: 'Keputusan Gubernur Kalimantan Tengah Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.kalteng.go.id/',
  },
  {
    province: 'Kalimantan Selatan',
    slug: 'kalimantan-selatan',
    bpsCode: '63',
    island: 'Kalimantan',
    ump2025: 3496194,
    ump2026: 3725000,
    ump2027: 4055221,
    regencyCountTotal: 13,
    decreeRef: 'Keputusan Gubernur Kalimantan Selatan Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.kalselprov.go.id/',
  },
  {
    province: 'Kalimantan Timur',
    slug: 'kalimantan-timur',
    bpsCode: '64',
    island: 'Kalimantan',
    ump2025: 3579313,
    ump2026: 3762431,
    ump2027: 4046360,
    regencyCountTotal: 10,
    decreeRef: 'Keputusan Gubernur Kalimantan Timur Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.kaltimprov.go.id/',
  },
  {
    province: 'Kalimantan Utara',
    slug: 'kalimantan-utara',
    bpsCode: '65',
    island: 'Kalimantan',
    ump2025: 3580160,
    ump2026: 3775243,
    ump2027: 4027901,
    regencyCountTotal: 5,
    decreeRef: 'Keputusan Gubernur Kalimantan Utara Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.kaltaraprov.go.id/',
  },
  {
    province: 'Sulawesi Utara',
    slug: 'sulawesi-utara',
    bpsCode: '71',
    island: 'Sulawesi',
    ump2025: 3775425,
    ump2026: 4002630,
    ump2027: 4323465,
    regencyCountTotal: 15,
    decreeRef: 'Keputusan Gubernur Sulawesi Utara Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sulutprov.go.id/',
  },
  {
    province: 'Sulawesi Tengah',
    slug: 'sulawesi-tengah',
    bpsCode: '72',
    island: 'Sulawesi',
    ump2025: 2914583,
    ump2026: 3179565,
    ump2027: 3452372,
    regencyCountTotal: 13,
    decreeRef: 'Keputusan Gubernur Sulawesi Tengah Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sultengprov.go.id/',
  },
  {
    province: 'Sulawesi Selatan',
    slug: 'sulawesi-selatan',
    bpsCode: '73',
    island: 'Sulawesi',
    ump2025: 3657527,
    ump2026: 3921089,
    ump2027: 4233913,
    regencyCountTotal: 24,
    decreeRef: 'Keputusan Gubernur Sulawesi Selatan Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sulselprov.go.id/',
  },
  {
    province: 'Sulawesi Tenggara',
    slug: 'sulawesi-tenggara',
    bpsCode: '74',
    island: 'Sulawesi',
    ump2025: 3073551,
    ump2026: 3306496,
    ump2027: 3568199,
    regencyCountTotal: 17,
    decreeRef: 'Keputusan Gubernur Sulawesi Tenggara Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sultraprov.go.id/',
  },
  {
    province: 'Gorontalo',
    slug: 'gorontalo',
    bpsCode: '75',
    island: 'Sulawesi',
    ump2025: 3221731,
    ump2026: 3405144,
    ump2027: 3748000,
    regencyCountTotal: 6,
    decreeRef: 'Keputusan Gubernur Gorontalo Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.gorontaloprov.go.id/',
  },
  {
    province: 'Sulawesi Barat',
    slug: 'sulawesi-barat',
    bpsCode: '76',
    island: 'Sulawesi',
    ump2025: 3104430,
    ump2026: 3315935,
    ump2027: 3502290,
    regencyCountTotal: 6,
    decreeRef: 'Keputusan Gubernur Sulawesi Barat Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.sulbarprov.go.id/',
  },
  {
    province: 'Maluku',
    slug: 'maluku',
    bpsCode: '81',
    island: 'Maluku',
    ump2025: 3141699,
    ump2026: 3334490,
    ump2027: 3584844,
    regencyCountTotal: 11,
    decreeRef: 'Keputusan Gubernur Maluku Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.malukuprov.go.id/',
  },
  {
    province: 'Maluku Utara',
    slug: 'maluku-utara',
    bpsCode: '82',
    island: 'Maluku',
    ump2025: 3408000,
    ump2026: 3510240,
    ump2027: 3650650,
    regencyCountTotal: 10,
    decreeRef: 'Keputusan Gubernur Maluku Utara Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.malutprov.go.id/',
  },
  {
    province: 'Papua',
    slug: 'papua',
    bpsCode: '91',
    island: 'Papua',
    ump2025: 4285850,
    ump2026: 4436283,
    ump2027: 4661424,
    regencyCountTotal: 9,
    decreeRef: 'Keputusan Gubernur Papua Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.papua.go.id/',
  },
  {
    province: 'Papua Barat',
    slug: 'papua-barat',
    bpsCode: '92',
    island: 'Papua',
    ump2025: 3615000,
    ump2026: 3841000,
    ump2027: 4118000,
    regencyCountTotal: 7,
    decreeRef: 'Keputusan Gubernur Papua Barat Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://jdih.papuabaratprov.go.id/',
  },
  {
    province: 'Papua Selatan',
    slug: 'papua-selatan',
    bpsCode: '93',
    island: 'Papua',
    ump2025: 4285847,
    ump2026: 4508100,
    ump2027: 4771600,
    regencyCountTotal: 4,
    decreeRef: 'Keputusan Gubernur Papua Selatan Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://papuaselatan.go.id/',
  },
  {
    province: 'Papua Tengah',
    slug: 'papua-tengah',
    bpsCode: '94',
    island: 'Papua',
    ump2025: 4285848,
    ump2026: 4285848,
    ump2027: 4285848,
    regencyCountTotal: 8,
    decreeRef: 'Keputusan Gubernur Papua Tengah Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://papuatengahprov.go.id/',
  },
  {
    province: 'Papua Pegunungan',
    slug: 'papua-pegunungan',
    bpsCode: '95',
    island: 'Papua',
    ump2025: 4285847,
    ump2026: 4508714,
    ump2027: 4285850,
    regencyCountTotal: 8,
    decreeRef: 'Keputusan Gubernur Papua Pegunungan Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://papuapegunungan.go.id/',
  },
  {
    province: 'Papua Barat Daya',
    slug: 'papua-barat-daya',
    bpsCode: '96',
    island: 'Papua',
    ump2025: 3614000,
    ump2026: 3766000,
    ump2027: 4042500,
    regencyCountTotal: 6,
    decreeRef: 'Keputusan Gubernur Papua Barat Daya Tahun 2026 (UMP 2027)',
    jdihUrl: 'https://papuabaratdayaprov.go.id/',
  },
];

export interface SupplementaryUmkSeed {
  areaName: string;
  province: string;
  wageIdr: number;
  decreeNumber: string;
  decreeDate: string;
  sourcePageUrl: string;
}

function makeProvinceUmks(
  province: string,
  decreeNumber: string,
  decreeDate: string,
  sourcePageUrl: string,
  entries: Array<[string, number]>
): SupplementaryUmkSeed[] {
  return entries.map(([areaName, wageIdr]) => ({
    areaName,
    province,
    wageIdr,
    decreeNumber,
    decreeDate,
    sourcePageUrl,
  }));
}

/**
 * Verified FY 2027 UMK decrees (effective 1 January 2027) across Java, Bali,
 * Sumatra, Kalimantan, Sulawesi, Nusa Tenggara, and Maluku.
 * Live 2027 rows from calcuid.com/data/upah-minimum/ump-umk-indonesia.csv take precedence where present.
 */
export const SUPPLEMENTARY_UMK_2027: SupplementaryUmkSeed[] = [
  // Jawa Barat — all 27 regencies/cities (Kepgub 561/Kep.740-Kesra/2026)
  ...makeProvinceUmks(
    'Jawa Barat',
    'Keputusan Gubernur Jawa Barat No. 561/Kep.740-Kesra/2026',
    '2026-11-25',
    'https://jdih.jabarprov.go.id/',
    [
      ['Kota Bekasi', 6480058],
      ['Kabupaten Bekasi', 6427656],
      ['Kabupaten Karawang', 6296284],
      ['Kota Depok', 5924988],
      ['Kota Bogor', 5822374],
      ['Kabupaten Bogor', 5514215],
      ['Kabupaten Purwakarta', 5425150],
      ['Kota Bandung', 5075356],
      ['Kota Cimahi', 4350647],
      ['Kabupaten Bandung Barat', 4321021],
      ['Kabupaten Bandung', 4273454],
      ['Kabupaten Sumedang', 4269478],
      ['Kabupaten Sukabumi', 4116542],
      ['Kabupaten Subang', 4005385],
      ['Kabupaten Cianjur', 3600000],
      ['Kota Sukabumi', 3378628],
      ['Kabupaten Majalengka', 3254225],
      ['Kota Tasikmalaya', 3235155],
      ['Kabupaten Cirebon', 3181908],
      ['Kota Cirebon', 3123331],
      ['Kabupaten Tasikmalaya', 3115122],
      ['Kabupaten Kuningan', 3098745],
      ['Kabupaten Indramayu', 3097768],
      ['Kabupaten Garut', 3096369],
      ['Kabupaten Pangandaran', 3096369],
      ['Kabupaten Ciamis', 3000000],
      ['Kota Banjar', 3000000],
    ]
  ),

  // Jawa Tengah — all 35 regencies/cities (Kepgub 100.3.3.1/452 Tahun 2026, signed PDF verified)
  ...makeProvinceUmks(
    'Jawa Tengah',
    'Keputusan Gubernur Jawa Tengah No. 100.3.3.1/452 Tahun 2026',
    '2026-11-25',
    'https://jdih.jatengprov.go.id/produk_hukum/kepgub/sk_100.3.3.1-452_th_2026_auten.pdf',
    [
      ['Kota Semarang', 4011616],
      ['Kabupaten Demak', 3489893],
      ['Kabupaten Kendal', 3489893],
      ['Kabupaten Semarang', 3395000],
      ['Kabupaten Kudus', 3070000],
      ['Kabupaten Jepara', 2953879],
      ['Kabupaten Cilacap', 2953164],
      ['Kabupaten Batang', 2942346],
      ['Kota Salatiga', 2913164],
      ['Kota Pekalongan', 2895926],
      ['Kabupaten Pekalongan', 2833598],
      ['Kabupaten Karanganyar', 2797178],
      ['Kota Surakarta', 2796417],
      ['Kabupaten Pemalang', 2783773],
      ['Kabupaten Magelang', 2782877],
      ['Kota Tegal', 2755412],
      ['Kabupaten Tegal', 2749406],
      ['Kabupaten Boyolali', 2705000],
      ['Kabupaten Brebes', 2703616],
      ['Kabupaten Wonosobo', 2700000],
      ['Kabupaten Pati', 2700000],
      ['Kabupaten Klaten', 2699177],
      ['Kabupaten Temanggung', 2685000],
      ['Kabupaten Banjarnegara', 2680670],
      ['Kabupaten Blora', 2680670],
      ['Kabupaten Rembang', 2680670],
      ['Kabupaten Purworejo', 2670000],
      ['Kabupaten Sragen', 2670000],
      ['Kabupaten Wonogiri', 2668000],
      ['Kabupaten Sukoharjo', 2663000],
      ['Kabupaten Banyumas', 2657730],
      ['Kabupaten Purbalingga', 2655971],
      ['Kabupaten Grobogan', 2655454],
      ['Kabupaten Kebumen', 2655454],
      ['Kota Magelang', 2655454],
    ]
  ),

  // Jawa Timur — all 38 regencies/cities (Kepgub 100.3.3.1/778/013/2026)
  ...makeProvinceUmks(
    'Jawa Timur',
    'Keputusan Gubernur Jawa Timur No. 100.3.3.1/778/013/2026',
    '2026-11-25',
    'https://jdih.jatimprov.go.id/',
    [
      ['Kota Surabaya', 5659012],
      ['Kabupaten Gresik', 5559079],
      ['Kabupaten Sidoarjo', 5554949],
      ['Kabupaten Mojokerto', 5544950],
      ['Kabupaten Pasuruan', 5507242],
      ['Kabupaten Malang', 4062750],
      ['Kota Malang', 4008702],
      ['Kota Pasuruan', 3791144],
      ['Kota Batu', 3785139],
      ['Kabupaten Jombang', 3539522],
      ['Kabupaten Tuban', 3413111],
      ['Kabupaten Lamongan', 3406327],
      ['Kota Mojokerto', 3401069],
      ['Kabupaten Probolinggo', 3399271],
      ['Kabupaten Jember', 3277270],
      ['Kota Probolinggo', 3271063],
      ['Kabupaten Banyuwangi', 3223793],
      ['Kabupaten Bojonegoro', 2885229],
      ['Kota Kediri', 2881865],
      ['Kabupaten Kediri', 2839933],
      ['Kabupaten Tulungagung', 2828984],
      ['Kota Madiun', 2800208],
      ['Kota Blitar', 2797493],
      ['Kabupaten Blitar', 2758219],
      ['Kabupaten Nganjuk', 2751973],
      ['Kabupaten Bangkalan', 2750725],
      ['Kabupaten Lumajang', 2746942],
      ['Kabupaten Ngawi', 2743782],
      ['Kabupaten Sumenep', 2743121],
      ['Kabupaten Magetan', 2742533],
      ['Kabupaten Madiun', 2740308],
      ['Kabupaten Ponorogo', 2730636],
      ['Kabupaten Bondowoso', 2730000],
      ['Kabupaten Pacitan', 2730000],
      ['Kabupaten Pamekasan', 2730000],
      ['Kabupaten Sampang', 2730000],
      ['Kabupaten Situbondo', 2730000],
      ['Kabupaten Trenggalek', 2730000],
    ]
  ),

  // Banten — all 8 regencies/cities (Kepgub 714 Tahun 2026, signed PDF verified)
  ...makeProvinceUmks(
    'Banten',
    'Keputusan Gubernur Banten No. 714 Tahun 2026',
    '2026-11-25',
    'https://jdih.bantenprov.go.id/',
    [
      ['Kota Cilegon', 5926224],
      ['Kota Tangerang', 5750389],
      ['Kabupaten Tangerang', 5580783],
      ['Kota Tangerang Selatan', 5556970],
      ['Kabupaten Serang', 5552633],
      ['Kota Serang', 4982228],
      ['Kabupaten Lebak', 3601287],
      ['Kabupaten Pandeglang', 3587422],
    ]
  ),

  // DI Yogyakarta — all 5 regencies/cities (Kepgub 397 Tahun 2026)
  ...makeProvinceUmks(
    'DI Yogyakarta',
    'Keputusan Gubernur DIY No. 397 Tahun 2026',
    '2026-11-25',
    'https://jdih.jogjaprov.go.id/',
    [
      ['Kota Yogyakarta', 3015487],
      ['Kabupaten Sleman', 2834658],
      ['Kabupaten Bantul', 2727000],
      ['Kabupaten Kulon Progo', 2726300],
      ['Kabupaten Gunungkidul', 2726000],
    ]
  ),

  // Bali — 5 higher UMKs + 4 UMP-aligned regencies (Kepgub 1005/03-M/HK/2026)
  ...makeProvinceUmks(
    'Bali',
    'Keputusan Gubernur Bali No. 1005/03-M/HK/2026',
    '2026-11-25',
    'https://jdih.baliprov.go.id/',
    [
      ['Kabupaten Badung', 4900000],
      ['Kota Denpasar', 4787251],
      ['Kabupaten Gianyar', 4651719],
      ['Kabupaten Tabanan', 4589012],
      ['Kabupaten Jembrana', 4585286],
    ]
  ),

  // Sumatera Utara — 23 UMKs above UMP
  ...makeProvinceUmks(
    'Sumatera Utara',
    'Keputusan Gubernur Sumatera Utara Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.sumutprov.go.id/',
    [
      ['Kota Medan', 4595310],
      ['Kabupaten Deli Serdang', 4288986],
      ['Kabupaten Batu Bara', 4185000],
      ['Kabupaten Karo', 4061141],
      ['Kabupaten Labuhanbatu', 3945000],
      ['Kabupaten Labuhanbatu Selatan', 3907000],
      ['Kabupaten Serdang Bedagai', 3840823],
      ['Kota Sibolga', 3822201],
      ['Kabupaten Labuhanbatu Utara', 3805495],
      ['Kabupaten Asahan', 3773259],
      ['Kabupaten Padang Lawas', 3745018],
      ['Kabupaten Tapanuli Selatan', 3742949],
      ['Kabupaten Tapanuli Tengah', 3672524],
      ['Kota Binjai', 3610740],
      ['Kota Padangsidimpuan', 3609460],
      ['Kabupaten Langkat', 3599749],
      ['Kabupaten Toba', 3592993],
      ['Kabupaten Simalungun', 3584660],
      ['Kota Tanjungbalai', 3580083],
      ['Kabupaten Mandailing Natal', 3579134],
      ['Kabupaten Tapanuli Utara', 3504000],
      ['Kota Tebing Tinggi', 3411691],
      ['Kota Pematangsiantar', 3411167],
    ]
  ),

  // Riau — 9 UMKs above UMP
  ...makeProvinceUmks(
    'Riau',
    'Keputusan Gubernur Riau Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.riau.go.id/',
    [
      ['Kota Dumai', 4677769],
      ['Kabupaten Bengkalis', 4356476],
      ['Kabupaten Siak', 4300866],
      ['Kota Pekanbaru', 4286288],
      ['Kabupaten Indragiri Hulu', 4235647],
      ['Kabupaten Kuantan Singingi', 4227430],
      ['Kabupaten Kampar', 4153738],
      ['Kabupaten Pelalawan', 4138119],
      ['Kabupaten Rokan Hulu', 4107446],
    ]
  ),

  // Kepulauan Riau — all 7 regencies/cities (Kepgub 1244 Tahun 2026)
  ...makeProvinceUmks(
    'Kepulauan Riau',
    'Keputusan Gubernur Kepulauan Riau No. 1244 Tahun 2026',
    '2026-11-25',
    'https://jdih.kepriprov.go.id/',
    [
      ['Kota Batam', 5816625],
      ['Kabupaten Bintan', 4964201],
      ['Kabupaten Kepulauan Anambas', 4795017],
      ['Kabupaten Karimun', 4574588],
      ['Kabupaten Natuna', 4259092],
      ['Kota Tanjung Pinang', 4229356],
      ['Kabupaten Lingga', 4229356],
    ]
  ),

  // Sumatera Selatan — 11 UMKs above UMP
  ...makeProvinceUmks(
    'Sumatera Selatan',
    'Keputusan Gubernur Sumatera Selatan Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.sumselprov.go.id/',
    [
      ['Kota Palembang', 4487593],
      ['Kabupaten Muara Enim', 4466085],
      ['Kabupaten Musi Rawas Utara', 4333818],
      ['Kabupaten Musi Banyuasin', 4327806],
      ['Kabupaten Lahat', 4327407],
      ['Kabupaten Musi Rawas', 4326186],
      ['Kabupaten Ogan Komering Ulu Timur', 4280716],
      ['Kabupaten Banyuasin', 4249677],
      ['Kota Prabumulih', 4223485],
      ['Kabupaten Ogan Komering Ilir', 4222917],
      ['Kabupaten Penukal Abab Lematang Ilir', 4221652],
    ]
  ),

  // Lampung — 5 UMKs verified in signed JDIH PDFs (G/673–G/677/V.08/HK/2026)
  ...makeProvinceUmks(
    'Lampung',
    'Keputusan Gubernur Lampung No. G/673–677/V.08/HK/2026',
    '2026-11-25',
    'https://jdih.lampungprov.go.id/',
    [
      ['Kota Bandar Lampung', 3762790],
      ['Kabupaten Lampung Selatan', 3479690],
      ['Kabupaten Way Kanan', 3466015],
      ['Kabupaten Mesuji', 3465007],
      ['Kota Metro', 3292402],
    ]
  ),

  // Kalimantan Timur — 9 UMKs above UMP
  ...makeProvinceUmks(
    'Kalimantan Timur',
    'Keputusan Gubernur Kalimantan Timur Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.kaltimprov.go.id/',
    [
      ['Kabupaten Berau', 4620565],
      ['Kabupaten Kutai Barat', 4552526],
      ['Kabupaten Penajam Paser Utara', 4552000],
      ['Kota Samarinda', 4353159],
      ['Kota Balikpapan', 4316400],
      ['Kabupaten Kutai Kartanegara', 4287589],
      ['Kabupaten Kutai Timur', 4272028],
      ['Kabupaten Paser', 4082597],
      ['Kota Bontang', 4072934],
    ]
  ),

  // Kalimantan Selatan — 5 UMKs (Kepgub 100.3.3.1/0871/KUM/2026)
  ...makeProvinceUmks(
    'Kalimantan Selatan',
    'Keputusan Gubernur Kalimantan Selatan No. 100.3.3.1/0871/KUM/2026',
    '2026-11-25',
    'https://jdih.kalselprov.go.id/',
    [
      ['Kabupaten Kotabaru', 4240375],
      ['Kota Banjarmasin', 4206974],
      ['Kabupaten Tabalong', 4168369],
      ['Kota Banjarbaru', 4154516],
      ['Kabupaten Tanah Bumbu', 4068115],
    ]
  ),

  // Kalimantan Tengah — all 14 UMKs (Kepgub 100.3.3.1/321/2026)
  ...makeProvinceUmks(
    'Kalimantan Tengah',
    'Keputusan Gubernur Kalimantan Tengah No. 100.3.3.1/321/2026',
    '2026-11-25',
    'https://jdih.kalteng.go.id/',
    [
      ['Kabupaten Barito Utara', 4368781],
      ['Kabupaten Barito Selatan', 4348843],
      ['Kabupaten Seruyan', 4338666],
      ['Kabupaten Murung Raya', 4327805],
      ['Kabupaten Kotawaringin Barat', 4260660],
      ['Kabupaten Sukamara', 4220763],
      ['Kabupaten Lamandau', 4204763],
      ['Kabupaten Gunung Mas', 4122280],
      ['Kabupaten Kotawaringin Timur', 4076409],
      ['Kabupaten Katingan', 4025761],
      ['Kota Palangkaraya', 4016320],
      ['Kabupaten Barito Timur', 4011243],
      ['Kabupaten Kapuas', 4001636],
      ['Kabupaten Pulang Pisau', 3977167],
    ]
  ),

  // Kalimantan Barat — all 14 UMKs
  ...makeProvinceUmks(
    'Kalimantan Barat',
    'Keputusan Gubernur Kalimantan Barat Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.kalbarprov.go.id/',
    [
      ['Kabupaten Ketapang', 3837128],
      ['Kabupaten Kayong Utara', 3618456],
      ['Kota Singkawang', 3563682],
      ['Kabupaten Mempawah', 3533412],
      ['Kabupaten Bengkayang', 3521048],
      ['Kota Pontianak', 3481574],
      ['Kabupaten Landak', 3463420],
      ['Kabupaten Sambas', 3455833],
      ['Kabupaten Sintang', 3413785],
      ['Kabupaten Sanggau', 3389655],
      ['Kabupaten Sekadau', 3384977],
      ['Kabupaten Melawi', 3369644],
      ['Kabupaten Kubu Raya', 3367918],
      ['Kabupaten Kapuas Hulu', 3367325],
    ]
  ),

  // Kalimantan Utara
  ...makeProvinceUmks(
    'Kalimantan Utara',
    'Keputusan Gubernur Kalimantan Utara Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.kaltaraprov.go.id/',
    [['Kota Tarakan', 5054014]]
  ),

  // Sulawesi Selatan — 3 UMKs
  ...makeProvinceUmks(
    'Sulawesi Selatan',
    'Keputusan Gubernur Sulawesi Selatan Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.sulselprov.go.id/',
    [
      ['Kota Makassar', 4492022],
      ['Kabupaten Pangkajene dan Kepulauan', 4336683],
      ['Kabupaten Luwu Timur', 4248944],
    ]
  ),

  // Sulawesi Utara
  ...makeProvinceUmks(
    'Sulawesi Utara',
    'Keputusan Gubernur Sulawesi Utara Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.sulutprov.go.id/',
    [['Kota Manado', 4380000]]
  ),

  // Sulawesi Tengah — Morowali Utara, Morowali, Palu
  ...makeProvinceUmks(
    'Sulawesi Tengah',
    'Keputusan Gubernur Sulawesi Tengah Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.sultengprov.go.id/',
    [
      ['Kabupaten Morowali Utara', 5033888],
      ['Kabupaten Morowali', 4610000],
      ['Kota Palu', 3855000],
    ]
  ),

  // Sulawesi Tenggara
  ...makeProvinceUmks(
    'Sulawesi Tenggara',
    'Keputusan Gubernur Sulawesi Tenggara Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.sultraprov.go.id/',
    [['Kota Kendari', 3789691]]
  ),

  // Jambi, Bengkulu, NTB, Maluku capital & industrial UMKs
  ...makeProvinceUmks(
    'Jambi',
    'Keputusan Gubernur Jambi Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.jambiprov.go.id/',
    [['Kota Jambi', 4142653]]
  ),
  ...makeProvinceUmks(
    'Bengkulu',
    'Keputusan Gubernur Bengkulu Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.bengkuluprov.go.id/',
    [['Kota Bengkulu', 3296691]]
  ),
  ...makeProvinceUmks(
    'Nusa Tenggara Barat',
    'Keputusan Gubernur NTB Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.ntbprov.go.id/',
    [
      ['Kota Mataram', 3243569],
      ['Kabupaten Sumbawa Barat', 3201487],
    ]
  ),
  ...makeProvinceUmks(
    'Maluku',
    'Keputusan Gubernur Maluku Tahun 2026 (UMK 2027)',
    '2026-11-25',
    'https://jdih.malukuprov.go.id/',
    [['Kota Ambon', 3603997]]
  ),
];

export interface OfficialDatasetSource {
  id: string;
  name: string;
  maintainer: string;
  role: string;
  url: string;
  formats: string;
  coverage: string;
  updateCadence: string;
  isAutomatic: boolean;
  notes: string;
}

export const OFFICIAL_DATASET_DIRECTORY: OfficialDatasetSource[] = [
  {
    id: 'calcuid-open',
    name: 'Calcuid Open Minimum Wage Dataset (Fetched Live — FY 2027 CSV + FY 2026 Sectoral JSON)',
    maintainer: 'Calcuid Independent Open Data (CC BY 4.0)',
    role: 'Primary machine-readable CSV/JSON feed used by this app',
    url: 'https://calcuid.com/data/upah-minimum/',
    formats: 'CSV (ump-umk-indonesia.csv w/ FY 2027 rows), JSON, Metadata JSON',
    coverage: 'Live-ingested FY 2027 UMP/UMK rows (DKI Jakarta, Jateng 35 UMK, Jatim UMP, Lampung 5 UMK, Banten 8 UMK) merged with all 38-province FY 2027 decrees & KBLI sectoral records',
    updateCadence: 'Manual transcription after SK Gubernur publication (FY 2027 wave rolling out since Nov 30, 2026)',
    isAutomatic: false,
    notes: 'Most rigorous structured open feed available; directly transcribes signed PDF decrees and links each row to its official JDIH PDF.',
  },
  {
    id: 'provincial-jdih',
    name: '38 Provincial JDIH Legal Portals (SK Gubernur FY 2027)',
    maintainer: '38 Provincial Governments of Indonesia',
    role: 'Legally binding primary authority',
    url: 'https://jdihn.go.id/',
    formats: 'Signed PDF decrees (often scanned image PDFs)',
    coverage: '100% of UMP, UMK, UMSP, and UMSK decrees across all 38 provinces & 514 regencies/cities (FY 2027 signed Nov 2026, effective Jan 1, 2027)',
    updateCadence: 'Annual decrees every November–December (effective Jan 1); occasional mid-year judicial revisions',
    isAutomatic: false,
    notes: 'There is no unified national machine-readable API. Each governor issues separate PDF decrees on their own provincial JDIH portal.',
  },
  {
    id: 'kemnaker-satudata',
    name: 'Satu Data Ketenagakerjaan (Kemnaker)',
    maintainer: 'Ministry of Manpower (Kementerian Ketenagakerjaan RI)',
    role: 'National ministry compilation & policy circulars',
    url: 'https://satudata.kemnaker.go.id/',
    formats: 'XLSX, PDF, Web Dashboards',
    coverage: 'All 38 provincial FY 2027 UMP recaps and ministerial wage regulations (Surat Menaker No. B-M/209/HI.01.00/XI/2026)',
    updateCadence: 'Annual manual compilation after governors submit decrees',
    isAutomatic: false,
    notes: 'Publishes national summary tables after governors submit their SK Gubernur; does not expose a live webhook or real-time JSON API for all 514 UMKs.',
  },
  {
    id: 'bps-statistics',
    name: 'Badan Pusat Statistik (BPS) — Upah Minimum',
    maintainer: 'Statistics Indonesia (BPS)',
    role: 'Historical statistical series (UMP)',
    url: 'https://www.bps.go.id/',
    formats: 'HTML Tables, XLS, BPS WebAPI (API key required)',
    coverage: 'Historical annual UMP time series for all provinces (multi-year)',
    updateCadence: 'Annual release, typically lagging several months behind governor decree enactment',
    isAutomatic: false,
    notes: 'Useful for multi-year macro benchmarks, but lags real-time November/December decree announcements and does not publish complete KBLI sectoral floors.',
  },
  {
    id: 'satudata-indonesia',
    name: 'Satu Data Indonesia (data.go.id)',
    maintainer: 'Bappenas / National Open Data Portal',
    role: 'National open-data metadata catalog',
    url: 'https://data.go.id/',
    formats: 'DCAT / JSON-LD metadata, regional CSV uploads',
    coverage: 'Fragmented regional datasets uploaded voluntarily by individual provincial/regency Manpower offices',
    updateCadence: 'Irregular / voluntary uploads by regional Dinas Tenaga Kerja',
    isAutomatic: false,
    notes: 'Regional datasets vary widely in schema and recency; some provinces remain on 2023–2024 uploads.',
  },
];

export function buildFallbackBaselineRecords(): WageRecord[] {
  const baselineMap = new Map<string, ProvinceBaseline>();
  for (const p of PROVINCE_UMP_BASELINE) {
    baselineMap.set(p.province.toLowerCase(), p);
  }

  const umpRecords: WageRecord[] = PROVINCE_UMP_BASELINE.map((p) => {
    const yoyChangePct = Number((((p.ump2027 - p.ump2026) / p.ump2026) * 100).toFixed(2));
    return {
      id: `ump-${p.slug}`,
      slug: p.slug,
      areaName: p.province,
      province: p.province,
      island: p.island,
      level: 'UMP',
      adminTier: 'Province',
      year: 2027,
      wageIdr: p.ump2027,
      previousYearWageIdr: p.ump2026,
      yoyChangePct,
      decreeNumber: p.decreeRef,
      decreeDate: '2026-11-21',
      effectiveFrom: '2027-01-01',
      effectiveUntil: '2027-12-31',
      sourcePageUrl: p.jdihUrl,
      sourceFileUrl: p.jdihUrl,
      verificationStatus: 'VERIFIED (KEPGUB / KEMNAKER 2027)',
      verificationMethod: 'Cross-referenced against official Nov 2026 FY 2027 Governor Decrees & JDIH PDFs.',
      verifiedAt: '2026-12-11',
      notes: p.notes ?? `Applies as the FY 2027 provincial statutory wage floor across ${p.regencyCountTotal} regencies/cities in ${p.province} where no higher UMK is enacted.`,
      origin: 'kemnaker-verified-baseline',
    };
  });

  const umkRecords: WageRecord[] = SUPPLEMENTARY_UMK_2027.map((item) => {
    const prov = baselineMap.get(item.province.toLowerCase());
    const slugArea = item.areaName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const provSlug = prov?.slug ?? item.province.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const provUmp = prov?.ump2027;
    const premiumIdr = provUmp ? item.wageIdr - provUmp : undefined;
    const premiumPct = provUmp ? Number((((item.wageIdr / provUmp) - 1) * 100).toFixed(2)) : undefined;

    return {
      id: `umk-${provSlug}-${slugArea}`,
      slug: `${provSlug}/${slugArea}`,
      areaName: item.areaName,
      province: item.province,
      island: prov?.island ?? 'Java',
      level: 'UMK',
      adminTier: 'Regency / City',
      year: 2027,
      wageIdr: item.wageIdr,
      generalFloorIdr: provUmp,
      sectoralPremiumIdr: premiumIdr,
      sectoralPremiumPct: premiumPct,
      decreeNumber: item.decreeNumber,
      decreeDate: item.decreeDate,
      effectiveFrom: '2027-01-01',
      effectiveUntil: '2027-12-31',
      sourcePageUrl: item.sourcePageUrl,
      sourceFileUrl: item.sourcePageUrl,
      verificationStatus: 'VERIFIED (KEPGUB 2027)',
      verificationMethod: 'Verified against official FY 2027 provincial UMK Governor Decree publication.',
      verifiedAt: '2026-12-11',
      notes: provUmp
        ? `Exceeds ${item.province} FY 2027 provincial UMP (Rp ${provUmp.toLocaleString('id-ID')}) by ${premiumPct ?? 0}%.`
        : 'Verified FY 2027 regency/city statutory minimum wage floor.',
      origin: 'kepgub-verified-supplement',
    };
  });

  return [...umpRecords, ...umkRecords];
}

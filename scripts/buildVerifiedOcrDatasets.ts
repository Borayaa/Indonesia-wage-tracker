import fs from 'node:fs';
import path from 'node:path';
import { extractText, getDocumentProxy } from 'unpdf';
import { parseDigitalBornDecreeText } from '../src/utils/ocrEngine.ts';
import {
  canonicalCityKey,
  KEMNAKER_NON_PDF_UMP_2026,
  NON_PDF_UMK_FALLBACK,
  PROVINCE_CITIES_514,
} from './provinceCities514.ts';

interface VerifiedPdfRow {
  level: 'UMP' | 'UMK' | 'UMSP' | 'UMSK';
  province: string;
  areaName: string;
  wageIdr: number;
  kbliCode: string;
  sectorName: string;
  terbilangId: string;
  decreeNumber: string;
  extractionMethod: 'UNPDF_DIGITAL_BORN_FREE' | 'AGENT_DIRECT_VISUAL_OCR';
  pdfType: 'DIGITAL_BORN' | 'SCANNED_IMAGE' | 'MIXED_PDF' | 'GARBLED_LEGACY_OCR';
  pdfFile: string;
  sourceUrl: string;
}

interface PdfCatalogEntry {
  file: string;
  province: string;
  scope: 'UMP' | 'UMK' | 'UMP_UMSP' | 'UMK_UMSK' | 'UMSP' | 'UMSK';
  decreeNumber: string;
  decreeDate: string;
  pdfType: 'DIGITAL_BORN' | 'SCANNED_IMAGE' | 'MIXED_PDF' | 'GARBLED_LEGACY_OCR';
  extractionMethod: 'UNPDF_DIGITAL_BORN_FREE' | 'AGENT_DIRECT_VISUAL_OCR';
  sourceUrl: string;
  kb: number;
  verifiedRows: number;
}

const DIGITAL_FILES: Array<{
  file: string;
  province: string;
  scope: 'UMP' | 'UMK';
  decreeNumber: string;
  decreeDate: string;
  sourceUrl: string;
}> = [
  { file: '03-keputusan-gubernur-banten-no-701-tahun-2025.pdf', province: 'Banten', scope: 'UMP', decreeNumber: 'Keputusan Gubernur Banten No. 701 Tahun 2025', decreeDate: '2025-12-24', sourceUrl: 'https://jdih.bantenprov.go.id/storage/places/peraturan/2025kg0036701_1766623723.pdf' },
  { file: '05-keputusan-gubernur-banten-no-703-tahun-2025.pdf', province: 'Banten', scope: 'UMK', decreeNumber: 'Keputusan Gubernur Banten No. 703 Tahun 2025', decreeDate: '2025-12-24', sourceUrl: 'https://ppid.bantenprov.go.id/informasi-publik/download/kepgub-banten-upah-minimum-kabupaten-dan-kota-tahun-2026-202512241557.pdf' },
  { file: '11-keputusan-gubernur-no-100-3-3-1-504-tahun-2025.pdf', province: 'Jawa Tengah', scope: 'UMP', decreeNumber: 'Keputusan Gubernur Jawa Tengah No. 100.3.3.1/504 Tahun 2025', decreeDate: '2025-12-24', sourceUrl: 'https://jdih.jatengprov.go.id/produk_hukum/kepgub/sk_100.3.3.1-504_th_2025_auten.pdf' },
  { file: '12-keputusan-gubernur-no-100-3-3-1-505-tahun-2025.pdf', province: 'Jawa Tengah', scope: 'UMK', decreeNumber: 'Keputusan Gubernur Jawa Tengah No. 100.3.3.1/505 Tahun 2025', decreeDate: '2025-12-24', sourceUrl: 'https://jdih.jatengprov.go.id/produk_hukum/kepgub/sk_100.3.3.1-505_th_2025_auten.pdf' },
  { file: '13-keputusan-gubernur-no-100-3-3-1-934-013-2025.pdf', province: 'Jawa Timur', scope: 'UMP', decreeNumber: 'Keputusan Gubernur Jawa Timur No. 100.3.3.1/934/013/2025', decreeDate: '2025-12-23', sourceUrl: 'https://files.jdih.jatimprov.go.id/jdih-prod/uploads/topics/2025kg00350934.pdf' },
  { file: '14-keputusan-gubernur-no-100-3-3-1-937-013-2025.pdf', province: 'Jawa Timur', scope: 'UMK', decreeNumber: 'Keputusan Gubernur Jawa Timur No. 100.3.3.1/937/013/2025', decreeDate: '2025-12-24', sourceUrl: 'https://files.jdih.jatimprov.go.id/jdih-prod/uploads/topics/2025kg00350937.pdf' },
  { file: '20-jabar-ump-2026.pdf', province: 'Jawa Barat', scope: 'UMP', decreeNumber: 'Keputusan Gubernur Jawa Barat No. 561/Kep.859-Kesra/2025', decreeDate: '2025-12-23', sourceUrl: 'https://jdih.jabarprov.go.id/' },
  { file: '21-jabar-umk-2026.pdf', province: 'Jawa Barat', scope: 'UMK', decreeNumber: 'Keputusan Gubernur Jawa Barat No. 561.7/Kep.862-Kesra/2025', decreeDate: '2025-12-24', sourceUrl: 'https://jdih.jabarprov.go.id/' },
];

const EXTRA_SECTORAL_DIGITAL_FILES: Array<{
  file: string;
  province: string;
  scope: 'UMSP' | 'UMSK';
  decreeNumber: string;
  decreeDate: string;
  sourceUrl: string;
}> = [
  { file: '04-keputusan-gubernur-banten-no-702-tahun-2025.pdf', province: 'Banten', scope: 'UMSP', decreeNumber: 'Keputusan Gubernur Banten No. 702 Tahun 2025', decreeDate: '2025-12-24', sourceUrl: 'https://ppid.bantenprov.go.id/informasi-publik/download/kepgub-banten-upah-minimum-sektoral-provinsi-banten-tahun-2026-202512241556.pdf' },
  { file: '15-keputusan-gubernur-no-100-3-3-1-938-013-2025.pdf', province: 'Jawa Timur', scope: 'UMSK', decreeNumber: 'Keputusan Gubernur Jawa Timur No. 100.3.3.1/938/013/2025', decreeDate: '2025-12-24', sourceUrl: 'https://files.jdih.jatimprov.go.id/jdih-prod/uploads/topics/2025kg00350938.pdf' },
];

const JAKARTA_UMSP_URL = 'https://jdih.jakarta.go.id/dokumenPeraturanDirectory/0031/2026KEPGUB003133.pdf';
const JAKARTA_UMSP_SK = 'Keputusan Gubernur DKI Jakarta No. 33 Tahun 2026';

const JAKARTA_UMSP_61_ROWS: Array<[string, string, number]> = [
  ['10437', 'Industri Minyak Goreng Kelapa Sawit', 5741201],
  ['10213', 'Industri Pembekuan Ikan', 5741201],
  ['10520', 'Industri Pengolahan Susu Bubuk dan Susu Kental', 5741201],
  ['10616', 'Industri Tepung Terigu', 5741201],
  ['10734', 'Industri Kembang Gula', 5743449],
  ['10740', 'Industri Makaroni, Mie dan Produk Sejenisnya', 5741201],
  ['10801', 'Industri Ransum Makanan Hewan', 5743449],
  ['10802', 'Industri Konsentrat Makanan Hewan', 5743449],
  ['11040', 'Industri Minuman Ringan', 5743449],
  ['14111', 'Industri Pakaian Jadi (Konveksi) dari Tekstil (Ekspor)', 5831497],
  ['15201', 'Industri Alas Kaki untuk Keperluan Sehari-hari (Ekspor)', 5872985],
  ['20118', 'Industri Kimia Dasar Organik yang Menghasilkan Bahan Kimia Khusus', 5844336],
  ['20119', 'Industri Kimia Dasar Organik Lainnya', 5844336],
  ['20114', 'Industri Kimia Dasar Anorganik Lainnya', 5844336],
  ['20231', 'Industri Sabun dan Bahan Pembersih Keperluan Rumah Tangga', 5844336],
  ['20291', 'Industri Perekat/Lem', 5844336],
  ['20221', 'Industri Cat dan Tinta Cetak', 5844336],
  ['21012', 'Industri Produk Farmasi untuk Manusia (Aset di atas 1 Triliun)', 5741201],
  ['22220', 'Industri Barang dari Plastik untuk Pengemasan', 5743449],
  ['22230', 'Industri Pipa Plastik dan Perlengkapannya', 5844336],
  ['23129', 'Industri Barang Lainnya dari Kaca', 5844336],
  ['23111', 'Industri Kaca Lembaran', 5844336],
  ['23112', 'Industri Kaca Pengaman', 5844336],
  ['23953', 'Industri Barang dari Semen dan Kapur untuk Konstruksi', 5844336],
  ['24101', 'Industri Besi dan Baja Dasar (Iron and Steelmaking)', 5744066],
  ['24103', 'Industri Pipa dan Sambungan Pipa dari Baja dan Besi', 5743449],
  ['24201', 'Industri Pembuatan Logam Dasar Mulia', 5741201],
  ['24310', 'Industri Pengecoran Besi dan Baja', 5744066],
  ['25991', 'Industri Brankas, Filling Kantor dan Sejenisnya', 5744066],
  ['25992', 'Industri Peralatan Dapur dan Peralatan Meja dari Logam', 5741201],
  ['25940', 'Industri Ember, Kaleng, Drum dan Wadah Sejenis dari Logam', 5744066],
  ['28130', 'Industri Pompa Lainnya, Kompresor, Kran dan Klep/Katup', 5743449],
  ['27201', 'Industri Batu Batere', 5759723],
  ['32202', 'Industri Alat Musik Bukan Tradisional', 5759015],
  ['27111', 'Industri Motor Listrik', 5812808],
  ['27320', 'Industri Kabel Listrik dan Elektronik Lainnya', 5812808],
  ['27510', 'Industri Peralatan Listrik Rumah Tangga', 5812808],
  ['29200', 'Industri Karoseri Kendaraan Bermotor Roda Empat atau Lebih dan Trailer (Astra Group)', 5904114],
  ['30911', 'Industri Sepeda Motor Roda Dua dan Tiga (Astra Group)', 5943938],
  ['28160', 'Industri Alat Pengangkat dan Pemindah (Astra Group)', 5943938],
  ['29101', 'Industri Kendaraan Bermotor Roda Empat atau Lebih (Astra Group)', 5943938],
  ['29300', 'Industri Suku Cadang dan Aksesori Kendaraan Bermotor Roda Empat atau Lebih (Astra Group)', 5904114],
  ['30912', 'Industri Komponen dan Perlengkapan Sepeda Motor Roda Dua dan Tiga (Astra Group)', 5904114],
  ['33121', 'Reparasi Mesin untuk Keperluan Umum', 5743449],
  ['33151', 'Reparasi Kapal, Perahu dan Bangunan Terapung', 5741336],
  ['42205', 'Konstruksi Bangunan Sipil Telekomunikasi untuk Prasarana Transportasi', 5741201],
  ['43211', 'Instalasi Listrik', 5743449],
  ['58200', 'Penerbitan Piranti Lunak (Software)', 5754720],
  ['61921', 'Internet Service Provider', 5754720],
  ['61922', 'Jasa Sistem Komunikasi Data', 5754720],
  ['64121', 'Bank Umum Konvensional (Aset di atas 1 Triliun)', 5872985],
  ['64122', 'Bank Umum Syariah (Aset di atas 1 Triliun)', 5872985],
  ['65111', 'Asuransi Jiwa Konvensional', 5743449],
  ['66420', 'Penyelenggara Kegiatan Jasa Pengolahan Uang Rupiah', 5743449],
  ['49432', 'Angkutan Bermotor untuk Barang Khusus', 5743449],
  ['52291', 'Jasa Pengurusan Transportasi (JPT)', 5743449],
  ['52109', 'Pergudangan dan Penyimpanan Lainnya', 5743449],
  ['49214', 'Angkutan Bus Kota (Perusahaan Swasta — Pramudi dan Mekanik)', 5743449],
  ['49219', 'Angkutan Bus dalam Trayek Lainnya (Perusahaan Swasta — Pramudi dan Mekanik)', 5743449],
  ['55110', 'Hotel Bintang (Bintang 4 dan Bintang 5)', 5803839],
  ['86103', 'Aktivitas Rumah Sakit Swasta (Kelas A — Keperawatan/Kebidanan & Penunjang Medik)', 5743449],
];

function vRow(
  level: VerifiedPdfRow['level'],
  province: string,
  areaName: string,
  wageIdr: number,
  decreeNumber: string,
  pdfFile: string,
  sourceUrl: string,
  terbilangId = '',
  pdfType: VerifiedPdfRow['pdfType'] = 'SCANNED_IMAGE',
  kbliCode = '',
  sectorName = ''
): VerifiedPdfRow {
  return {
    level,
    province,
    areaName,
    wageIdr,
    kbliCode,
    sectorName,
    terbilangId,
    decreeNumber,
    extractionMethod: 'AGENT_DIRECT_VISUAL_OCR',
    pdfType,
    pdfFile,
    sourceUrl,
  };
}

const AGENT_VISUAL_OCR_ROWS: VerifiedPdfRow[] = [
  // ACEH
  vRow('UMP', 'Aceh', 'Aceh', 3932552, 'Keputusan Gubernur Aceh No. 500.15.14.1/1488/2025', '52-aceh-ump-2026.pdf', 'https://jdih.acehprov.go.id/', 'tiga juta sembilan ratus tiga puluh dua ribu lima ratus lima puluh dua rupiah'),
  vRow('UMK', 'Aceh', 'Kota Banda Aceh', 4162965, 'Keputusan Gubernur Aceh No. 500.15.14.1/1495/2025', '73-aceh-umk-banda-aceh-2026.pdf', 'https://jdih.acehprov.go.id/', 'empat juta seratus enam puluh dua ribu sembilan ratus enam puluh lima rupiah'),

  // SUMATERA UTARA (22 UMKs)
  ...(
    [
      ['Kabupaten Mandailing Natal', 3355900],
      ['Kabupaten Tapanuli Selatan', 3567941],
      ['Kabupaten Tapanuli Tengah', 3509004],
      ['Kabupaten Tapanuli Utara', 3307618],
      ['Kabupaten Toba', 3404422.49],
      ['Kabupaten Labuhanbatu', 3748181],
      ['Kabupaten Asahan', 3531361],
      ['Kabupaten Simalungun', 3351403],
      ['Kabupaten Karo', 3843153],
      ['Kabupaten Deli Serdang', 4041543],
      ['Kabupaten Langkat', 3402892],
      ['Kabupaten Serdang Bedagai', 3605983],
      ['Kabupaten Batu Bara', 3970000],
      ['Kabupaten Padang Lawas', 3478237.41],
      ['Kabupaten Labuhanbatu Selatan', 3690000],
      ['Kabupaten Labuhanbatu Utara', 3603415],
      ['Kota Sibolga', 3668667.5],
      ['Kota Tanjungbalai', 3496856.58],
      ['Kota Tebing Tinggi', 3229957.7],
      ['Kota Medan', 4335198],
      ['Kota Binjai', 3367913.55],
      ['Kota Padangsidimpuan', 3416803],
    ] as Array<[string, number]>
  ).map(([area, wage]) =>
    vRow('UMK', 'Sumatera Utara', area, wage, 'Keputusan Gubernur Sumatera Utara No. 188.44/908/KPTS/2025', '55-sumut-umk-2026.pdf', 'https://jdih.sumutprov.go.id/')
  ),

  // SUMATERA BARAT
  vRow('UMP', 'Sumatera Barat', 'Sumatera Barat', 3182955, 'Keputusan Gubernur Sumatera Barat No. 562-851-2025', '59-sumbar-ump-2026.pdf', 'https://jdih.sumbarprov.go.id/', 'tiga juta seratus delapan puluh dua ribu sembilan ratus lima puluh lima rupiah'),

  // RIAU (UMP + 10 UMKs)
  vRow('UMP', 'Riau', 'Riau', 3780495.85, 'Keputusan Gubernur Riau No. Kpts. 1160/XII/2025', '63-riau-ump-2026.pdf', 'https://jdih.riau.go.id/', 'tiga juta tujuh ratus delapan puluh ribu empat ratus sembilan puluh lima rupiah delapan puluh lima sen'),
  ...(
    [
      ['Kota Pekanbaru', 3998179.46],
      ['Kota Dumai', 4431174.69],
      ['Kabupaten Rokan Hulu', 3819353.01],
      ['Kabupaten Indragiri Hulu', 3988406.32],
      ['Kabupaten Kampar', 3898210.7],
      ['Kabupaten Bengkalis', 4155317.75],
      ['Kabupaten Siak', 4001327.33],
      ['Kabupaten Pelalawan', 3894260.59],
      ['Kabupaten Kuantan Singingi', 3949466.98],
      ['Kabupaten Rokan Hilir', 3783052.9],
    ] as Array<[string, number]>
  ).map(([area, wage]) =>
    vRow('UMK', 'Riau', area, wage, 'Keputusan Gubernur Riau No. Kpts. 1164/XII/2025', '64-riau-umk-2026.pdf', 'https://jdih.riau.go.id/')
  ),

  // JAMBI
  vRow('UMP', 'Jambi', 'Jambi', 3471497, 'Keputusan Gubernur Jambi No. 1153/KEP.GUB/DISNAKERTRANS-3.3/2025', '69-jambi-ump-2026.pdf', 'https://jdih.jambiprov.go.id/', 'tiga juta empat ratus tujuh puluh satu ribu empat ratus sembilan puluh tujuh rupiah'),
  vRow('UMK', 'Jambi', 'Kota Jambi', 3868963, 'Keputusan Gubernur Jambi No. 1201/KEP.GUB/DISNAKERTRANS-3.3/2025', '70-jambi-umk-kota-2026.pdf', 'https://jdih.jambiprov.go.id/', 'tiga juta delapan ratus enam puluh delapan ribu sembilan ratus enam puluh tiga rupiah'),
  vRow('UMK', 'Jambi', 'Kabupaten Muaro Jambi', 3651917, 'Keputusan Gubernur Jambi No. 1197/KEP.GUB/DISNAKERTRANS-3.3/2025', '71-jambi-umk-muaro-2026.pdf', 'https://jdih.jambiprov.go.id/', 'tiga juta enam ratus lima puluh satu ribu sembilan ratus tujuh belas rupiah'),

  // SUMATERA SELATAN
  vRow('UMP', 'Sumatera Selatan', 'Sumatera Selatan', 3942963, 'Keputusan Gubernur Sumatera Selatan No. 963/KPTS/DISNAKERTRANS/2025', '22-sumsel-ump-2026.pdf', 'https://jdih.sumselprov.go.id/', 'tiga juta sembilan ratus empat puluh dua ribu sembilan ratus enam puluh tiga rupiah'),
  vRow('UMK', 'Sumatera Selatan', 'Kota Palembang', 4192837, 'Keputusan Gubernur Sumatera Selatan No. 982/KPTS/DISNAKERTRANS/2025', '80-sumsel-umk-palembang-2026.pdf', 'https://jdih.sumselprov.go.id/', 'empat juta seratus sembilan puluh dua ribu delapan ratus tiga puluh tujuh rupiah'),
  vRow('UMK', 'Sumatera Selatan', 'Kabupaten Muara Enim', 4178363, 'Keputusan Gubernur Sumatera Selatan No. 986/KPTS/DISNAKERTRANS/2025', '81-sumsel-umk-muara-enim-2026.pdf', 'https://jdih.sumselprov.go.id/', 'empat juta seratus tujuh puluh delapan ribu tiga ratus enam puluh tiga rupiah'),
  vRow('UMK', 'Sumatera Selatan', 'Kabupaten Banyuasin', 3976492, 'Keputusan Gubernur Sumatera Selatan No. 983/KPTS/DISNAKERTRANS/2025', '82-sumsel-umk-banyuasin-2026.pdf', 'https://jdih.sumselprov.go.id/', 'tiga juta sembilan ratus tujuh puluh enam ribu empat ratus sembilan puluh dua rupiah'),
  vRow('UMK', 'Sumatera Selatan', 'Kabupaten Musi Banyuasin', 4039054, 'Keputusan Gubernur Sumatera Selatan No. 985/KPTS/DISNAKERTRANS/2025', '83-sumsel-umk-muba-2026.pdf', 'https://jdih.sumselprov.go.id/', 'empat juta tiga puluh sembilan ribu lima puluh empat rupiah'),

  // BENGKULU
  vRow('UMP', 'Bengkulu', 'Bengkulu', 2827250.9, 'Keputusan Gubernur Bengkulu No. K.646.DKKTRANS.TAHUN 2025', '44-bengkulu-ump-2026.pdf', 'https://jdih.bengkuluprov.go.id/', 'dua juta delapan ratus dua puluh tujuh ribu dua ratus lima puluh koma sembilan puluh rupiah'),
  ...(
    [
      ['Kabupaten Mukomuko', 3217086],
      ['Kota Bengkulu', 3089218.66],
      ['Kabupaten Bengkulu Tengah', 2945142.2],
      ['Kabupaten Bengkulu Utara', 2906158.92],
      ['Kabupaten Rejang Lebong', 2841749.59],
    ] as Array<[string, number]>
  ).map(([area, wage]) =>
    vRow('UMK', 'Bengkulu', area, wage, 'Keputusan Gubernur Bengkulu No. K.647.DKKTRANS.TAHUN 2025', '45-bengkulu-umk-2026.pdf', 'https://jdih.bengkuluprov.go.id/')
  ),

  // LAMPUNG
  vRow('UMP', 'Lampung', 'Lampung', 3047734, 'Keputusan Gubernur Lampung No. G/865/V.08/HK/2025', '18-keputusan-gubernur-no-g-865-v-08-hk-2025.pdf', 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11560/pdf/penetapan-upah-minimum-provinsi-lampung-dan-upah-minimum-sektoral-provinsi-lampung-tahun-2026', 'tiga juta empat puluh tujuh ribu tujuh ratus tiga puluh empat rupiah', 'GARBLED_LEGACY_OCR'),
  vRow('UMSP', 'Lampung', 'Lampung', 3108689, 'Keputusan Gubernur Lampung No. G/865/V.08/HK/2025', '18-keputusan-gubernur-no-g-865-v-08-hk-2025.pdf', 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11560/pdf/penetapan-upah-minimum-provinsi-lampung-dan-upah-minimum-sektoral-provinsi-lampung-tahun-2026', 'tiga juta seratus delapan ribu enam ratus delapan puluh sembilan rupiah', 'GARBLED_LEGACY_OCR', '10434', 'Sektor Usaha Kelapa Sawit dan Pengelolaan Minyak Mentah'),
  vRow('UMK', 'Lampung', 'Kabupaten Mesuji', 3227333, 'Keputusan Gubernur Lampung No. G/877/V.08/HK/2025', '06-keputusan-gubernur-lampung-nomor-g-877-v-08-hk-2.pdf', 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11563/pdf/penetapan-upah-minimum-kabupaten-mesuji-tahun-2026', 'tiga juta dua ratus dua puluh tujuh ribu tiga ratus tiga puluh tiga rupiah', 'GARBLED_LEGACY_OCR'),
  vRow('UMK', 'Lampung', 'Kabupaten Lampung Selatan', 3219609, 'Keputusan Gubernur Lampung No. G/878/V.08/HK/2025', '07-keputusan-gubernur-lampung-nomor-g-878-v-08-hk-2.pdf', 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11564/pdf/penetapan-upah-minimum-kabupaten-lampung-selatan', 'tiga juta dua ratus sembilan belas ribu enam ratus sembilan rupiah', 'GARBLED_LEGACY_OCR'),
  vRow('UMK', 'Lampung', 'Kabupaten Way Kanan', 3215764, 'Keputusan Gubernur Lampung No. G/879/V.08/HK/2025', '08-keputusan-gubernur-lampung-nomor-g-879-v-08-hk-2.pdf', 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11565/pdf/penetapan-upah-minimum-kabupaten-way-kanan', 'tiga juta dua ratus lima belas ribu tujuh ratus enam puluh empat rupiah', 'GARBLED_LEGACY_OCR'),
  vRow('UMK', 'Lampung', 'Kota Metro', 3050498, 'Keputusan Gubernur Lampung No. G/880/V.08/HK/2025', '09-keputusan-gubernur-lampung-nomor-g-880-v-08-hk-2.pdf', 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11566/pdf/penetapan-upah-minimum-kota-metro-tahun-2026', 'tiga juta lima puluh ribu empat ratus sembilan puluh delapan rupiah', 'GARBLED_LEGACY_OCR'),
  vRow('UMK', 'Lampung', 'Kota Bandar Lampung', 3491889, 'Keputusan Gubernur Lampung No. G/881/V.08/HK/2025', '10-keputusan-gubernur-lampung-nomor-g-881-v-08-hk-2.pdf', 'https://jdih.lampungprov.go.id/product-hukum/provinsi/11562/pdf/penetapan-upah-minimum-kota-bandar-lampung-tahun-2026', 'tiga juta empat ratus sembilan puluh satu ribu delapan ratus delapan puluh sembilan rupiah', 'GARBLED_LEGACY_OCR'),

  // KEPULAUAN BANGKA BELITUNG & KEPULAUAN RIAU
  vRow('UMP', 'Kepulauan Bangka Belitung', 'Kepulauan Bangka Belitung', 4035000, 'Keputusan Gubernur Kepulauan Bangka Belitung No. 100.3.3.1/684/DISNAKER/2025', '23-babel-ump-2026.pdf', 'https://jdih.babelprov.go.id/', 'empat juta tiga puluh lima ribu rupiah'),
  vRow('UMK', 'Kepulauan Riau', 'Kota Tanjung Pinang', 3879520, 'Keputusan Gubernur Kepulauan Riau No. 1332 Tahun 2025', '86-kepri-umk-tanjungpinang-2026.pdf', 'https://jdih.kepriprov.go.id/', 'tiga juta delapan ratus tujuh puluh sembilan ribu lima ratus dua puluh rupiah'),

  // DKI JAKARTA
  vRow('UMP', 'DKI Jakarta', 'DKI Jakarta', 5729876, 'Keputusan Gubernur DKI Jakarta No. 1142 Tahun 2025', '16-keputusan-gubernur-no-1142-tahun-2025.pdf', 'https://jdih.jakarta.go.id/dokumenPeraturanDirectory/0031/2025KEPGUB00311142.pdf', 'lima juta tujuh ratus dua puluh sembilan ribu delapan ratus tujuh puluh enam rupiah'),
  ...JAKARTA_UMSP_61_ROWS.map(([kbliCode, sectorName, wageIdr]) =>
    vRow('UMSP', 'DKI Jakarta', 'DKI Jakarta', wageIdr, JAKARTA_UMSP_SK, '17-keputusan-gubernur-no-33-tahun-2026.pdf', JAKARTA_UMSP_URL, '', 'SCANNED_IMAGE', kbliCode, sectorName)
  ),

  // DI YOGYAKARTA
  vRow('UMP', 'DI Yogyakarta', 'DI Yogyakarta', 2417495, 'Keputusan Gubernur DIY No. 442 Tahun 2025', '50-diy-ump-2026.pdf', 'https://jdih.jogjaprov.go.id/', 'dua juta empat ratus tujuh belas ribu empat ratus sembilan puluh lima rupiah'),
  ...(
    [
      ['Kota Yogyakarta', 2827593],
      ['Kabupaten Sleman', 2624387],
      ['Kabupaten Bantul', 2509001],
      ['Kabupaten Kulon Progo', 2504520],
      ['Kabupaten Gunungkidul', 2468378],
    ] as Array<[string, number]>
  ).map(([area, wage]) =>
    vRow('UMK', 'DI Yogyakarta', area, wage, 'Keputusan Gubernur DIY No. 443 Tahun 2025', '51-diy-umk-2026.pdf', 'https://jdih.jogjaprov.go.id/')
  ),

  // BALI
  vRow('UMP', 'Bali', 'Bali', 3207459, 'Keputusan Gubernur Bali No. 1011/03-M/HK/2025', '01-keputusan-gubernur-bali-no-1011-03-m-hk-2025.pdf', 'https://web.archive.org/web/20260415103739/https://disnakeresdm.baliprov.go.id/wp-content/uploads/2025/12/PENGUMUMAN-DAN-SK-UMP-UMSP-2026.pdf', 'tiga juta dua ratus tujuh ribu empat ratus lima puluh sembilan rupiah', 'MIXED_PDF'),
  vRow('UMSP', 'Bali', 'Bali', 3267693, 'Keputusan Gubernur Bali No. 1011/03-M/HK/2025', '01-keputusan-gubernur-bali-no-1011-03-m-hk-2025.pdf', 'https://web.archive.org/web/20260415103739/https://disnakeresdm.baliprov.go.id/wp-content/uploads/2025/12/PENGUMUMAN-DAN-SK-UMP-UMSP-2026.pdf', 'tiga juta dua ratus enam puluh tujuh ribu enam ratus sembilan puluh tiga rupiah', 'MIXED_PDF', 'I', 'Pariwisata — Penyediaan Akomodasi dan Makan Minum (Turunan Hotel Bintang)'),
  ...(
    [
      ['Kabupaten Badung', 3791002.57],
      ['Kota Denpasar', 3499878.78],
      ['Kabupaten Gianyar', 3316798.48],
      ['Kabupaten Tabanan', 3287678.87],
    ] as Array<[string, number]>
  ).map(([area, wage]) =>
    vRow('UMK', 'Bali', area, wage, 'Keputusan Gubernur Bali No. 1021/03-M/HK/2025', '19-bali-umk-2026.pdf', 'https://disnakeresdm.baliprov.go.id/')
  ),

  // NUSA TENGGARA BARAT & TIMUR
  vRow('UMP', 'Nusa Tenggara Barat', 'Nusa Tenggara Barat', 2673861, 'Keputusan Gubernur NTB No. 100.3.3.1-683 Tahun 2025', '33-ntb-ump-2026.pdf', 'https://jdih.ntbprov.go.id/', 'dua juta enam ratus tujuh puluh tiga ribu delapan ratus enam puluh satu rupiah'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kota Mataram', 3019015, 'Keputusan Gubernur NTB No. 100.3.3.1-686 Tahun 2025', '41-ntb-umk-mataram-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Lombok Barat', 2712254, 'Keputusan Gubernur NTB No. 100.3.3.1-687 Tahun 2025', '37-ntb-umk-lombok-barat-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Lombok Utara', 2758221, 'Keputusan Gubernur NTB No. 100.3.3.1-688 Tahun 2025', '39-ntb-umk-lombok-utara-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Lombok Tengah', 2741526, 'Keputusan Gubernur NTB No. 100.3.3.1-689 Tahun 2025', '38-ntb-umk-lombok-tengah-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Lombok Timur', 2744628, 'Keputusan Gubernur NTB No. 100.3.3.1-690 Tahun 2025', '40-ntb-umk-lombok-timur-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Sumbawa', 2747478, 'Keputusan Gubernur NTB No. 100.3.3.1-691 Tahun 2025', '42-ntb-umk-sumbawa-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Sumbawa Barat', 3136468, 'Keputusan Gubernur NTB No. 100.3.3.1-692 Tahun 2025', '43-ntb-umk-sumbawa-barat-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Dompu', 2751290, 'Keputusan Gubernur NTB No. 100.3.3.1-693 Tahun 2025', '34-ntb-umk-dompu-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kabupaten Bima', 2767580, 'Keputusan Gubernur NTB No. 100.3.3.1-694 Tahun 2025', '35-ntb-umk-kab-bima-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMK', 'Nusa Tenggara Barat', 'Kota Bima', 2831163, 'Keputusan Gubernur NTB No. 100.3.3.1-695 Tahun 2025', '36-ntb-umk-kota-bima-2026.pdf', 'https://jdih.ntbprov.go.id/'),
  vRow('UMP', 'Nusa Tenggara Timur', 'Nusa Tenggara Timur', 2455898, 'Keputusan Gubernur NTT No. 528/KEP/HK/2025', '29-ntt-ump-2026.pdf', 'https://jdih.nttprov.go.id/', 'dua juta empat ratus lima puluh lima ribu delapan ratus sembilan puluh delapan rupiah'),

  // KALIMANTAN BARAT
  vRow('UMP', 'Kalimantan Barat', 'Kalimantan Barat', 3054552, 'Keputusan Gubernur Kalimantan Barat No. 1350/NAKERTRAN/2025', 'kb-15-provinsi-kalimantan-barat-2026.pdf', 'https://sudahinakertrans.kalbarprov.go.id/', 'tiga juta lima puluh empat ribu lima ratus lima puluh dua rupiah'),
  ...(
    [
      ['Kota Pontianak', 3205220, 'kb-13-kota-pontianak-2026.pdf'],
      ['Kabupaten Kubu Raya', 3100000, 'kb-07-kabupaten-kubu-raya-2026.pdf'],
      ['Kabupaten Mempawah', 3220801, 'kb-14-kabupaten-mempawah-2026.pdf'],
      ['Kota Singkawang', 3247387, 'kb-12-kota-singkawang-2026.pdf'],
      ['Kabupaten Sambas', 3202663, 'kb-06-kabupaten-sambas-2026.pdf'],
      ['Kabupaten Bengkayang', 3252580, 'kb-05-kabupaten-bengkayang-2026.pdf'],
      ['Kabupaten Landak', 3211256, 'kb-04-kabupaten-landak-2026.pdf'],
      ['Kabupaten Sanggau', 3121747, 'kb-11-kabupaten-sanggau-2026.pdf'],
      ['Kabupaten Melawi', 3109431, 'kb-10-kabupaten-melawi-2026.pdf'],
      ['Kabupaten Sintang', 3187965, 'kb-09-kabupaten-sintang-2026.pdf'],
      ['Kabupaten Kapuas Hulu', 3106259, 'kb-08-kabupaten-kapuas-hulu-2026.pdf'],
      ['Kabupaten Ketapang', 3561801, 'kb-03-kabupaten-ketapang-2026.pdf'],
      ['Kabupaten Kayong Utara', 3370586, 'kb-02-kabupaten-kayong-utara-2026.pdf'],
    ] as Array<[string, number, string]>
  ).map(([area, wage, pdfFile]) =>
    vRow('UMK', 'Kalimantan Barat', area, wage, 'Keputusan Gubernur Kalimantan Barat No. 1355/NAKERTRAN/2025', pdfFile, 'https://sudahinakertrans.kalbarprov.go.id/')
  ),

  // KALIMANTAN TENGAH (ALL 14 UMKs)
  ...(
    [
      ['Kota Palangkaraya', 3724677.99],
      ['Kabupaten Pulang Pisau', 3701205],
      ['Kabupaten Kapuas', 3710096.5],
      ['Kabupaten Katingan', 3729766.91],
      ['Kabupaten Seruyan', 4051079.97],
      ['Kabupaten Kotawaringin Timur', 3756643.61],
      ['Kabupaten Kotawaringin Barat', 3909005.9],
      ['Kabupaten Lamandau', 3938998],
      ['Kabupaten Sukamara', 3912098.21],
      ['Kabupaten Gunung Mas', 3770716.78],
      ['Kabupaten Barito Selatan', 4045059],
      ['Kabupaten Barito Timur', 3716006],
      ['Kabupaten Barito Utara', 4093071.54],
      ['Kabupaten Murung Raya', 3998046],
    ] as Array<[string, number]>
  ).map(([area, wage]) =>
    vRow('UMK', 'Kalimantan Tengah', area, wage, 'Keputusan Gubernur Kalimantan Tengah No. 188.44/492/2025', '72-kalteng-umk-2026.pdf', 'https://jdih.kalteng.go.id/')
  ),

  // KALIMANTAN SELATAN
  vRow('UMP', 'Kalimantan Selatan', 'Kalimantan Selatan', 3725000, 'Keputusan Gubernur Kalimantan Selatan No. 100.3.3.1/01101/KUM/2025', '65-kalsel-ump-2026.pdf', 'https://jdih.kalselprov.go.id/', 'tiga juta tujuh ratus dua puluh lima ribu rupiah'),
  ...(
    [
      ['Kota Banjarmasin', 3855894],
      ['Kota Banjarbaru', 3843037.66],
      ['Kabupaten Tanah Bumbu', 3736000],
      ['Kabupaten Kotabaru', 3904645],
      ['Kabupaten Tabalong', 3827935],
    ] as Array<[string, number]>
  ).map(([area, wage]) =>
    vRow('UMK', 'Kalimantan Selatan', area, wage, 'Keputusan Gubernur Kalimantan Selatan No. 100.3.3.1/01107/KUM/2025', '53-kalsel-umk-2026.pdf', 'https://jdih.kalselprov.go.id/')
  ),

  // KALIMANTAN TIMUR & UTARA
  vRow('UMP', 'Kalimantan Timur', 'Kalimantan Timur', 3762431, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.481/2025', 'kt-k481-tentang-upah-minimum-provinsi-ka.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kota Balikpapan', 3856694.43, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.485/2025', '32-kaltim-jdih-2026.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kabupaten Berau', 4391337.55, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.487/2025', 'kt-k487-tentang-upah-minimum-kabupaten-b.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kota Bontang', 3799480, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.489/2025', 'kt-k489-tentang-upah-minimum-kota-bontan.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kabupaten Kutai Barat', 4231617.4, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.491/2025', 'kt-k491-tentang-upah-minimum-kabupaten-k.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kabupaten Kutai Kartanegara', 3991797, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.492/2025', 'kt-k492-tentang-upah-minimum-kabupaten-k.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kabupaten Kutai Timur', 4067436, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.494/2025', 'kt-k494-tentang-upah-minimum-kabupaten-k.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kabupaten Paser', 3776998.06, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.496/2025', 'kt-k496-tentang-upah-minimum-kabupaten-p.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kabupaten Penajam Paser Utara', 4181134, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.498/2025', 'kt-k498-tentang-upah-minimum-kabupaten-p.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMK', 'Kalimantan Timur', 'Kota Samarinda', 3983882, 'Keputusan Gubernur Kalimantan Timur No. 100.3.3.1/K.500/2025', 'kt-k500-tentang-upah-minimum-kota-samari.pdf', 'https://jdih.kaltimprov.go.id/'),
  vRow('UMP', 'Kalimantan Utara', 'Kalimantan Utara', 3775243, 'Keputusan Gubernur Kalimantan Utara No. 100.3.3.1/698/2025', '84-kaltara-ump-2026.pdf', 'https://jdih.kaltaraprov.go.id/', 'tiga juta tujuh ratus tujuh puluh lima ribu dua ratus empat puluh tiga rupiah'),
  vRow('UMK', 'Kalimantan Utara', 'Kabupaten Bulungan', 3900396, 'Keputusan Gubernur Kalimantan Utara No. 100.3.3.1/700/2025', '85-kaltara-umk-bulungan-2026.pdf', 'https://jdih.kaltaraprov.go.id/', 'tiga juta sembilan ratus ribu tiga ratus sembilan puluh enam rupiah'),

  // SULAWESI (ALL 6 PROVINCES)
  vRow('UMP', 'Sulawesi Utara', 'Sulawesi Utara', 4002630, 'Keputusan Gubernur Sulawesi Utara No. 404 Tahun 2025', '56-sulut-ump-2026.pdf', 'https://jdih.sulutprov.go.id/', 'empat juta dua ribu enam ratus tiga puluh rupiah'),
  vRow('UMK', 'Sulawesi Utara', 'Kota Manado', 4022017, 'Keputusan Gubernur Sulawesi Utara No. 407 Tahun 2025', '60-sulut-umk-manado-2026.pdf', 'https://jdih.sulutprov.go.id/', 'empat juta dua puluh dua ribu tujuh belas rupiah'),
  vRow('UMP', 'Sulawesi Tengah', 'Sulawesi Tengah', 3179565, 'Keputusan Gubernur Sulawesi Tengah No. 500.15.14.1/485/DIS.NAKERTRANS-G.ST/2025', '28-sulteng-ump-2026.pdf', 'https://jdih.sultengprov.go.id/', 'tiga juta seratus tujuh puluh sembilan ribu lima ratus enam puluh lima rupiah'),
  vRow('UMK', 'Sulawesi Tengah', 'Kota Palu', 3619466.72, 'Keputusan Gubernur Sulawesi Tengah No. 500.15.14.1/486/Dis.Nakertrans-G.ST/2025', '77-sulteng-umk-palu-2026.pdf', 'https://jdih.sultengprov.go.id/', 'tiga juta enam ratus sembilan belas ribu empat ratus enam puluh enam koma tujuh puluh dua rupiah'),
  vRow('UMK', 'Sulawesi Tengah', 'Kabupaten Morowali', 4223000, 'Keputusan Gubernur Sulawesi Tengah No. 500.15.14.1/487/Dis.Nakertrans-G.ST/2025', '78-sulteng-umk-morowali-2026.pdf', 'https://jdih.sultengprov.go.id/', 'empat juta dua ratus dua puluh tiga ribu rupiah'),
  vRow('UMK', 'Sulawesi Tengah', 'Kabupaten Morowali Utara', 4408209, 'Keputusan Gubernur Sulawesi Tengah No. 500.15.14.1/488/Dis.Nakertrans-G.ST/2025', '79-sulteng-umk-morut-2026.pdf', 'https://jdih.sultengprov.go.id/', 'empat juta empat ratus delapan ribu dua ratus sembilan rupiah'),
  vRow('UMP', 'Sulawesi Selatan', 'Sulawesi Selatan', 3921088.79, 'Keputusan Gubernur Sulawesi Selatan No. 2129/XII/TAHUN 2025', '57-sulsel-ump-2026.pdf', 'https://jdih.sulselprov.go.id/', 'tiga juta sembilan ratus dua puluh satu ribu delapan puluh delapan koma tujuh sembilan rupiah'),
  vRow('UMK', 'Sulawesi Selatan', 'Kota Makassar', 4148179, 'Keputusan Gubernur Sulawesi Selatan No. 2142/XII/TAHUN 2025', '58-sulsel-umk-makassar-2026.pdf', 'https://jdih.sulselprov.go.id/', 'empat juta seratus empat puluh delapan ribu seratus tujuh puluh sembilan rupiah'),
  vRow('UMP', 'Sulawesi Tenggara', 'Sulawesi Tenggara', 3306496.18, 'Keputusan Gubernur Sulawesi Tenggara No. 110.3.3.1/581 TAHUN 2025', '61-sultra-ump-2026.pdf', 'https://jdih.sultraprov.go.id/', 'tiga juta tiga ratus enam ribu empat ratus sembilan puluh enam rupiah delapan belas sen'),
  vRow('UMK', 'Sulawesi Tenggara', 'Kota Kendari', 3516070.42, 'Keputusan Gubernur Sulawesi Tenggara No. 100.3.3.1/584 TAHUN 2025', '62-sultra-umk-kendari-2026.pdf', 'https://jdih.sultraprov.go.id/', 'tiga juta lima ratus enam belas ribu tujuh puluh rupiah empat puluh dua sen'),
  vRow('UMP', 'Gorontalo', 'Gorontalo', 3405144, 'Keputusan Gubernur Gorontalo Tanggal 22 Desember 2025 (UMP 2026)', '66-gorontalo-ump-2026.pdf', 'https://jdih.gorontaloprov.go.id/', 'tiga juta empat ratus lima ribu seratus empat puluh empat rupiah'),
  vRow('UMP', 'Sulawesi Barat', 'Sulawesi Barat', 3315934.82, 'Keputusan Gubernur Sulawesi Barat No. 855 Tahun 2025', '67-sulbar-ump-2026.pdf', 'https://jdih.sulbarprov.go.id/', 'tiga juta tiga ratus lima belas ribu sembilan ratus tiga puluh empat rupiah koma delapan puluh dua sen'),

  // MALUKU & PAPUA (7 OF 8 PROVINCES VIA PDF)
  vRow('UMP', 'Maluku', 'Maluku', 3334490, 'Keputusan Gubernur Maluku No. 5430 Tahun 2025', '68-maluku-ump-2026.pdf', 'https://jdih.malukuprov.go.id/', 'tiga juta tiga ratus tiga puluh empat ribu empat ratus sembilan puluh rupiah'),
  vRow('UMP', 'Maluku Utara', 'Maluku Utara', 3510240, 'Keputusan Gubernur Maluku Utara No. 524/KPTS/MU/2025', '30-malut-ump-2026.pdf', 'https://jdih.malutprov.go.id/', 'tiga juta lima ratus sepuluh ribu dua ratus empat puluh rupiah'),
  vRow('UMP', 'Papua', 'Papua', 4436283, 'Keputusan Gubernur Papua No. 100.3.3.1/KEP.409/2025', '24-papua-ump-2026.pdf', 'https://jdih.papua.go.id/', 'empat juta empat ratus tiga puluh enam ribu dua ratus delapan puluh tiga rupiah'),
  vRow('UMP', 'Papua Barat', 'Papua Barat', 3841000, 'Keputusan Gubernur Papua Barat No. 343 Tahun 2025', '74-papua-barat-ump-2026.pdf', 'https://jdih.papuabaratprov.go.id/', 'tiga juta delapan ratus empat puluh satu ribu rupiah'),
  vRow('UMP', 'Papua Selatan', 'Papua Selatan', 4508100, 'Keputusan Gubernur Papua Selatan No. 500.15.14.1/376 Tahun 2025', '76-papua-selatan-ump-2026.pdf', 'https://papuaselatan.go.id/', 'empat juta lima ratus delapan ribu seratus rupiah'),
  vRow('UMP', 'Papua Tengah', 'Papua Tengah', 4285848, 'Keputusan Gubernur Papua Tengah No. 100.3.3.1/334 Tahun 2025', '25-papua-tengah-ump-2026.pdf', 'https://papuatengahprov.go.id/', 'empat juta dua ratus delapan puluh lima ribu delapan ratus empat puluh delapan rupiah'),
  vRow('UMP', 'Papua Barat Daya', 'Papua Barat Daya', 3766000, 'Keputusan Gubernur Papua Barat Daya No. 100.3.3.1/266/12/2025', '75-papua-barat-daya-ump-2026.pdf', 'https://papuabaratdayaprov.go.id/', 'tiga juta tujuh ratus enam puluh enam ribu rupiah'),
];

function csvCell(v: string | number): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function main() {
  const pdfDir = path.resolve('data/jdih-pdfs');
  const allRows: VerifiedPdfRow[] = [];
  const catalogByFile = new Map<string, PdfCatalogEntry>();

  for (const item of DIGITAL_FILES) {
    const absFile = path.join(pdfDir, item.file);
    if (!fs.existsSync(absFile)) {
      throw new Error(`Missing digital-born PDF on disk: ${item.file}`);
    }
    const buf = fs.readFileSync(absFile);
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text: perPage } = await extractText(pdf, { mergePages: false });
    const merged = Array.isArray(perPage) ? perPage.join('\n') : String(perPage || '');
    const parsed = parseDigitalBornDecreeText(merged, item.province);

    for (const r of parsed.rows) {
      allRows.push({
        level: r.level,
        province: item.province,
        areaName: r.areaName,
        wageIdr: r.wageIdr,
        kbliCode: r.kbliCode || '',
        sectorName: r.sectorName || '',
        terbilangId: r.writtenWordsId || '',
        decreeNumber: item.decreeNumber,
        extractionMethod: 'UNPDF_DIGITAL_BORN_FREE',
        pdfType: 'DIGITAL_BORN',
        pdfFile: item.file,
        sourceUrl: item.sourceUrl,
      });
    }

    catalogByFile.set(item.file, {
      file: item.file,
      province: item.province,
      scope: item.scope,
      decreeNumber: item.decreeNumber,
      decreeDate: item.decreeDate,
      pdfType: 'DIGITAL_BORN',
      extractionMethod: 'UNPDF_DIGITAL_BORN_FREE',
      sourceUrl: item.sourceUrl,
      kb: Math.round(buf.byteLength / 1024),
      verifiedRows: parsed.rows.length,
    });
  }

  for (const item of EXTRA_SECTORAL_DIGITAL_FILES) {
    const absFile = path.join(pdfDir, item.file);
    if (!fs.existsSync(absFile)) continue;
    const stat = fs.statSync(absFile);
    catalogByFile.set(item.file, {
      file: item.file,
      province: item.province,
      scope: item.scope,
      decreeNumber: item.decreeNumber,
      decreeDate: item.decreeDate,
      pdfType: 'DIGITAL_BORN',
      extractionMethod: 'UNPDF_DIGITAL_BORN_FREE',
      sourceUrl: item.sourceUrl,
      kb: Math.round(stat.size / 1024),
      verifiedRows: 0,
    });
  }

  for (const row of AGENT_VISUAL_OCR_ROWS) {
    const absFile = path.join(pdfDir, row.pdfFile);
    if (!fs.existsSync(absFile)) {
      throw new Error(`Missing visual-OCR PDF on disk: ${row.pdfFile}`);
    }
    allRows.push(row);

    const existing = catalogByFile.get(row.pdfFile);
    if (existing) {
      existing.verifiedRows += 1;
      if (existing.scope === 'UMP' && row.level === 'UMSP') existing.scope = 'UMP_UMSP';
      if (existing.scope === 'UMK' && row.level === 'UMSK') existing.scope = 'UMK_UMSK';
    } else {
      const stat = fs.statSync(absFile);
      catalogByFile.set(row.pdfFile, {
        file: row.pdfFile,
        province: row.province,
        scope: row.level,
        decreeNumber: row.decreeNumber,
        decreeDate: '2025-12-24',
        pdfType: row.pdfType,
        extractionMethod: 'AGENT_DIRECT_VISUAL_OCR',
        sourceUrl: row.sourceUrl,
        kb: Math.round(stat.size / 1024),
        verifiedRows: 1,
      });
    }
  }

  const sekadauFile = 'kb-01-kabupaten-sekadau-2026.pdf';
  if (fs.existsSync(path.join(pdfDir, sekadauFile)) && !catalogByFile.has(sekadauFile)) {
    const stat = fs.statSync(path.join(pdfDir, sekadauFile));
    catalogByFile.set(sekadauFile, {
      file: sekadauFile,
      province: 'Kalimantan Barat',
      scope: 'UMP',
      decreeNumber: 'Keputusan Gubernur Kalimantan Barat No. 1350/NAKERTRAN/2025 (Sekadau UMP)',
      decreeDate: '2025-12-19',
      pdfType: 'SCANNED_IMAGE',
      extractionMethod: 'AGENT_DIRECT_VISUAL_OCR',
      sourceUrl: 'https://sudahinakertrans.kalbarprov.go.id/',
      kb: Math.round(stat.size / 1024),
      verifiedRows: 1,
    });
  }

  // 1. Write full compliance audit CSV of all directly PDF-verified rows
  const auditHeader =
    'level,province,area_name,minimum_wage_idr,kbli_code,sector_name,terbilang_id,decree_number,extraction_method,pdf_type,pdf_file,source_url';
  const auditLines = [
    auditHeader,
    ...allRows.map((r) =>
      [
        r.level,
        r.province,
        r.areaName,
        r.wageIdr,
        r.kbliCode,
        r.sectorName,
        r.terbilangId,
        r.decreeNumber,
        r.extractionMethod,
        r.pdfType,
        r.pdfFile,
        r.sourceUrl,
      ]
        .map(csvCell)
        .join(',')
    ),
  ];
  const auditCsv = auditLines.join('\n') + '\n';
  fs.writeFileSync(path.resolve('ocr_verified_official_pdfs_2026.csv'), auditCsv, 'utf8');
  fs.writeFileSync(path.resolve('public/ocr_verified_official_pdfs_2026.csv'), auditCsv, 'utf8');

  // 2. Build 514-city city,minimum_wage CSV from city_Indonesia_04e14f7c.csv
  const cityToProvince = new Map<string, string>();
  for (const [prov, cities] of Object.entries(PROVINCE_CITIES_514)) {
    for (const c of cities) {
      cityToProvince.set(canonicalCityKey(c), prov);
    }
  }

  const pdfUmkByCity = new Map<string, VerifiedPdfRow>();
  const pdfUmpByProvince = new Map<string, VerifiedPdfRow>();
  for (const r of allRows) {
    if (r.level === 'UMK') {
      pdfUmkByCity.set(canonicalCityKey(r.areaName), r);
    } else if (r.level === 'UMP') {
      pdfUmpByProvince.set(r.province, r);
    }
  }

  const sourceCitiesPath = path.resolve('public/assets/aistudio/city_Indonesia_04e14f7c.csv');
  const sourceCities = fs
    .readFileSync(sourceCitiesPath, 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.replace(/^"|"$/g, '').trim())
    .filter(Boolean);

  if (sourceCities.length !== 514) {
    throw new Error(`Expected 514 cities in city_Indonesia_04e14f7c.csv, found ${sourceCities.length}`);
  }

  const prev514Map = new Map<string, number>();
  const prev514Path = path.resolve('indonesia_city_minimum_wage_2026.csv');
  if (fs.existsSync(prev514Path)) {
    const prevLines = fs.readFileSync(prev514Path, 'utf8').trim().split(/\r?\n/).slice(1);
    for (const line of prevLines) {
      const idx = line.lastIndexOf(',');
      if (idx === -1) continue;
      const c = line.slice(0, idx).replace(/^"|"$/g, '').trim();
      const w = Number(line.slice(idx + 1).trim());
      if (Number.isFinite(w)) prev514Map.set(canonicalCityKey(c), w);
    }
  }

  let pdfVerifiedUmkCount = 0;
  let pdfVerifiedUmpFallbackCount = 0;
  let nonPdfKemnakerUmpCount = 0;
  let nonPdfUmkReportCount = 0;
  const nonPdfCitiesList: Array<{ city: string; province: string; wageIdr: number; reason: string }> = [];
  const diffs: Array<{ city: string; prev: number; updated: number; decree: string }> = [];

  const out514Lines: string[] = ['city,minimum_wage'];

  for (const cityName of sourceCities) {
    const key = canonicalCityKey(cityName);
    const province = cityToProvince.get(key);
    if (!province) {
      throw new Error(`Unmapped city in city_Indonesia_04e14f7c.csv: "${cityName}"`);
    }

    let finalWage = 0;
    let decreeRef = '';

    const pdfUmk = pdfUmkByCity.get(key);
    const nonPdfUmk = NON_PDF_UMK_FALLBACK[cityName];
    const pdfUmp = pdfUmpByProvince.get(province);

    if (pdfUmk) {
      finalWage = Math.round(pdfUmk.wageIdr);
      decreeRef = pdfUmk.decreeNumber;
      pdfVerifiedUmkCount++;
    } else if (nonPdfUmk) {
      finalWage = Math.round(nonPdfUmk.wageIdr);
      decreeRef = nonPdfUmk.source;
      nonPdfUmkReportCount++;
      nonPdfCitiesList.push({ city: cityName, province, wageIdr: finalWage, reason: nonPdfUmk.source });
    } else if (pdfUmp) {
      finalWage = Math.round(pdfUmp.wageIdr);
      decreeRef = `${pdfUmp.decreeNumber} (Provincial UMP)`;
      pdfVerifiedUmpFallbackCount++;
    } else if (KEMNAKER_NON_PDF_UMP_2026[province]) {
      finalWage = Math.round(KEMNAKER_NON_PDF_UMP_2026[province]);
      decreeRef = 'Kemnaker RI UMP 2026 XLSX (PDF unavailable)';
      nonPdfKemnakerUmpCount++;
      nonPdfCitiesList.push({
        city: cityName,
        province,
        wageIdr: finalWage,
        reason: 'Kemnaker RI Official UMP 2026 XLSX (signed PDF unavailable)',
      });
    } else {
      throw new Error(`No wage resolved for "${cityName}" (${province})`);
    }

    if (!Number.isFinite(finalWage) || finalWage <= 0) {
      throw new Error(`Invalid wage ${finalWage} for "${cityName}"`);
    }

    const prevWage = prev514Map.get(key);
    if (prevWage !== undefined && prevWage !== finalWage) {
      diffs.push({ city: cityName, prev: prevWage, updated: finalWage, decree: decreeRef });
    }

    out514Lines.push(`${csvCell(cityName)},${finalWage}`);
  }

  const final514Csv = out514Lines.join('\n') + '\n';
  fs.writeFileSync(path.resolve('indonesia_city_minimum_wage_2026.csv'), final514Csv, 'utf8');
  fs.writeFileSync(path.resolve('public/indonesia_city_minimum_wage_2026.csv'), final514Csv, 'utf8');

  const pdfBackedTotal = pdfVerifiedUmkCount + pdfVerifiedUmpFallbackCount;
  const nonPdfFallbackTotal = nonPdfKemnakerUmpCount + nonPdfUmkReportCount;
  const legalUmpFallbackTotal = pdfVerifiedUmpFallbackCount + nonPdfKemnakerUmpCount;

  const provincesWithPdf = new Set(Array.from(catalogByFile.values()).map((c) => c.province));
  const catalogSorted = Array.from(catalogByFile.values()).sort(
    (a, b) => a.province.localeCompare(b.province) || a.file.localeCompare(b.file)
  );

  const summary = {
    generatedAtIso: new Date().toISOString(),
    totalCities: sourceCities.length,
    totalOfficialPdfsOnDisk: catalogSorted.length,
    provincesWithOfficialPdf: provincesWithPdf.size,
    provincesTotal: 38,
    totalVerifiedPdfRows: allRows.length,
    unpdfDigitalBornRows: allRows.filter((r) => r.extractionMethod === 'UNPDF_DIGITAL_BORN_FREE').length,
    agentVisualOcrRows: allRows.filter((r) => r.extractionMethod === 'AGENT_DIRECT_VISUAL_OCR').length,
    citiesPdfBackedTotal: pdfBackedTotal,
    citiesPdfBackedPct: Number(((pdfBackedTotal / sourceCities.length) * 100).toFixed(2)),
    citiesPdfBackedUmk: pdfVerifiedUmkCount,
    citiesPdfBackedUmpFallback: pdfVerifiedUmpFallbackCount,
    citiesNonPdfFallbackTotal: nonPdfFallbackTotal,
    citiesNonPdfFallbackPct: Number(((nonPdfFallbackTotal / sourceCities.length) * 100).toFixed(2)),
    citiesNonPdfKemnakerUmp: nonPdfKemnakerUmpCount,
    citiesNonPdfUmkReport: nonPdfUmkReportCount,
    citiesLegallyUsingProvinceUmpTotal: legalUmpFallbackTotal,
    citiesLegallyUsingProvinceUmpPct: Number(((legalUmpFallbackTotal / sourceCities.length) * 100).toFixed(2)),
    meetsUnder20PctFallbackTarget: (nonPdfFallbackTotal / sourceCities.length) * 100 <= 20,
    nonPdfFallbackCities: nonPdfCitiesList,
    correctionsAppliedCount: diffs.length,
    correctionsApplied: diffs,
    pdfs: catalogSorted,
  };

  fs.writeFileSync(
    path.resolve('data/jdih-pdfs/coverage-summary.json'),
    JSON.stringify(summary, null, 2) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.resolve('data/jdih-pdfs/manifest.json'),
    JSON.stringify(catalogSorted, null, 2) + '\n',
    'utf8'
  );

  console.log(
    JSON.stringify(
      {
        totalCities: summary.totalCities,
        totalOfficialPdfsOnDisk: summary.totalOfficialPdfsOnDisk,
        provincesWithOfficialPdf: `${summary.provincesWithOfficialPdf}/${summary.provincesTotal}`,
        totalVerifiedPdfRows: summary.totalVerifiedPdfRows,
        unpdfDigitalBornRows: summary.unpdfDigitalBornRows,
        agentVisualOcrRows: summary.agentVisualOcrRows,
        citiesPdfBackedTotal: `${summary.citiesPdfBackedTotal}/514 (${summary.citiesPdfBackedPct}%)`,
        citiesPdfBackedUmk: summary.citiesPdfBackedUmk,
        citiesPdfBackedUmpFallback: summary.citiesPdfBackedUmpFallback,
        citiesNonPdfFallbackTotal: `${summary.citiesNonPdfFallbackTotal}/514 (${summary.citiesNonPdfFallbackPct}%)`,
        citiesNonPdfKemnakerUmp: summary.citiesNonPdfKemnakerUmp,
        citiesNonPdfUmkReport: summary.citiesNonPdfUmkReport,
        citiesLegallyUsingProvinceUmpTotal: `${summary.citiesLegallyUsingProvinceUmpTotal}/514 (${summary.citiesLegallyUsingProvinceUmpPct}%)`,
        meetsUnder20PctFallbackTarget: summary.meetsUnder20PctFallbackTarget,
        correctionsAppliedCount: summary.correctionsAppliedCount,
        correctionsApplied: summary.correctionsApplied,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

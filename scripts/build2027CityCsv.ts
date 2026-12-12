import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PROVINCE_UMP_BASELINE,
  SUPPLEMENTARY_UMK_2027,
} from '../src/data/indonesiaBaseline.ts';
import { parseCalcuid2027Csv } from '../src/utils/wageEngine.ts';
import { PROVINCE_CITIES_514, canonicalCityKey } from './provinceCities514.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const CITY_MASTER_CSV = path.join(
  ROOT_DIR,
  'public',
  'assets',
  'aistudio',
  'city_Indonesia_04e14f7c.csv'
);
const OUT_ROOT_CSV = path.join(ROOT_DIR, 'indonesia_city_minimum_wage_2027.csv');
const OUT_PUBLIC_CSV = path.join(ROOT_DIR, 'public', 'indonesia_city_minimum_wage_2027.csv');
const CALCUID_CSV_URL = 'https://calcuid.com/data/upah-minimum/ump-umk-indonesia.csv';

async function main() {
  if (!fs.existsSync(CITY_MASTER_CSV)) {
    throw new Error(`Missing master 514-city file at ${CITY_MASTER_CSV}`);
  }

  // 1. Build city -> province lookup from PROVINCE_CITIES_514
  const cityToProvince = new Map<string, string>();
  for (const [province, cities] of Object.entries(PROVINCE_CITIES_514)) {
    for (const city of cities) {
      cityToProvince.set(canonicalCityKey(city), province);
    }
  }

  // 2. Build province -> FY 2027 UMP map
  const provinceUmp2027 = new Map<string, number>();
  for (const p of PROVINCE_UMP_BASELINE) {
    provinceUmp2027.set(p.province, p.ump2027);
  }

  // 3. Seed city -> FY 2027 UMK from verified SUPPLEMENTARY_UMK_2027
  const cityUmk2027 = new Map<string, number>();
  for (const u of SUPPLEMENTARY_UMK_2027) {
    cityUmk2027.set(canonicalCityKey(u.areaName), u.wageIdr);
  }

  // 4. Overlay live verified FY 2027 rows from calcuid.com CSV (highest precedence)
  let live2027RowsCount = 0;
  try {
    const res = await fetch(CALCUID_CSV_URL, {
      headers: { 'User-Agent': 'UpahID-Builder/2.0' },
    });
    if (res.ok) {
      const csvText = await res.text();
      const liveRows = parseCalcuid2027Csv(csvText);
      live2027RowsCount = liveRows.length;
      for (const r of liveRows) {
        if (r.level === 'UMP') {
          provinceUmp2027.set(r.province, r.wageIdr);
        } else if (r.level === 'UMK') {
          cityUmk2027.set(canonicalCityKey(r.areaName), r.wageIdr);
        }
      }
    }
  } catch (err) {
    console.warn('Live calcuid 2027 CSV fetch skipped:', err instanceof Error ? err.message : err);
  }

  // 5. Read master 514-city list in exact order and resolve FY 2027 minimum_wage
  const masterLines = fs
    .readFileSync(CITY_MASTER_CSV, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const cities = masterLines.slice(1).map((line) => line.replace(/^"|"$/g, '').trim());
  if (cities.length !== 514) {
    throw new Error(`Expected 514 cities in master CSV, got ${cities.length}`);
  }

  const outLines = ['city,minimum_wage'];
  let umkResolvedCount = 0;
  let umpFloorCount = 0;
  let violations = 0;

  for (const city of cities) {
    const key = canonicalCityKey(city);
    const province = cityToProvince.get(key);
    if (!province) {
      throw new Error(`Unmapped city in master 514 list: "${city}"`);
    }
    const ump = provinceUmp2027.get(province);
    if (!ump || ump <= 0) {
      throw new Error(`Missing FY 2027 UMP for province "${province}"`);
    }
    const umk = cityUmk2027.get(key);
    let finalWage = ump;
    if (umk && umk > 0) {
      if (umk < ump) {
        violations += 1;
        finalWage = ump;
      } else {
        finalWage = umk;
        umkResolvedCount += 1;
      }
    } else {
      umpFloorCount += 1;
    }

    const escapedCity = city.includes(',') ? `"${city}"` : city;
    outLines.push(`${escapedCity},${Math.round(finalWage)}`);
  }

  const csvContent = `${outLines.join('\n')}\n`;
  fs.writeFileSync(OUT_ROOT_CSV, csvContent, 'utf8');
  fs.writeFileSync(OUT_PUBLIC_CSV, csvContent, 'utf8');

  console.log(
    `Built FY 2027 514-city CSV successfully:\n` +
      `  Output: ${OUT_ROOT_CSV}\n` +
      `  Public: ${OUT_PUBLIC_CSV}\n` +
      `  Total cities: ${cities.length} (0 NULLs)\n` +
      `  City-specific FY 2027 UMK: ${umkResolvedCount}\n` +
      `  Provincial FY 2027 UMP floor: ${umpFloorCount}\n` +
      `  Live calcuid 2027 rows overlaid: ${live2027RowsCount}\n` +
      `  UMK < UMP violations clamped: ${violations}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { useMemo, useState } from 'react';
import type { IslandGroup, ProvinceSummary, WageDatasetPayload } from '../types/wage';
import { formatIdr } from '../utils/wageEngine';

interface ProvincesTableViewProps {
  dataset: WageDatasetPayload;
  onDrillDownProvince: (provinceName: string) => void;
}

const ISLAND_FILTERS: Array<'ALL' | IslandGroup> = [
  'ALL',
  'Sumatra',
  'Java',
  'Bali & Nusa Tenggara',
  'Kalimantan',
  'Sulawesi',
  'Maluku',
  'Papua',
];

export function ProvincesTableView({
  dataset,
  onDrillDownProvince,
}: ProvincesTableViewProps) {
  const [island, setIsland] = useState<'ALL' | IslandGroup>('ALL');
  const [sortKey, setSortKey] = useState<'ump2027_desc' | 'yoy_desc' | 'bps_asc'>('ump2027_desc');

  const filteredProvinces = useMemo(() => {
    const rows =
      island === 'ALL'
        ? dataset.provinces
        : dataset.provinces.filter((p) => p.island === island);

    return [...rows].sort((a, b) => {
      if (sortKey === 'yoy_desc') return b.yoyChangePct - a.yoyChangePct;
      if (sortKey === 'bps_asc') return a.bpsCode.localeCompare(b.bpsCode);
      return b.ump2027 - a.ump2027;
    });
  }, [dataset.provinces, island, sortKey]);

  const stats = useMemo(() => {
    const all = dataset.provinces;
    const sorted = [...all].sort((a, b) => b.ump2027 - a.ump2027);
    const avg2027 = Math.round(all.reduce((sum, p) => sum + p.ump2027, 0) / all.length);
    const avgYoY = (all.reduce((sum, p) => sum + p.yoyChangePct, 0) / all.length).toFixed(2);
    return {
      highest: sorted[0],
      lowest: sorted[sorted.length - 1],
      avg2027,
      avgYoY,
    };
  }, [dataset.provinces]);

  const maxUmp = stats.highest?.ump2027 ?? 6200000;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Highest UMP 2027</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {formatIdr(stats.highest.ump2027)}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">{stats.highest.province}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Lowest UMP 2027</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {formatIdr(stats.lowest.ump2027)}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            {stats.lowest.province} (Highest UMK: Rp 6.48M)
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">38-Province Mean UMP 2027</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {formatIdr(stats.avg2027)}
          </div>
          <div className="text-xs text-emerald-700 font-mono tabular-nums mt-0.5">
            Avg +{stats.avgYoY}% vs FY 2026
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Administrative Coverage</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 whitespace-nowrap">
            38 / 514
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            38 provinces · 514 regencies/cities
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter 38 provinces by island"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
        >
          {ISLAND_FILTERS.map((isl) => (
            <button
              key={isl}
              type="button"
              onClick={() => setIsland(isl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                island === isl
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isl === 'ALL' ? 'All Islands (38)' : isl}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="province-sort-select" className="text-xs text-slate-600">
            Order
          </label>
          <select
            id="province-sort-select"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as typeof sortKey)}
            className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#0F4C81]"
          >
            <option value="ump2027_desc">FY 2027 UMP (High to Low)</option>
            <option value="yoy_desc">YoY Increase % (High to Low)</option>
            <option value="bps_asc">Official BPS Code (11 to 96)</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th scope="col" className="py-2.5 px-4">BPS</th>
                <th scope="col" className="py-2.5 px-4">Province</th>
                <th scope="col" className="py-2.5 px-4 text-right">UMP 2026</th>
                <th scope="col" className="py-2.5 px-4 text-right">UMP 2027</th>
                <th scope="col" className="py-2.5 px-4 text-right">YoY %</th>
                <th scope="col" className="py-2.5 px-4">Relative Scale</th>
                <th scope="col" className="py-2.5 px-4 text-right">Sub-Provincial Data</th>
                <th scope="col" className="py-2.5 px-4 text-right">Explore</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredProvinces.map((prov: ProvinceSummary) => {
                const pctWidth = Math.max(8, Math.round((prov.ump2027 / maxUmp) * 100));
                const yoyPrefix = prov.yoyChangePct > 0 ? '+' : '';
                const yoyColorClass =
                  prov.yoyChangePct < 0
                    ? 'text-amber-700'
                    : prov.yoyChangePct === 0
                      ? 'text-slate-500'
                      : 'text-emerald-700';
                return (
                  <tr key={prov.slug} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                      {prov.bpsCode}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{prov.province}</div>
                      <div className="text-xs text-slate-500">
                        {prov.island} · {prov.regencyCountTotal} kab/kota
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatIdr(prov.ump2026)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatIdr(prov.ump2027)}
                    </td>
                    <td className={`py-2.5 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap ${yoyColorClass}`}>
                      {yoyPrefix}{prov.yoyChangePct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-4 w-36">
                      <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-[#0F4C81]"
                          style={{ width: `${pctWidth}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                      {prov.province === 'DKI Jakarta'
                        ? `Single UMP · ${prov.sectoralRecordsLoaded} UMSP`
                        : prov.umkRecordsLoaded > 0 || prov.sectoralRecordsLoaded > 0
                          ? `${prov.umkRecordsLoaded} UMK · ${prov.sectoralRecordsLoaded} Sect.`
                          : 'UMP floor only'}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDrillDownProvince(prov.province)}
                        aria-label={`View all minimum wage levels in ${prov.province}`}
                        className="px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] hover:bg-sky-50 rounded-md transition-colors"
                      >
                        Drill down
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

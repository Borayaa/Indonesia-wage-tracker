import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { WageRecord } from '../types/wage';
import { formatIdr } from '../utils/wageEngine';

interface RecordDetailDrawerProps {
  record: WageRecord | null;
  onClose: () => void;
  onCheckSalary: (record: WageRecord) => void;
}

export function RecordDetailDrawer({
  record,
  onClose,
  onCheckSalary,
}: RecordDetailDrawerProps) {
  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const originLabel =
    record.origin === 'calcuid-live'
      ? `Live-fetched from calcuid.com (FY ${record.year} SK Gubernur PDF verified)`
      : record.origin === 'kemnaker-verified-baseline'
        ? `Verified 38-province FY ${record.year} UMP baseline (Kepgub / Kemnaker)`
        : `Verified FY ${record.year} Governor Decree UMK supplement`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-record-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-500">
              {record.level} · {record.adminTier} · {record.island}
            </div>
            <h2
              id="drawer-record-title"
              className="mt-1 text-lg font-semibold text-slate-900 leading-snug"
            >
              {record.areaName}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{record.province}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close decree inspection panel"
            className="p-2 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div className="pb-5 border-b border-slate-200">
            <div className="text-xs text-slate-500">Statutory Monthly Floor (FY {record.year})</div>
            <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatIdr(record.wageIdr)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              {record.previousYearWageIdr && (
                <span>
                  FY {record.year - 1}: <strong className="font-mono tabular-nums text-slate-800">{formatIdr(record.previousYearWageIdr)}</strong>
                </span>
              )}
              {record.yoyChangePct !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      record.yoyChangePct < 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {record.yoyChangePct > 0 ? '+' : ''}
                    {record.yoyChangePct.toFixed(2)}% YoY
                  </span>
                </>
              )}
              {record.generalFloorIdr && record.sectoralPremiumIdr !== undefined && (
                <span>
                  Base floor: <strong className="font-mono tabular-nums text-slate-800">{formatIdr(record.generalFloorIdr)}</strong>{' '}
                  (
                  <span className="font-mono tabular-nums text-[#0F4C81] font-medium">
                    +{formatIdr(record.sectoralPremiumIdr)} / +{record.sectoralPremiumPct?.toFixed(2)}%
                  </span>
                  )
                </span>
              )}
            </div>
          </div>

          {record.sectorName && (
            <div className="pb-5 border-b border-slate-200 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">Sectoral Classification (KBLI)</h3>
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <dt className="text-slate-500">KBLI Code</dt>
                <dd className="col-span-2 font-mono tabular-nums text-slate-900 font-medium">
                  {record.kbliCode || 'Not specified'}
                </dd>
                <dt className="text-slate-500">Official Sector</dt>
                <dd className="col-span-2 text-slate-800 leading-relaxed">{record.sectorName}</dd>
              </dl>
            </div>
          )}

          <div className="pb-5 border-b border-slate-200 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">Legal Decree &amp; Provenance</h3>
            <dl className="grid grid-cols-3 gap-y-2.5 gap-x-3 text-xs">
              <dt className="text-slate-500">Governor Decree</dt>
              <dd className="col-span-2 text-slate-900 font-medium">{record.decreeNumber}</dd>

              <dt className="text-slate-500">Decree Date</dt>
              <dd className="col-span-2 font-mono tabular-nums text-slate-800">
                {record.decreeDate || 'November 2026'}
              </dd>

              <dt className="text-slate-500">Effective Period</dt>
              <dd className="col-span-2 font-mono tabular-nums text-slate-800">
                {record.effectiveFrom} to {record.effectiveUntil}
              </dd>

              <dt className="text-slate-500">Verification</dt>
              <dd className="col-span-2 text-emerald-800 font-medium">
                {record.verificationStatus}
                {record.verifiedAt ? ` · ${record.verifiedAt}` : ''}
              </dd>

              <dt className="text-slate-500">Dataset Origin</dt>
              <dd className="col-span-2 text-slate-700">{originLabel}</dd>
            </dl>
          </div>

          {(record.verificationMethod || record.notes) && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-900">Audit &amp; Transcription Notes</h3>
              {record.verificationMethod && (
                <p className="text-xs leading-relaxed text-slate-600">
                  {record.verificationMethod}
                </p>
              )}
              {record.notes && (
                <p className="text-xs leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
                  {record.notes}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {record.sourceFileUrl && (
              <a
                href={record.sourceFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F4C81] hover:underline whitespace-nowrap"
              >
                <span>Open Official Decree / JDIH</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={() => onCheckSalary(record)}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Check Salary Against This Floor
          </button>
        </div>
      </div>
    </div>
  );
}

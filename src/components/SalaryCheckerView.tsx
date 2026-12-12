import { useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import type { WageDatasetPayload, WageRecord } from '../types/wage';
import { evaluateSalaryCompliance, formatIdr } from '../utils/wageEngine';

interface SalaryCheckerViewProps {
  dataset: WageDatasetPayload;
  initialRecordId?: string;
}

export function SalaryCheckerView({
  dataset,
  initialRecordId,
}: SalaryCheckerViewProps) {
  const defaultRecord = useMemo(() => {
    if (initialRecordId) {
      const found = dataset.records.find((r) => r.id === initialRecordId);
      if (found) return found;
    }
    return (
      dataset.records.find((r) => r.areaName === 'DKI Jakarta' && r.level === 'UMP') ??
      dataset.records[0]
    );
  }, [dataset.records, initialRecordId]);

  const [selectedProvince, setSelectedProvince] = useState<string>(
    defaultRecord?.province ?? 'DKI Jakarta'
  );
  const [selectedRecordId, setSelectedRecordId] = useState<string>(defaultRecord?.id ?? '');
  const [salaryInput, setSalaryInput] = useState<string>('5000000');
  const [validationError, setValidationError] = useState<string>('');
  const [submittedSalary, setSubmittedSalary] = useState<number | null>(5000000);

  const provinceNames = useMemo(
    () => [...dataset.provinces].map((p) => p.province).sort((a, b) => a.localeCompare(b)),
    [dataset.provinces]
  );

  const provinceRecords = useMemo(() => {
    return dataset.records
      .filter((r) => r.province === selectedProvince)
      .sort((a, b) => {
        const order = { UMP: 0, UMK: 1, UMSP: 2, UMSK: 3 };
        return order[a.level] - order[b.level] || b.wageIdr - a.wageIdr;
      });
  }, [dataset.records, selectedProvince]);

  const activeRecord: WageRecord | undefined = useMemo(() => {
    return (
      provinceRecords.find((r) => r.id === selectedRecordId) ?? provinceRecords[0]
    );
  }, [provinceRecords, selectedRecordId]);

  const handleProvinceChange = (prov: string) => {
    setSelectedProvince(prov);
    const firstInProv = dataset.records.find((r) => r.province === prov);
    if (firstInProv) {
      setSelectedRecordId(firstInProv.id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(salaryInput.replace(/[^0-9]/g, ''));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setValidationError('Enter a valid monthly gross salary in IDR (greater than 0).');
      setSubmittedSalary(null);
      return;
    }
    setValidationError('');
    setSubmittedSalary(numeric);
  };

  const result = useMemo(() => {
    if (!activeRecord || submittedSalary === null) return null;
    return evaluateSalaryCompliance(submittedSalary, activeRecord);
  }, [activeRecord, submittedSalary]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Statutory Minimum Wage Compliance Checker
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Compare a monthly base salary (workers with tenure &lt; 1 year) against any enacted FY 2027 UMP/UMK or sectoral UMSP/UMSK floor.
          </p>
        </div>

        <div>
          <label
            htmlFor="checker-province"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Province
          </label>
          <select
            id="checker-province"
            value={selectedProvince}
            onChange={(e) => handleProvinceChange(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#0F4C81] focus:ring-1 focus:ring-[#0F4C81]"
          >
            {provinceNames.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="checker-record"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Applicable Level / Area / Sector ({provinceRecords.length} available)
          </label>
          <select
            id="checker-record"
            value={activeRecord?.id ?? ''}
            onChange={(e) => setSelectedRecordId(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#0F4C81] focus:ring-1 focus:ring-[#0F4C81]"
          >
            {provinceRecords.map((rec) => (
              <option key={rec.id} value={rec.id}>
                [{rec.level}] {rec.areaName}
                {rec.kbliCode ? ` · KBLI ${rec.kbliCode}` : ''} — {formatIdr(rec.wageIdr)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="checker-salary-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Monthly Base Salary (IDR)
          </label>
          <input
            id="checker-salary-input"
            type="text"
            inputMode="numeric"
            value={salaryInput}
            onChange={(e) => {
              setSalaryInput(e.target.value);
              if (validationError) setValidationError('');
            }}
            placeholder="e.g. 5000000"
            className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#0F4C81] focus:ring-1 focus:ring-[#0F4C81]"
          />
          {validationError && (
            <p role="alert" className="mt-1.5 text-xs text-red-700 font-medium">
              {validationError}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[3000000, 4500000, 5500000, 6500000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setSalaryInput(String(preset));
                  setValidationError('');
                  setSubmittedSalary(preset);
                }}
                className="px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
              >
                Rp {(preset / 1000000).toFixed(1)}M
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F4C81] hover:bg-[#0B3B66] rounded-md transition-colors"
        >
          Evaluate Statutory Compliance
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
        {!result ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Enter a monthly salary in IDR and click Evaluate Statutory Compliance to see the legal comparison.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">
                  {result.record.level} · {result.record.areaName} · {result.record.province}
                </div>
                <div className="flex items-center gap-2">
                  {result.isCompliant ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
                  )}
                  <h3
                    className={`text-lg font-semibold ${
                      result.isCompliant ? 'text-emerald-800' : 'text-red-800'
                    }`}
                  >
                    {result.isCompliant
                      ? `Compliant with FY ${result.record.year} Statutory Floor`
                      : `Below FY ${result.record.year} Statutory Floor`}
                  </h3>
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-xs text-slate-500">Variance</div>
                <div
                  className={`text-base font-semibold ${
                    result.isCompliant ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {result.differenceIdr >= 0 ? '+' : ''}
                  {formatIdr(result.differenceIdr)} ({result.differencePct >= 0 ? '+' : ''}
                  {result.differencePct.toFixed(2)}%)
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">Entered Monthly Salary</div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
                  {formatIdr(result.monthlySalaryIdr)}
                </div>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">
                  Binding {result.record.level} Floor (FY {result.record.year})
                </div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
                  {formatIdr(result.statutoryFloorIdr)}
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-y-2.5 gap-x-4 text-xs pt-2 border-t border-slate-100">
              <dt className="text-slate-500">Legal Decree</dt>
              <dd className="sm:col-span-2 font-medium text-slate-900">
                {result.record.decreeNumber}
              </dd>

              {result.record.sectorName && (
                <>
                  <dt className="text-slate-500">KBLI Sector</dt>
                  <dd className="sm:col-span-2 text-slate-800">
                    {result.record.kbliCode ? `KBLI ${result.record.kbliCode} — ` : ''}
                    {result.record.sectorName}
                  </dd>
                </>
              )}

              <dt className="text-slate-500">Effective Period</dt>
              <dd className="sm:col-span-2 font-mono tabular-nums text-slate-700">
                {result.record.effectiveFrom} to {result.record.effectiveUntil}
              </dd>

              <dt className="text-slate-500">Primary Reference</dt>
              <dd className="sm:col-span-2">
                <a
                  href={result.record.sourceFileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0F4C81] font-medium hover:underline"
                >
                  <span>Open Official Decree / JDIH</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </dd>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

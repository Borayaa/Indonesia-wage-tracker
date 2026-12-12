export type WageLevel = 'UMP' | 'UMK' | 'UMSP' | 'UMSK';

export type IslandGroup =
  | 'Sumatra'
  | 'Java'
  | 'Bali & Nusa Tenggara'
  | 'Kalimantan'
  | 'Sulawesi'
  | 'Maluku'
  | 'Papua';

export type DataOrigin = 'calcuid-live' | 'kemnaker-verified-baseline' | 'kepgub-verified-supplement';

export interface WageRecord {
  id: string;
  slug: string;
  areaName: string;
  province: string;
  island: IslandGroup;
  level: WageLevel;
  adminTier: 'Province' | 'Regency / City' | 'Provincial Sector (KBLI)' | 'Regency / City Sector (KBLI)';
  year: number;
  wageIdr: number;
  previousYearWageIdr?: number;
  yoyChangePct?: number;
  kbliCode?: string;
  sectorName?: string;
  generalFloorIdr?: number;
  sectoralPremiumIdr?: number;
  sectoralPremiumPct?: number;
  decreeNumber: string;
  decreeDate: string;
  effectiveFrom: string;
  effectiveUntil: string;
  sourcePageUrl: string;
  sourceFileUrl: string;
  verificationStatus: string;
  verificationMethod: string;
  verifiedAt: string;
  notes: string;
  origin: DataOrigin;
}

export interface ProvinceSummary {
  province: string;
  slug: string;
  bpsCode: string;
  island: IslandGroup;
  ump2025: number;
  ump2026: number;
  ump2027: number;
  yoyChangePct: number;
  regencyCountTotal: number;
  umkRecordsLoaded: number;
  sectoralRecordsLoaded: number;
  highestLocalWageIdr: number;
  highestLocalAreaName: string;
  decreeNumber: string;
  sourceFileUrl: string;
  origin: DataOrigin;
}

export interface UpstreamMetadata {
  providerName: string;
  datasetTitle: string;
  datasetPageUrl: string;
  jsonEndpointUrl: string;
  csvEndpointUrl: string;
  license: string;
  upstreamVersion: string;
  upstreamDataAsOf: string;
  legalBasis: string;
  liveFetchSucceeded: boolean;
  liveFetchError?: string;
  fetchedAtIso: string;
  cacheHit: boolean;
  liveRowsCount: {
    ump: number;
    umk: number;
    umsp: number;
    umsk: number;
    total: number;
  };
  sourceDocumentsCount: number;
  sourceDocuments: Array<{
    nomor: string;
    berkas: string;
  }>;
}

export interface FreshnessAudit {
  evaluatedDateIso: string;
  activeFiscalYear: number;
  isCurrentYearUpToDate: boolean;
  upcomingFiscalYear: number;
  upcomingWindowStatus: 'TRANSITION_WINDOW_OPEN' | 'NOT_YET_OPEN' | 'ENACTED';
  summaryHeadline: string;
  summaryDetail: string;
  governmentSourceAutomatic: boolean;
  appSyncAutomatic: string;
  schedule2027: Array<{
    milestone: string;
    deadline: string;
    legalReference: string;
    status: string;
  }>;
}

export interface WageDatasetPayload {
  records: WageRecord[];
  provinces: ProvinceSummary[];
  upstream: UpstreamMetadata;
  freshness: FreshnessAudit;
  totals: {
    allRecords: number;
    umpCount: number;
    umkCount: number;
    umspCount: number;
    umskCount: number;
    provincesCovered: number;
    nationalRegenciesCount: number;
  };
}

export interface SalaryCheckResult {
  monthlySalaryIdr: number;
  statutoryFloorIdr: number;
  differenceIdr: number;
  differencePct: number;
  isCompliant: boolean;
  record: WageRecord;
}

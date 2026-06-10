export type Currency = 'GBP' | 'EUR' | 'USD' | 'NOK';
export type Route = 'ARC4_ES' | 'UK_ENTITY' | 'ANTIPODE_NO' | 'FISCAL_US' | 'PERSONAL';
export type Stage = 'development' | 'production' | 'post' | 'finishing' | 'impact';
export type FundKind = 'film-fund' | 'journalism' | 'foundation' | 'broadcaster' | 'regional' | 'impact';
export type FundStatus = 'inbox' | 'active' | 'dormant' | 'dead' | 'discarded';
export type DeadlineType = 'LOI' | 'full' | 'check';
export type ApplicationStatus =
  | 'scouting' | 'preparing' | 'submitted' | 'shortlisted'
  | 'awarded' | 'declined' | 'withdrawn';
export type AssetKind =
  | 'bio' | 'profile' | 'logline' | 'synopsis' | 'treatment'
  | 'budget' | 'stills' | 'trailer' | 'other';

export interface FitEntry {
  projectId: string;
  score: 1 | 2 | 3;
  note?: string;
}

export interface Fund {
  id: string;
  name: string;
  org: string;
  kind: FundKind;
  geographyNote: string;
  routes: Route[];
  stages: Stage[];
  amountMin?: number;
  amountMax?: number;
  currency: Currency;
  deadlineModel: 'fixed' | 'cyclical' | 'rolling';
  typicalMonths?: number[];
  strings: string;
  requirements: string[];
  url: string;
  source: string;
  status: FundStatus;
  fit: FitEntry[];
  notes?: string;
}

export interface DeadlineInstance {
  id: string;
  fundId: string;
  projectId?: string;
  date: string; // ISO date
  type: DeadlineType;
  leadTimeWeeks: number;
}

export interface Application {
  id: string;
  fundId: string;
  projectId: string;
  status: ApplicationStatus;
  asked?: number;
  awarded?: number;
  currency: Currency;
  submittedOn?: string;
  decisionDue?: string;
  materialsUsed: string[];
  learnings?: string;
}

export interface Project {
  id: string;
  name: string;
  stage: Stage;
  routes: Route[];
  target?: number;
  raised?: number;
  currency: Currency;
}

export interface Asset {
  id: string;
  name: string;
  kind: AssetKind;
  body?: string;
  vaultPath?: string;
  updatedAt: string;
}

export interface RadarPack {
  packVersion: 1;
  generatedAt: string;
  sweepNotes: string;
  funds: Fund[];
  deadlines: DeadlineInstance[];
}

/** Full app state for export / import. */
export interface AppState {
  stateVersion: 1;
  exportedAt: string;
  funds: Fund[];
  deadlines: DeadlineInstance[];
  applications: Application[];
  projects: Project[];
  assets: Asset[];
  meta: { lastExportAt?: string; lastImportAt?: string };
}

export const ROUTES: Route[] = ['ARC4_ES', 'UK_ENTITY', 'ANTIPODE_NO', 'FISCAL_US', 'PERSONAL'];
export const STAGES: Stage[] = ['development', 'production', 'post', 'finishing', 'impact'];
export const CURRENCIES: Currency[] = ['GBP', 'EUR', 'USD', 'NOK'];
export const FUND_KINDS: FundKind[] = ['film-fund', 'journalism', 'foundation', 'broadcaster', 'regional', 'impact'];
export const FUND_STATUSES: FundStatus[] = ['inbox', 'active', 'dormant', 'dead', 'discarded'];
export const APP_STATUSES: ApplicationStatus[] = ['scouting', 'preparing', 'submitted', 'shortlisted', 'awarded', 'declined', 'withdrawn'];
export const DEADLINE_TYPES: DeadlineType[] = ['LOI', 'full', 'check'];
export const ASSET_KINDS: AssetKind[] = ['bio', 'profile', 'logline', 'synopsis', 'treatment', 'budget', 'stills', 'trailer', 'other'];

export const ROUTE_LABELS: Record<Route, string> = {
  ARC4_ES: 'ARC4 (ES)',
  UK_ENTITY: 'UK entity',
  ANTIPODE_NO: 'Antipode (NO)',
  FISCAL_US: 'Fiscal US',
  PERSONAL: 'Personal',
};

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  GBP: '£', EUR: '€', USD: '$', NOK: 'kr ',
};

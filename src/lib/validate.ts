import type { RadarPack, AppState } from './types';
import {
  ROUTES, STAGES, CURRENCIES, FUND_KINDS, FUND_STATUSES,
  APP_STATUSES, DEADLINE_TYPES, ASSET_KINDS,
} from './types';

export class PackError extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(problems.join('\n'));
    this.problems = problems;
    this.name = 'PackError';
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
function str(x: unknown): x is string { return typeof x === 'string'; }
function num(x: unknown): x is number { return typeof x === 'number' && Number.isFinite(x); }

function checkFund(f: unknown, i: number, errs: string[]) {
  const at = `funds[${i}]`;
  if (!isObj(f)) { errs.push(`${at}: not an object`); return; }
  const name = str(f.name) ? f.name : `#${i}`;
  if (!str(f.id) || !f.id.trim()) errs.push(`${at} (${name}): missing id`);
  for (const k of ['name', 'org', 'geographyNote', 'strings', 'url', 'source'] as const) {
    if (!str(f[k])) errs.push(`${at} (${name}): "${k}" must be a string`);
  }
  if (!str(f.kind) || !(FUND_KINDS as string[]).includes(f.kind)) errs.push(`${at} (${name}): bad kind "${String(f.kind)}"`);
  if (!Array.isArray(f.routes) || f.routes.some((r) => !(ROUTES as string[]).includes(r as string))) errs.push(`${at} (${name}): bad routes`);
  if (!Array.isArray(f.stages) || f.stages.some((s) => !(STAGES as string[]).includes(s as string))) errs.push(`${at} (${name}): bad stages`);
  if (!str(f.currency) || !(CURRENCIES as string[]).includes(f.currency)) errs.push(`${at} (${name}): bad currency "${String(f.currency)}"`);
  if (f.amountMin !== undefined && !num(f.amountMin)) errs.push(`${at} (${name}): amountMin must be a number`);
  if (f.amountMax !== undefined && !num(f.amountMax)) errs.push(`${at} (${name}): amountMax must be a number`);
  if (!str(f.deadlineModel) || !['fixed', 'cyclical', 'rolling'].includes(f.deadlineModel)) errs.push(`${at} (${name}): bad deadlineModel`);
  if (f.typicalMonths !== undefined && (!Array.isArray(f.typicalMonths) || f.typicalMonths.some((m) => !num(m) || m < 1 || m > 12))) {
    errs.push(`${at} (${name}): typicalMonths must be month numbers 1-12`);
  }
  if (!Array.isArray(f.requirements) || f.requirements.some((r) => !str(r))) errs.push(`${at} (${name}): requirements must be strings`);
  if (!str(f.status) || !(FUND_STATUSES as string[]).includes(f.status)) errs.push(`${at} (${name}): bad status "${String(f.status)}"`);
  if (!Array.isArray(f.fit)) errs.push(`${at} (${name}): fit must be an array`);
  else f.fit.forEach((fe, j) => {
    if (!isObj(fe) || !str(fe.projectId) || ![1, 2, 3].includes(fe.score as number)) {
      errs.push(`${at} (${name}): fit[${j}] needs projectId and score 1-3`);
    }
  });
  if (f.notes !== undefined && !str(f.notes)) errs.push(`${at} (${name}): notes must be a string`);
}

function checkDeadline(d: unknown, i: number, fundIds: Set<string> | null, errs: string[]) {
  const at = `deadlines[${i}]`;
  if (!isObj(d)) { errs.push(`${at}: not an object`); return; }
  if (!str(d.id) || !d.id.trim()) errs.push(`${at}: missing id`);
  if (!str(d.fundId)) errs.push(`${at}: missing fundId`);
  else if (fundIds && !fundIds.has(d.fundId)) errs.push(`${at}: fundId "${d.fundId}" not in pack`);
  if (!str(d.date) || !ISO_DATE.test(d.date) || isNaN(Date.parse(d.date))) errs.push(`${at}: bad date "${String(d.date)}" (need YYYY-MM-DD)`);
  if (!str(d.type) || !(DEADLINE_TYPES as string[]).includes(d.type)) errs.push(`${at}: bad type "${String(d.type)}"`);
  if (!num(d.leadTimeWeeks) || d.leadTimeWeeks < 0) errs.push(`${at}: leadTimeWeeks must be a non-negative number`);
  if (d.projectId !== undefined && !str(d.projectId)) errs.push(`${at}: projectId must be a string`);
}

/** Validate a Radar Pack. Throws PackError with readable problems. */
export function validatePack(raw: unknown): RadarPack {
  const errs: string[] = [];
  if (!isObj(raw)) throw new PackError(['Not a JSON object — expected a Radar Pack.']);
  if (raw.packVersion !== 1) errs.push(`packVersion must be 1 (got ${JSON.stringify(raw.packVersion)})`);
  if (!str(raw.generatedAt) || isNaN(Date.parse(raw.generatedAt))) errs.push('generatedAt must be an ISO datetime');
  if (!str(raw.sweepNotes)) errs.push('sweepNotes must be a string');
  if (!Array.isArray(raw.funds)) errs.push('funds must be an array');
  if (!Array.isArray(raw.deadlines)) errs.push('deadlines must be an array');
  if (errs.length) throw new PackError(errs);

  const funds = raw.funds as unknown[];
  funds.forEach((f, i) => checkFund(f, i, errs));
  const ids = funds.filter(isObj).map((f) => f.id).filter(str);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) errs.push(`duplicate fund ids: ${[...new Set(dupes)].join(', ')}`);
  const fundIds = new Set(ids);
  (raw.deadlines as unknown[]).forEach((d, i) => checkDeadline(d, i, fundIds, errs));

  if (errs.length) throw new PackError(errs);
  return raw as unknown as RadarPack;
}

/** Validate a full state export. Throws PackError with readable problems. */
export function validateState(raw: unknown): AppState {
  const errs: string[] = [];
  if (!isObj(raw)) throw new PackError(['Not a JSON object — expected a Far state export.']);
  if (raw.stateVersion !== 1) errs.push(`stateVersion must be 1 (got ${JSON.stringify(raw.stateVersion)})`);
  for (const k of ['funds', 'deadlines', 'applications', 'projects', 'assets'] as const) {
    if (!Array.isArray(raw[k])) errs.push(`${k} must be an array`);
  }
  if (errs.length) throw new PackError(errs);

  (raw.funds as unknown[]).forEach((f, i) => checkFund(f, i, errs));
  (raw.deadlines as unknown[]).forEach((d, i) => checkDeadline(d, i, null, errs));
  (raw.applications as unknown[]).forEach((a, i) => {
    if (!isObj(a) || !str(a.id) || !str(a.fundId) || !str(a.projectId)) { errs.push(`applications[${i}]: needs id, fundId, projectId`); return; }
    if (!str(a.status) || !(APP_STATUSES as string[]).includes(a.status)) errs.push(`applications[${i}]: bad status`);
    if (!str(a.currency) || !(CURRENCIES as string[]).includes(a.currency)) errs.push(`applications[${i}]: bad currency`);
    if (!Array.isArray(a.materialsUsed)) errs.push(`applications[${i}]: materialsUsed must be an array`);
  });
  (raw.projects as unknown[]).forEach((p, i) => {
    if (!isObj(p) || !str(p.id) || !str(p.name)) { errs.push(`projects[${i}]: needs id and name`); return; }
    if (!str(p.stage) || !(STAGES as string[]).includes(p.stage)) errs.push(`projects[${i}]: bad stage`);
    if (!str(p.currency) || !(CURRENCIES as string[]).includes(p.currency)) errs.push(`projects[${i}]: bad currency`);
    if (!Array.isArray(p.routes)) errs.push(`projects[${i}]: routes must be an array`);
  });
  (raw.assets as unknown[]).forEach((a, i) => {
    if (!isObj(a) || !str(a.id) || !str(a.name)) { errs.push(`assets[${i}]: needs id and name`); return; }
    if (!str(a.kind) || !(ASSET_KINDS as string[]).includes(a.kind)) errs.push(`assets[${i}]: bad kind`);
    if (!str(a.updatedAt) || isNaN(Date.parse(a.updatedAt))) errs.push(`assets[${i}]: bad updatedAt`);
  });

  if (errs.length) throw new PackError(errs);
  return raw as unknown as AppState;
}

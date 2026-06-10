import type { Fund, DeadlineInstance, RadarPack } from './types';

/**
 * Pack import & merge rules (the contract):
 * - Match funds by id. New funds enter with status 'inbox'.
 * - Updates refresh factual fields but NEVER overwrite user-owned fields:
 *   fit, notes, and any status other than 'inbox'.
 * - Deadline changes are surfaced in a "what changed" report.
 * - Imports are idempotent: importing the same pack twice changes nothing.
 */

export interface FieldChange { field: string; before: unknown; after: unknown }
export interface MergeReport {
  newFunds: Fund[];
  updatedFunds: { fund: Fund; changes: FieldChange[] }[];
  unchangedFundCount: number;
  newDeadlines: DeadlineInstance[];
  changedDeadlines: { before: DeadlineInstance; after: DeadlineInstance }[];
  removedDeadlines: DeadlineInstance[]; // in store for a packed fund, absent from pack
  sweepNotes: string;
  generatedAt: string;
}

export interface MergeResult {
  funds: Fund[];        // full post-merge fund list
  deadlines: DeadlineInstance[]; // full post-merge deadline list
  report: MergeReport;
}

/** Factual fields refreshed from a pack. User-owned fields (status, fit, notes) excluded. */
const FACTUAL_FIELDS = [
  'name', 'org', 'kind', 'geographyNote', 'routes', 'stages',
  'amountMin', 'amountMax', 'currency', 'deadlineModel', 'typicalMonths',
  'strings', 'requirements', 'url', 'source',
] as const;

function eq(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

export function mergePack(
  existingFunds: Fund[],
  existingDeadlines: DeadlineInstance[],
  pack: RadarPack,
): MergeResult {
  const byId = new Map(existingFunds.map((f) => [f.id, f]));
  const outFunds: Fund[] = existingFunds.map((f) => ({ ...f }));
  const report: MergeReport = {
    newFunds: [], updatedFunds: [], unchangedFundCount: 0,
    newDeadlines: [], changedDeadlines: [], removedDeadlines: [],
    sweepNotes: pack.sweepNotes, generatedAt: pack.generatedAt,
  };

  for (const pf of pack.funds) {
    const existing = byId.get(pf.id);
    if (!existing) {
      // New funds enter as 'inbox' for triage — except funds the sweep found
      // dead/dormant, which would be noise in the triage queue (factual status).
      const initialStatus = pf.status === 'dead' || pf.status === 'dormant' ? pf.status : 'inbox';
      const fresh: Fund = { ...pf, status: initialStatus, fit: pf.fit ?? [], notes: pf.notes };
      outFunds.push(fresh);
      report.newFunds.push(fresh);
      continue;
    }
    const idx = outFunds.findIndex((f) => f.id === pf.id);
    const next = { ...outFunds[idx] };
    const changes: FieldChange[] = [];
    for (const field of FACTUAL_FIELDS) {
      const before = (existing as unknown as Record<string, unknown>)[field];
      const after = (pf as unknown as Record<string, unknown>)[field];
      if (!eq(before, after)) {
        changes.push({ field, before, after });
        (next as Record<string, unknown>)[field] = after;
      }
    }
    // User-owned: status survives unless still 'inbox' AND the pack marks the fund dead/dormant
    // (factual discovery, e.g. fund discontinued before user ever triaged it).
    if (existing.status === 'inbox' && pf.status && pf.status !== 'inbox' && !eq(existing.status, pf.status)) {
      if (pf.status === 'dead' || pf.status === 'dormant') {
        changes.push({ field: 'status', before: existing.status, after: pf.status });
        next.status = pf.status;
      }
    }
    if (changes.length) {
      outFunds[idx] = next;
      report.updatedFunds.push({ fund: next, changes });
    } else {
      report.unchangedFundCount += 1;
    }
  }

  // Deadlines: match by id. Pack owns deadline instances for funds it mentions.
  const packFundIds = new Set(pack.funds.map((f) => f.id));
  const existingById = new Map(existingDeadlines.map((d) => [d.id, d]));
  const packDeadlineIds = new Set(pack.deadlines.map((d) => d.id));
  const outDeadlines: DeadlineInstance[] = [];

  for (const ed of existingDeadlines) {
    if (packFundIds.has(ed.fundId) && !packDeadlineIds.has(ed.id)) {
      // pack covers this fund but no longer lists this instance → removed
      report.removedDeadlines.push(ed);
      continue;
    }
    outDeadlines.push({ ...ed });
  }
  for (const pd of pack.deadlines) {
    const existing = existingById.get(pd.id);
    if (!existing) {
      outDeadlines.push({ ...pd });
      report.newDeadlines.push(pd);
    } else if (!eq(existing, pd)) {
      const idx = outDeadlines.findIndex((d) => d.id === pd.id);
      outDeadlines[idx] = { ...pd };
      report.changedDeadlines.push({ before: existing, after: pd });
    }
  }

  return { funds: outFunds, deadlines: outDeadlines, report };
}

export function reportIsEmpty(r: MergeReport): boolean {
  return r.newFunds.length === 0 && r.updatedFunds.length === 0 &&
    r.newDeadlines.length === 0 && r.changedDeadlines.length === 0 &&
    r.removedDeadlines.length === 0;
}

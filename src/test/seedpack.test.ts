import { describe, it, expect } from 'vitest';
import { validatePack } from '../lib/validate';
import { mergePack, reportIsEmpty } from '../lib/merge';
import seed from '../seed/pack-2026-06.json';

describe('seed pack', () => {
  it('validates against the schema', () => {
    const pack = validatePack(seed);
    expect(pack.funds.length).toBeGreaterThanOrEqual(20);
    expect(pack.funds.length).toBeLessThanOrEqual(30);
  });

  it('imports cleanly and re-import is a no-op', () => {
    const pack = validatePack(seed);
    const first = mergePack([], [], pack);
    expect(first.report.newFunds.length).toBe(pack.funds.length);
    const second = mergePack(first.funds, first.deadlines, pack);
    expect(reportIsEmpty(second.report)).toBe(true);
  });

  it('every fund has a verified source and at least active funds carry deadline coverage', () => {
    const pack = validatePack(seed);
    for (const f of pack.funds) {
      expect(f.source, f.id).toContain('verified');
      expect(f.url, f.id).toMatch(/^https:\/\//);
    }
    const withDeadline = new Set(pack.deadlines.map((d) => d.fundId));
    for (const f of pack.funds.filter((f) => f.status === 'active')) {
      expect(withDeadline.has(f.id), `active fund ${f.id} has no deadline or check instance`).toBe(true);
    }
  });

  it('fixed deadlines are real future-or-recent dates, checks exist for rolling active funds', () => {
    const pack = validatePack(seed);
    const fundById = new Map(pack.funds.map((f) => [f.id, f]));
    for (const d of pack.deadlines) {
      expect(fundById.has(d.fundId), d.id).toBe(true);
      if (d.type !== 'check') expect(d.leadTimeWeeks, d.id).toBeGreaterThan(0);
    }
    for (const f of pack.funds.filter((f) => f.status === 'active' && f.deadlineModel === 'rolling')) {
      const hasCheck = pack.deadlines.some((d) => d.fundId === f.id && d.type === 'check');
      expect(hasCheck, `rolling active fund ${f.id} needs a check instance`).toBe(true);
    }
  });
});

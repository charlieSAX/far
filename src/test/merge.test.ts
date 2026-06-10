import { describe, it, expect } from 'vitest';
import { mergePack, reportIsEmpty } from '../lib/merge';
import { validatePack, PackError } from '../lib/validate';
import type { Fund, DeadlineInstance, RadarPack } from '../lib/types';

const fund = (id: string, over: Partial<Fund> = {}): Fund => ({
  id, name: id, org: 'Org', kind: 'film-fund', geographyNote: 'UK',
  routes: ['UK_ENTITY'], stages: ['post'], currency: 'GBP',
  deadlineModel: 'fixed', strings: '', requirements: ['treatment'],
  url: 'https://example.org', source: 'https://example.org', status: 'inbox', fit: [],
  ...over,
});

const deadline = (id: string, fundId: string, date: string, over: Partial<DeadlineInstance> = {}): DeadlineInstance => ({
  id, fundId, date, type: 'full', leadTimeWeeks: 6, ...over,
});

const pack = (funds: Fund[], deadlines: DeadlineInstance[] = [], over: Partial<RadarPack> = {}): RadarPack => ({
  packVersion: 1, generatedAt: '2026-06-10T12:00:00Z', sweepNotes: 'test', funds, deadlines, ...over,
});

describe('pack merge', () => {
  it('new funds enter as inbox', () => {
    const p = pack([fund('a', { status: 'active' })]);
    const { funds, report } = mergePack([], [], p);
    expect(funds).toHaveLength(1);
    expect(funds[0].status).toBe('inbox');
    expect(report.newFunds).toHaveLength(1);
  });

  it('new funds the sweep found dead/dormant skip the triage inbox', () => {
    const p = pack([fund('a', { status: 'dead' }), fund('b', { status: 'dormant' })]);
    const { funds } = mergePack([], [], p);
    expect(funds.find((f) => f.id === 'a')!.status).toBe('dead');
    expect(funds.find((f) => f.id === 'b')!.status).toBe('dormant');
  });

  it('is idempotent: importing the same pack twice changes nothing', () => {
    const p = pack([fund('a')], [deadline('a-1', 'a', '2026-06-30')]);
    const first = mergePack([], [], p);
    const second = mergePack(first.funds, first.deadlines, p);
    expect(reportIsEmpty(second.report)).toBe(true);
    expect(second.funds).toEqual(first.funds);
    expect(second.deadlines).toEqual(first.deadlines);
  });

  it('refreshes factual fields but never user-owned fields', () => {
    const existing = fund('a', {
      status: 'active',
      fit: [{ projectId: 'tqs', score: 3, note: 'mine' }],
      notes: 'my note',
      amountMax: 10000,
    });
    const incoming = fund('a', {
      status: 'inbox', fit: [{ projectId: 'tqs', score: 1 }], notes: 'sweep note', amountMax: 25000,
    });
    const { funds, report } = mergePack([existing], [], pack([incoming]));
    const merged = funds.find((f) => f.id === 'a')!;
    expect(merged.amountMax).toBe(25000);          // factual: refreshed
    expect(merged.status).toBe('active');           // user-owned: kept
    expect(merged.fit[0].note).toBe('mine');        // user-owned: kept
    expect(merged.notes).toBe('my note');           // user-owned: kept
    expect(report.updatedFunds).toHaveLength(1);
    expect(report.updatedFunds[0].changes.map((c) => c.field)).toEqual(['amountMax']);
  });

  it('lets a pack mark an untriaged inbox fund dead', () => {
    const existing = fund('a', { status: 'inbox' });
    const incoming = fund('a', { status: 'dead' });
    const { funds } = mergePack([existing], [], pack([incoming]));
    expect(funds[0].status).toBe('dead');
  });

  it('never resurrects a user-discarded fund', () => {
    const existing = fund('a', { status: 'discarded' });
    const incoming = fund('a', { status: 'active' });
    const { funds, report } = mergePack([existing], [], pack([incoming]));
    expect(funds[0].status).toBe('discarded');
    expect(reportIsEmpty(report)).toBe(true);
  });

  it('surfaces deadline changes and removals', () => {
    const d1 = deadline('a-1', 'a', '2026-06-30');
    const d2 = deadline('a-2', 'a', '2026-08-14');
    const start = mergePack([], [], pack([fund('a')], [d1, d2]));
    // next sweep: a-1 moved, a-2 dropped, a-3 added
    const next = pack([fund('a')], [deadline('a-1', 'a', '2026-07-15'), deadline('a-3', 'a', '2026-10-23')]);
    const { deadlines, report } = mergePack(start.funds, start.deadlines, next);
    expect(report.changedDeadlines).toHaveLength(1);
    expect(report.changedDeadlines[0].after.date).toBe('2026-07-15');
    expect(report.removedDeadlines.map((d) => d.id)).toEqual(['a-2']);
    expect(report.newDeadlines.map((d) => d.id)).toEqual(['a-3']);
    expect(deadlines.map((d) => d.id).sort()).toEqual(['a-1', 'a-3']);
  });

  it('leaves deadlines of funds not in the pack untouched', () => {
    const keep = deadline('b-1', 'b', '2026-09-01');
    const start = { funds: [fund('b')], deadlines: [keep] };
    const { deadlines, report } = mergePack(start.funds, start.deadlines, pack([fund('a')], [deadline('a-1', 'a', '2026-06-30')]));
    expect(deadlines.find((d) => d.id === 'b-1')).toEqual(keep);
    expect(report.removedDeadlines).toHaveLength(0);
  });
});

describe('pack validation', () => {
  it('accepts a valid pack', () => {
    const p = pack([fund('a')], [deadline('a-1', 'a', '2026-06-30')]);
    expect(() => validatePack(JSON.parse(JSON.stringify(p)))).not.toThrow();
  });

  it('rejects non-objects readably', () => {
    expect(() => validatePack('nope')).toThrow(PackError);
  });

  it('rejects wrong version, bad enums, bad dates, orphan deadlines, dupes', () => {
    const bad = {
      packVersion: 2, generatedAt: 'not-a-date', sweepNotes: 5,
      funds: 'x', deadlines: [],
    };
    expect(() => validatePack(bad)).toThrow(PackError);
    try { validatePack(bad); } catch (e) {
      const msgs = (e as PackError).problems.join(' ');
      expect(msgs).toContain('packVersion');
      expect(msgs).toContain('generatedAt');
    }
    const bad2 = pack(
      [fund('a', { currency: 'CAD' as never }), fund('a')],
      [deadline('d', 'ghost', '30/06/2026' as never)],
    );
    try { validatePack(JSON.parse(JSON.stringify(bad2))); expect.unreachable(); } catch (e) {
      const msgs = (e as PackError).problems.join(' ');
      expect(msgs).toContain('bad currency');
      expect(msgs).toContain('duplicate fund ids');
      expect(msgs).toContain('not in pack');
      expect(msgs).toContain('bad date');
    }
  });
});

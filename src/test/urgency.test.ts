import { describe, it, expect } from 'vitest';
import { urgencyOf, startByDate, parseISODate, daysUntil, compareByPressure, type Urgency } from '../lib/urgency';
import type { DeadlineInstance } from '../lib/types';

const dl = (date: string, leadTimeWeeks = 6, type: DeadlineInstance['type'] = 'full'): DeadlineInstance => ({
  id: 'd1', fundId: 'f1', date, type, leadTimeWeeks,
});

const T = (iso: string) => parseISODate(iso);

describe('urgency maths', () => {
  // Grierson-Percy: deadline 30 Jun 2026, lead time 6 weeks → startBy = 19 May 2026
  const gp = dl('2026-06-30', 6);

  it('computes startBy = date - leadTimeWeeks', () => {
    expect(startByDate(gp)).toBe(T('2026-05-19'));
  });

  it('is calm well before the approach window', () => {
    expect(urgencyOf(gp, T('2026-04-01'), false)).toBe('calm');
  });

  it('approaching within 14 days of startBy', () => {
    expect(urgencyOf(gp, T('2026-05-05'), false)).toBe('approaching'); // exactly 14 days out
    expect(urgencyOf(gp, T('2026-05-18'), false)).toBe('approaching');
    expect(urgencyOf(gp, T('2026-05-04'), false)).toBe('calm'); // 15 days out
  });

  it('start-now from startBy through the deadline', () => {
    expect(urgencyOf(gp, T('2026-05-19'), false)).toBe('start-now');
    expect(urgencyOf(gp, T('2026-06-10'), false)).toBe('start-now');
    expect(urgencyOf(gp, T('2026-06-30'), false)).toBe('start-now'); // deadline day still actionable
  });

  it('missed after the deadline without submission', () => {
    expect(urgencyOf(gp, T('2026-07-01'), false)).toBe('missed');
  });

  it('submitted applications becalm the deadline, including after the date', () => {
    expect(urgencyOf(gp, T('2026-06-10'), true)).toBe('calm');
    expect(urgencyOf(gp, T('2026-07-01'), true)).toBe('calm');
  });

  it('zero lead time means start-now only on deadline day', () => {
    const d = dl('2026-06-30', 0);
    expect(urgencyOf(d, T('2026-06-29'), false)).toBe('approaching');
    expect(urgencyOf(d, T('2026-06-30'), false)).toBe('start-now');
  });

  it('check instances become due, never missed', () => {
    const c = dl('2026-07-16', 0, 'check');
    expect(urgencyOf(c, T('2026-06-10'), false)).toBe('calm');
    expect(urgencyOf(c, T('2026-07-16'), false)).toBe('due');
    expect(urgencyOf(c, T('2026-09-01'), false)).toBe('due');
  });

  it('daysUntil counts calendar days', () => {
    expect(daysUntil('2026-06-15', T('2026-06-10'))).toBe(5);
    expect(daysUntil('2026-06-10', T('2026-06-10'))).toBe(0);
    expect(daysUntil('2026-06-09', T('2026-06-10'))).toBe(-1);
  });

  it('sorts by pressure then date', () => {
    const rows: { deadline: DeadlineInstance; urgency: Urgency }[] = [
      { deadline: dl('2026-09-01'), urgency: 'calm' },
      { deadline: dl('2026-06-15'), urgency: 'start-now' },
      { deadline: dl('2026-05-14'), urgency: 'missed' },
      { deadline: dl('2026-07-16', 0, 'check'), urgency: 'due' },
      { deadline: dl('2026-06-30'), urgency: 'start-now' },
      { deadline: dl('2026-08-14'), urgency: 'approaching' },
    ];
    const sorted = [...rows].sort(compareByPressure).map((r) => r.deadline.date);
    expect(sorted).toEqual(['2026-06-15', '2026-06-30', '2026-07-16', '2026-08-14', '2026-09-01', '2026-05-14']);
  });
});

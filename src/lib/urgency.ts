import type { DeadlineInstance, Application } from './types';

/**
 * Urgency logic:
 *   startBy = date − leadTimeWeeks
 *   - today past startBy and not submitted → 'start-now' (signal colour)
 *   - within 14 days of startBy → 'approaching' (muted signal)
 *   - otherwise → 'calm'
 *   - past deadline without submission → 'missed' (fold away, keep for record)
 *   - 'check' instances never go missed; past-date checks are 'due'.
 */
export type Urgency = 'start-now' | 'approaching' | 'calm' | 'missed' | 'due';

const DAY = 86_400_000;

/** Parse YYYY-MM-DD as UTC midnight. */
export function parseISODate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function startByDate(d: DeadlineInstance): number {
  return parseISODate(d.date) - d.leadTimeWeeks * 7 * DAY;
}

/** Days from `today` until the deadline date (negative = past). */
export function daysUntil(iso: string, today: number): number {
  return Math.round((parseISODate(iso) - atMidnightUTC(today)) / DAY);
}

export function atMidnightUTC(ts: number): number {
  const d = new Date(ts);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function isSubmittedStatus(s: Application['status']): boolean {
  return s === 'submitted' || s === 'shortlisted' || s === 'awarded' || s === 'declined';
}

/**
 * @param deadline the instance
 * @param today timestamp (any time of day; truncated to UTC midnight)
 * @param submitted whether a linked application is already submitted/decided
 */
export function urgencyOf(deadline: DeadlineInstance, today: number, submitted: boolean): Urgency {
  const t = atMidnightUTC(today);
  const due = parseISODate(deadline.date);

  if (deadline.type === 'check') {
    return t >= due ? 'due' : 'calm';
  }
  if (t > due) return submitted ? 'calm' : 'missed';
  if (submitted) return 'calm';

  const startBy = startByDate(deadline);
  if (t >= startBy) return 'start-now';
  if (startBy - t <= 14 * DAY) return 'approaching';
  return 'calm';
}

const URGENCY_RANK: Record<Urgency, number> = {
  'start-now': 0, due: 1, approaching: 2, calm: 3, missed: 4,
};

/** Sort by pressure: start-now, due checks, approaching, calm (each by date), missed last. */
export function compareByPressure(
  a: { deadline: DeadlineInstance; urgency: Urgency },
  b: { deadline: DeadlineInstance; urgency: Urgency },
): number {
  const r = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
  if (r !== 0) return r;
  return parseISODate(a.deadline.date) - parseISODate(b.deadline.date);
}

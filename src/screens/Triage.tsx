import { useState } from 'react';
import { useFunds, useProjects } from '../lib/hooks';
import { db, touch } from '../lib/db';
import { formatRange } from '../lib/format';
import { RouteChip, Empty } from '../components/ui';
import type { Fund, FitEntry } from '../lib/types';
import { navigate } from '../lib/router';

/**
 * Triage: fast, thumb-driven inbox.
 * Per fund: score fit for each project (1-3), or discard.
 * Saving fit marks the fund active and removes it from the inbox.
 */
export default function Triage() {
  const funds = useFunds();
  const projects = useProjects();
  const [scores, setScores] = useState<Record<string, number>>({});

  if (!funds || !projects) return null;
  const inbox = funds.filter((f) => f.status === 'inbox');

  if (inbox.length === 0) {
    return <Empty>Inbox zero. New funds appear here after a pack import.</Empty>;
  }

  const current = inbox[0];

  const keyFor = (projectId: string) => `${current.id}:${projectId}`;

  const setScore = (projectId: string, score: number) => {
    const k = keyFor(projectId);
    setScores((s) => ({ ...s, [k]: s[k] === score ? 0 : score }));
  };

  const commit = async (fund: Fund, discard: boolean) => {
    if (discard) {
      await db.funds.update(fund.id, { status: 'discarded' });
    } else {
      const seeded = new Map(fund.fit.map((fe) => [fe.projectId, fe]));
      const fit: FitEntry[] = [];
      for (const p of projects) {
        const chosen = scores[keyFor(p.id)];
        if (chosen && chosen > 0) {
          const prior = seeded.get(p.id);
          fit.push({ projectId: p.id, score: chosen as 1 | 2 | 3, note: prior?.note });
        }
      }
      await db.funds.update(fund.id, { fit: fit.length ? fit : fund.fit, status: 'active' });
    }
    setScores({});
    await touch();
  };

  return (
    <div className="flex min-h-[70vh] flex-col px-4 pt-3 pb-6">
      <p className="tnum mb-3 text-[12px] uppercase tracking-wide text-ink-3">{inbox.length} in inbox</p>

      <div className="flex-1 rounded-sm border border-rule bg-paper-raised p-4">
        <h2 className="text-[18px] font-bold leading-tight">{current.name}</h2>
        <p className="mt-0.5 text-[13px] text-ink-2">{current.org} · {current.kind}</p>
        <p className="tnum mt-1 text-[15px] font-medium">{formatRange(current.amountMin, current.amountMax, current.currency)}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {current.routes.map((r) => <RouteChip key={r} route={r} />)}
        </div>
        <p className="mt-3 text-[14px] leading-relaxed">{current.geographyNote}</p>
        {current.notes && <p className="mt-2 border-l-2 border-rule pl-2 text-[13px] text-ink-2">{current.notes}</p>}
        {current.fit.length > 0 && (
          <div className="mt-2 space-y-1">
            {current.fit.map((fe) => (
              <p key={fe.projectId} className="text-[13px] text-ink-2">
                <span className="font-medium uppercase text-[11px] tracking-wide">{fe.projectId}</span> sweep suggests {'●'.repeat(fe.score)}{fe.note ? ` — ${fe.note}` : ''}
              </p>
            ))}
          </div>
        )}
        <button onClick={() => navigate(`/funds/${encodeURIComponent(current.id)}`)} className="mt-3 text-[13px] underline text-ink-2">full record →</button>
      </div>

      {/* Thumb zone */}
      <div className="mt-4 space-y-3">
        {projects.map((p) => (
          <div key={p.id} className="flex items-center justify-between">
            <span className="text-[14px] font-medium">{p.name}</span>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((s) => (
                <button
                  key={s}
                  onClick={() => setScore(p.id, s)}
                  className={`h-11 w-11 rounded-sm border text-[15px] font-semibold ${
                    (scores[keyFor(p.id)] ?? 0) >= s ? 'border-ink bg-ink text-paper' : 'border-rule text-ink-3'
                  }`}
                  aria-label={`${p.name} fit ${s}`}
                >{s}</button>
              ))}
            </div>
          </div>
        ))}
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => commit(current, true)}
            className="h-12 flex-1 rounded-sm border border-rule text-[15px] font-semibold text-ink-2"
          >Discard</button>
          <button
            onClick={() => commit(current, false)}
            className="h-12 flex-1 rounded-sm bg-ink text-[15px] font-semibold text-paper"
          >Keep</button>
        </div>
      </div>
    </div>
  );
}

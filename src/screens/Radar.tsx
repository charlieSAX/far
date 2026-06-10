import { useMemo, useState } from 'react';
import { useFunds, useDeadlines, useApplications, useProjects } from '../lib/hooks';
import { urgencyOf, compareByPressure, isSubmittedStatus, daysUntil, type Urgency } from '../lib/urgency';
import { formatDate, formatRange, relativeDays } from '../lib/format';
import { ProjectChip, UrgencyMark, Empty, FilterButton, SectionHead } from '../components/ui';
import { ROUTES, ROUTE_LABELS, type Route } from '../lib/types';
import { navigate } from '../lib/router';

export default function Radar() {
  const funds = useFunds();
  const deadlines = useDeadlines();
  const applications = useApplications();
  const projects = useProjects();
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [routeFilter, setRouteFilter] = useState<Route | null>(null);
  const [showMissed, setShowMissed] = useState(false);

  const today = Date.now();

  const rows = useMemo(() => {
    if (!funds || !deadlines || !applications) return undefined;
    const fundById = new Map(funds.map((f) => [f.id, f]));
    return deadlines
      .map((deadline) => {
        const fund = fundById.get(deadline.fundId);
        if (!fund) return null;
        if (fund.status === 'dead' || fund.status === 'discarded') return null;
        const linkedApps = applications.filter((a) =>
          a.fundId === deadline.fundId && (!deadline.projectId || a.projectId === deadline.projectId));
        const submitted = linkedApps.some((a) => isSubmittedStatus(a.status));
        const urgency: Urgency = urgencyOf(deadline, today, submitted);
        return { deadline, fund, urgency, submitted };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .filter((r) => {
        if (!projectFilter) return true;
        if (r.deadline.projectId) return r.deadline.projectId === projectFilter;
        return r.fund.fit.some((f) => f.projectId === projectFilter);
      })
      .filter((r) => !routeFilter || r.fund.routes.includes(routeFilter))
      .sort(compareByPressure);
  }, [funds, deadlines, applications, projectFilter, routeFilter, today]);

  if (!rows || !projects) return null;

  const live = rows.filter((r) => r.urgency !== 'missed');
  const missed = rows.filter((r) => r.urgency === 'missed');
  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name;

  return (
    <div className="px-4 pt-3 pb-6">
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        <FilterButton selected={projectFilter === null} onClick={() => setProjectFilter(null)}>All projects</FilterButton>
        {projects.map((p) => (
          <FilterButton key={p.id} selected={projectFilter === p.id} onClick={() => setProjectFilter(projectFilter === p.id ? null : p.id)}>
            {p.name}
          </FilterButton>
        ))}
      </div>
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {ROUTES.map((r) => (
          <FilterButton key={r} selected={routeFilter === r} onClick={() => setRouteFilter(routeFilter === r ? null : r)}>
            {ROUTE_LABELS[r]}
          </FilterButton>
        ))}
      </div>

      {live.length === 0 && <Empty>Nothing on the radar. Import a pack, or breathe.</Empty>}

      <ul className="divide-y divide-rule border-y border-rule">
        {live.map(({ deadline, fund, urgency, submitted }) => {
          const days = daysUntil(deadline.date, today);
          return (
            <li key={deadline.id}>
              <button
                onClick={() => navigate(`/funds/${encodeURIComponent(fund.id)}`)}
                className={`block w-full px-1 py-2.5 text-left ${urgency === 'start-now' || urgency === 'due' ? 'bg-signal-wash/40' : ''}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-semibold">{fund.name}</span>
                  <span className="tnum shrink-0 text-[14px] font-medium">{formatDate(deadline.date)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-ink-2">
                    {deadline.projectId && <ProjectChip id={deadline.projectId} name={projectName(deadline.projectId)} />}
                    <span className="shrink-0 uppercase tracking-wide text-[11px] text-ink-3">{deadline.type}</span>
                    <span className="tnum truncate">{formatRange(fund.amountMin, fund.amountMax, fund.currency)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    {submitted
                      ? <span className="text-[12px] uppercase tracking-wide text-ink-3">submitted</span>
                      : urgency === 'calm'
                        ? <span className="tnum text-[12px] text-ink-3">{relativeDays(days)}</span>
                        : <UrgencyMark urgency={urgency} />}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {missed.length > 0 && (
        <div className="mt-8">
          <SectionHead
            right={
              <button className="text-[12px] text-ink-3 underline" onClick={() => setShowMissed(!showMissed)}>
                {showMissed ? 'fold away' : `show ${missed.length}`}
              </button>
            }
          >
            Missed
          </SectionHead>
          {showMissed && (
            <ul className="divide-y divide-rule">
              {missed.map(({ deadline, fund }) => (
                <li key={deadline.id} className="flex items-baseline justify-between px-1 py-2 text-ink-3">
                  <span className="truncate text-[14px]">{fund.name}</span>
                  <span className="tnum text-[13px]">{formatDate(deadline.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

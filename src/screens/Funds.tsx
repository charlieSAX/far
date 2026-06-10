import { useMemo, useState } from 'react';
import { useFunds, useProjects } from '../lib/hooks';
import { formatRange } from '../lib/format';
import { Empty, FilterButton } from '../components/ui';
import { ROUTES, ROUTE_LABELS, STAGES, FUND_KINDS, FUND_STATUSES, type Route, type Stage, type FundKind, type FundStatus } from '../lib/types';
import { navigate } from '../lib/router';

const STATUS_ORDER: Record<FundStatus, number> = { active: 0, inbox: 1, dormant: 2, dead: 3, discarded: 4 };

export default function Funds() {
  const funds = useFunds();
  const projects = useProjects();
  const [q, setQ] = useState('');
  const [project, setProject] = useState<string | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [kind, setKind] = useState<FundKind | null>(null);
  const [status, setStatus] = useState<FundStatus | null>(null);
  const [moreFilters, setMoreFilters] = useState(false);

  const list = useMemo(() => {
    if (!funds) return undefined;
    const needle = q.trim().toLowerCase();
    return funds
      .filter((f) => !needle || f.name.toLowerCase().includes(needle) || f.org.toLowerCase().includes(needle) || (f.notes ?? '').toLowerCase().includes(needle))
      .filter((f) => !project || f.fit.some((fe) => fe.projectId === project))
      .filter((f) => !route || f.routes.includes(route))
      .filter((f) => !stage || f.stages.includes(stage))
      .filter((f) => !kind || f.kind === kind)
      .filter((f) => !status || f.status === status)
      .sort((a, b) => {
        const s = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
        if (s !== 0) return s;
        const fa = Math.max(0, ...a.fit.map((x) => x.score));
        const fb = Math.max(0, ...b.fit.map((x) => x.score));
        if (fb !== fa) return fb - fa;
        return a.name.localeCompare(b.name);
      });
  }, [funds, q, project, route, stage, kind, status]);

  if (!list || !projects) return null;

  return (
    <div className="px-4 pt-3 pb-6">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search funds…"
        className="mb-3 w-full rounded-sm border border-rule bg-paper-raised px-3 py-2 text-[14px]"
        type="search"
      />
      <div className="mb-1.5 flex gap-1.5 overflow-x-auto pb-1">
        {projects.map((p) => (
          <FilterButton key={p.id} selected={project === p.id} onClick={() => setProject(project === p.id ? null : p.id)}>{p.name}</FilterButton>
        ))}
        {ROUTES.map((r) => (
          <FilterButton key={r} selected={route === r} onClick={() => setRoute(route === r ? null : r)}>{ROUTE_LABELS[r]}</FilterButton>
        ))}
      </div>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        <FilterButton selected={moreFilters} onClick={() => setMoreFilters(!moreFilters)}>more…</FilterButton>
        {moreFilters && STAGES.map((s) => (
          <FilterButton key={s} selected={stage === s} onClick={() => setStage(stage === s ? null : s)}>{s}</FilterButton>
        ))}
        {moreFilters && FUND_KINDS.map((k) => (
          <FilterButton key={k} selected={kind === k} onClick={() => setKind(kind === k ? null : k)}>{k}</FilterButton>
        ))}
        {moreFilters && FUND_STATUSES.map((s) => (
          <FilterButton key={s} selected={status === s} onClick={() => setStatus(status === s ? null : s)}>{s}</FilterButton>
        ))}
      </div>

      {list.length === 0 && <Empty>No funds match.</Empty>}

      <ul className="divide-y divide-rule border-y border-rule">
        {list.map((f) => (
          <li key={f.id}>
            <button onClick={() => navigate(`/funds/${encodeURIComponent(f.id)}`)} className="block w-full px-1 py-2.5 text-left">
              <div className="flex items-baseline justify-between gap-2">
                <span className={`truncate text-[15px] font-semibold ${f.status === 'dead' || f.status === 'discarded' ? 'text-ink-3 line-through decoration-rule' : ''}`}>{f.name}</span>
                <span className="tnum shrink-0 text-[13px] text-ink-2">{formatRange(f.amountMin, f.amountMax, f.currency)}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[12px] text-ink-3">
                <span className="truncate">{f.org} · {f.kind}</span>
                <span className="shrink-0 uppercase tracking-wide text-[11px]">
                  {f.status !== 'active' ? f.status : f.fit.length > 0 ? '●'.repeat(Math.max(...f.fit.map((x) => x.score))) : ''}
                </span>
              </div>
            </button>
          </li>
        ))}
      </ul>
      <p className="tnum mt-2 text-right text-[12px] text-ink-3">{list.length} funds</p>
    </div>
  );
}

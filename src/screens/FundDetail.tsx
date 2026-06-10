import { useState } from 'react';
import { useFunds, useDeadlines, useApplications, useProjects, useAssets } from '../lib/hooks';
import { db, touch } from '../lib/db';
import { formatDate, formatRange, monthNames } from '../lib/format';
import { checkRequirements, summary } from '../lib/requirements';
import { ProjectChip, RouteChip, SectionHead, Field, inputCls } from '../components/ui';
import { FUND_STATUSES, type FundStatus } from '../lib/types';
import { navigate } from '../lib/router';
import { newId } from '../lib/id';

export default function FundDetail({ fundId }: { fundId: string }) {
  const funds = useFunds();
  const deadlines = useDeadlines();
  const applications = useApplications();
  const projects = useProjects();
  const assets = useAssets();
  const [noteDraft, setNoteDraft] = useState<string | null>(null);

  if (!funds || !deadlines || !applications || !projects || !assets) return null;
  const fund = funds.find((f) => f.id === fundId);
  if (!fund) return <p className="p-6 text-ink-3">Fund not found.</p>;

  const fundDeadlines = deadlines.filter((d) => d.fundId === fund.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const fundApps = applications.filter((a) => a.fundId === fund.id);
  const projName = (id: string) => projects.find((p) => p.id === id)?.name ?? id;

  const setStatus = async (status: FundStatus) => {
    await db.funds.update(fund.id, { status });
    await touch();
  };

  const saveNotes = async () => {
    if (noteDraft === null) return;
    await db.funds.update(fund.id, { notes: noteDraft });
    setNoteDraft(null);
    await touch();
  };

  const startApplication = async (projectId: string) => {
    const id = newId('app');
    await db.applications.add({
      id, fundId: fund.id, projectId, status: 'scouting',
      currency: fund.currency, materialsUsed: [],
    });
    await touch();
    navigate('/pipeline');
  };

  return (
    <div className="px-4 pt-3 pb-10">
      <button onClick={() => history.back()} className="mb-2 text-[13px] text-ink-3">← back</button>
      <h1 className="text-[20px] font-bold leading-tight">{fund.name}</h1>
      <p className="mt-0.5 text-[13px] text-ink-2">{fund.org} · {fund.kind}</p>
      <p className="tnum mt-1 text-[15px] font-medium">{formatRange(fund.amountMin, fund.amountMax, fund.currency)}</p>

      {/* Routes — prominent */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {fund.routes.length > 0
          ? fund.routes.map((r) => <RouteChip key={r} route={r} />)
          : <span className="text-[12px] text-ink-3">No eligible route — relationship or restructure only.</span>}
      </div>

      <div className="mt-4 space-y-5">
        <section>
          <SectionHead>Status</SectionHead>
          <div className="flex flex-wrap gap-1.5">
            {FUND_STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`rounded-sm border px-2.5 py-1.5 text-[13px] font-medium ${
                  fund.status === s ? 'border-ink bg-ink text-paper' : 'border-rule text-ink-2'
                }`}
              >{s}</button>
            ))}
          </div>
        </section>

        <section>
          <SectionHead>Eligibility</SectionHead>
          <p className="text-[14px] leading-relaxed">{fund.geographyNote}</p>
          <p className="mt-1.5 text-[13px] text-ink-2">
            Stages: {fund.stages.length ? fund.stages.join(', ') : '—'}
            {' · '}
            {fund.deadlineModel === 'cyclical' && fund.typicalMonths?.length
              ? `cyclical, typically ${monthNames(fund.typicalMonths)}`
              : fund.deadlineModel}
          </p>
        </section>

        {fund.strings && (
          <section>
            <SectionHead>Strings</SectionHead>
            <p className="text-[14px] leading-relaxed">{fund.strings}</p>
          </section>
        )}

        <section>
          <SectionHead>Fit</SectionHead>
          {fund.fit.length === 0 && <p className="text-[13px] text-ink-3">Untriaged.</p>}
          <ul className="space-y-1.5">
            {fund.fit.map((fe) => (
              <li key={fe.projectId} className="flex items-start gap-2">
                <ProjectChip id={fe.projectId} name={projName(fe.projectId)} />
                <span className="text-[13px]">
                  <span className="font-semibold">{'●'.repeat(fe.score)}{'○'.repeat(3 - fe.score)}</span>
                  {fe.note && <span className="text-ink-2"> {fe.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionHead>Deadlines</SectionHead>
          {fundDeadlines.length === 0 && <p className="text-[13px] text-ink-3">None held.</p>}
          <ul className="divide-y divide-rule">
            {fundDeadlines.map((d) => (
              <li key={d.id} className="flex items-baseline justify-between py-1.5 text-[14px]">
                <span className="flex items-center gap-1.5">
                  <span className="uppercase tracking-wide text-[11px] text-ink-3">{d.type}</span>
                  {d.projectId && <ProjectChip id={d.projectId} name={projName(d.projectId)} />}
                </span>
                <span className="tnum">{formatDate(d.date)}{d.type !== 'check' && <span className="text-ink-3 text-[12px]"> · {d.leadTimeWeeks}w lead</span>}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Requirements checklist vs asset library */}
        {fund.requirements.length > 0 && (
          <section>
            <SectionHead>Requirements</SectionHead>
            {projects.filter((p) => fund.fit.some((fe) => fe.projectId === p.id) || fund.fit.length === 0).map((p) => {
              const checks = checkRequirements(fund.requirements, assets, p.id, p.name);
              const s = summary(checks);
              return (
                <div key={p.id} className="mb-3">
                  <p className="mb-1 text-[13px] font-medium">
                    {p.name}: you hold <span className="tnum font-semibold">{s.held} of {s.total}</span> required materials
                  </p>
                  <ul className="space-y-0.5">
                    {checks.map((c) => (
                      <li key={c.requirement} className="flex items-start gap-2 text-[13px]">
                        <span className={`mt-px ${!c.mappable ? 'text-ink-3' : c.held ? 'text-ok' : 'text-signal'}`}>
                          {!c.mappable ? '·' : c.held ? '✓' : '✗'}
                        </span>
                        <span className={c.mappable && !c.held ? 'text-ink' : 'text-ink-2'}>
                          {c.requirement}
                          {c.matched && <span className="text-ink-3"> — {c.matched.name}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        )}

        <section>
          <SectionHead>Applications</SectionHead>
          {fundApps.length > 0 && (
            <ul className="mb-2 divide-y divide-rule">
              {fundApps.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-1.5 text-[14px]">
                  <span className="flex items-center gap-1.5"><ProjectChip id={a.projectId} name={projName(a.projectId)} /> {a.status}</span>
                  <button className="text-[13px] underline text-ink-2" onClick={() => navigate('/pipeline')}>open</button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-1.5">
            {projects.map((p) => (
              fundApps.some((a) => a.projectId === p.id) ? null : (
                <button key={p.id} onClick={() => startApplication(p.id)} className="rounded-sm border border-rule px-2.5 py-1.5 text-[13px] font-medium text-ink-2">
                  + {p.name}
                </button>
              )
            ))}
          </div>
        </section>

        <section>
          <SectionHead>Notes</SectionHead>
          <textarea
            className={`${inputCls} min-h-24`}
            value={noteDraft ?? fund.notes ?? ''}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Yours. Sweeps never overwrite this."
          />
          {noteDraft !== null && noteDraft !== (fund.notes ?? '') && (
            <button onClick={saveNotes} className="mt-1.5 rounded-sm bg-ink px-3 py-1.5 text-[13px] font-medium text-paper">Save note</button>
          )}
        </section>

        <section className="space-y-1 text-[13px]">
          <SectionHead>Source</SectionHead>
          <a href={fund.url} target="_blank" rel="noreferrer" className="block truncate underline">{fund.url}</a>
          <p className="text-ink-3">{fund.source}</p>
        </section>

        <Field label="Geography / strings recap">
          <p className="text-[12px] text-ink-3">Verified by the monthly sweep. If something looks stale, re-run the sweep before relying on it.</p>
        </Field>
      </div>
    </div>
  );
}

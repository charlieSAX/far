import { useState } from 'react';
import { useApplications, useFunds, useProjects, useAssets } from '../lib/hooks';
import { db, touch } from '../lib/db';
import { formatAmount, formatDate } from '../lib/format';
import { ProjectChip, Empty, FilterButton, Field, inputCls } from '../components/ui';
import { APP_STATUSES, CURRENCIES, type Application, type ApplicationStatus, type Currency } from '../lib/types';
import { assetIsHeld } from '../lib/requirements';

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  scouting: 'Scouting', preparing: 'Preparing', submitted: 'Submitted',
  shortlisted: 'Shortlisted', awarded: 'Awarded', declined: 'Declined', withdrawn: 'Withdrawn',
};

export default function Pipeline() {
  const applications = useApplications();
  const funds = useFunds();
  const projects = useProjects();
  const assets = useAssets();
  const [project, setProject] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  if (!applications || !funds || !projects || !assets) return null;

  const fundName = (id: string) => funds.find((f) => f.id === id)?.name ?? id;
  const projName = (id: string) => projects.find((p) => p.id === id)?.name;
  const list = applications.filter((a) => !project || a.projectId === project);
  const editingApp = editing ? applications.find((a) => a.id === editing) : null;

  return (
    <div className="px-4 pt-3 pb-6">
      <div className="mb-4 flex gap-1.5">
        <FilterButton selected={project === null} onClick={() => setProject(null)}>All</FilterButton>
        {projects.map((p) => (
          <FilterButton key={p.id} selected={project === p.id} onClick={() => setProject(project === p.id ? null : p.id)}>{p.name}</FilterButton>
        ))}
      </div>

      {list.length === 0 && <Empty>No applications yet. Start one from a fund record.</Empty>}

      {APP_STATUSES.map((status) => {
        const col = list.filter((a) => a.status === status);
        if (col.length === 0) return null;
        return (
          <section key={status} className="mb-5">
            <h2 className="mb-1.5 flex items-baseline justify-between border-b border-rule pb-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">
              {STATUS_LABELS[status]} <span className="tnum">{col.length}</span>
            </h2>
            <ul className="space-y-1.5">
              {col.map((a) => (
                <li key={a.id}>
                  <button
                    onClick={() => setEditing(a.id)}
                    className="block w-full rounded-sm border border-rule bg-paper-raised px-3 py-2 text-left"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[14px] font-semibold">{fundName(a.fundId)}</span>
                      {a.asked !== undefined && <span className="tnum shrink-0 text-[13px]">{formatAmount(a.awarded ?? a.asked, a.currency)}{a.awarded !== undefined ? ' awarded' : ' asked'}</span>}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[12px] text-ink-3">
                      <ProjectChip id={a.projectId} name={projName(a.projectId)} />
                      <span className="tnum">
                        {a.submittedOn ? `submitted ${formatDate(a.submittedOn)}` : a.decisionDue ? `decision ${formatDate(a.decisionDue)}` : ''}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {editingApp && (
        <ApplicationEditor
          app={editingApp}
          fundName={fundName(editingApp.fundId)}
          assets={assets.filter(assetIsHeld)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function ApplicationEditor({ app, fundName, assets, onClose }: {
  app: Application; fundName: string;
  assets: { id: string; name: string }[];
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Application>({ ...app });

  const save = async () => {
    await db.applications.put(draft);
    await touch();
    onClose();
  };
  const remove = async () => {
    await db.applications.delete(app.id);
    await touch();
    onClose();
  };

  const set = <K extends keyof Application>(k: K, v: Application[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const toggleMaterial = (id: string) => {
    set('materialsUsed', draft.materialsUsed.includes(id)
      ? draft.materialsUsed.filter((m) => m !== id)
      : [...draft.materialsUsed, id]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-ink/30" onClick={onClose}>
      <div
        className="max-h-[88vh] w-full overflow-y-auto rounded-t-md bg-paper p-4 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[16px] font-bold">{fundName}</h2>
          <button onClick={onClose} className="text-[13px] text-ink-3">close</button>
        </div>

        <div className="space-y-3">
          <Field label="Status">
            <div className="flex flex-wrap gap-1.5">
              {APP_STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => set('status', s)}
                  className={`rounded-sm border px-2.5 py-1.5 text-[13px] font-medium ${draft.status === s ? 'border-ink bg-ink text-paper' : 'border-rule text-ink-2'}`}
                >{STATUS_LABELS[s]}</button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-3 gap-2">
            <Field label="Asked">
              <input className={`${inputCls} tnum`} inputMode="numeric" value={draft.asked ?? ''}
                onChange={(e) => set('asked', e.target.value ? Number(e.target.value) : undefined)} />
            </Field>
            <Field label="Awarded">
              <input className={`${inputCls} tnum`} inputMode="numeric" value={draft.awarded ?? ''}
                onChange={(e) => set('awarded', e.target.value ? Number(e.target.value) : undefined)} />
            </Field>
            <Field label="Currency">
              <select className={inputCls} value={draft.currency} onChange={(e) => set('currency', e.target.value as Currency)}>
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Submitted on">
              <input type="date" className={`${inputCls} tnum`} value={draft.submittedOn ?? ''}
                onChange={(e) => set('submittedOn', e.target.value || undefined)} />
            </Field>
            <Field label="Decision due">
              <input type="date" className={`${inputCls} tnum`} value={draft.decisionDue ?? ''}
                onChange={(e) => set('decisionDue', e.target.value || undefined)} />
            </Field>
          </div>

          <Field label="Materials used">
            <div className="flex flex-wrap gap-1.5">
              {assets.map((a) => (
                <button
                  key={a.id}
                  onClick={() => toggleMaterial(a.id)}
                  className={`rounded-sm border px-2 py-1 text-[12px] ${draft.materialsUsed.includes(a.id) ? 'border-ink bg-ink text-paper' : 'border-rule text-ink-2'}`}
                >{a.name}</button>
              ))}
              {assets.length === 0 && <span className="text-[12px] text-ink-3">No held assets yet.</span>}
            </div>
          </Field>

          <Field label="Learnings (reusable next time)">
            <textarea className={`${inputCls} min-h-20`} value={draft.learnings ?? ''}
              onChange={(e) => set('learnings', e.target.value || undefined)} />
          </Field>

          <div className="flex gap-2 pt-1">
            <button onClick={remove} className="rounded-sm border border-rule px-3 py-2 text-[13px] text-ink-3">Delete</button>
            <button onClick={save} className="flex-1 rounded-sm bg-ink px-3 py-2 text-[14px] font-semibold text-paper">Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}

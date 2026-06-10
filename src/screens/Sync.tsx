import { useRef, useState } from 'react';
import { useMetaValue } from '../lib/hooks';
import { exportState, importState, loadAll, applyMerge, setMeta } from '../lib/db';
import { validatePack, validateState, PackError } from '../lib/validate';
import { mergePack, reportIsEmpty, type MergeReport } from '../lib/merge';
import { formatDateTime } from '../lib/format';
import { SectionHead, Field, inputCls } from '../components/ui';
import seedPack from '../seed/pack-2026-06.json';

export default function Sync() {
  const lastExportAt = useMetaValue('lastExportAt');
  const lastImportAt = useMetaValue('lastImportAt');
  const lastChangeAt = useMetaValue('lastChangeAt');
  const [pasted, setPasted] = useState('');
  const [report, setReport] = useState<MergeReport | null>(null);
  const [error, setError] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stateFileRef = useRef<HTMLInputElement>(null);

  const dirty = lastChangeAt && (!lastExportAt || lastChangeAt > lastExportAt);

  const runImport = async (text: string) => {
    setError(null); setReport(null); setNotice(null);
    let raw: unknown;
    try { raw = JSON.parse(text); } catch {
      setError(['Not valid JSON. Paste the whole pack, including the outer braces.']);
      return;
    }
    // State export or radar pack?
    if (typeof raw === 'object' && raw !== null && 'stateVersion' in (raw as object)) {
      try {
        const state = validateState(raw);
        await importState(state);
        setNotice('Full state restored.');
      } catch (e) {
        setError(e instanceof PackError ? e.problems : [String(e)]);
      }
      return;
    }
    try {
      const pack = validatePack(raw);
      const { funds, deadlines } = await loadAll();
      const result = mergePack(funds, deadlines, pack);
      await applyMerge(result.funds, result.deadlines);
      await setMeta('lastImportAt', new Date().toISOString());
      setReport(result.report);
      setPasted('');
    } catch (e) {
      setError(e instanceof PackError ? e.problems : [String(e)]);
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    runImport(await f.text());
  };

  const doExport = async () => {
    const state = await exportState();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'far-state.json';
    a.click();
    URL.revokeObjectURL(url);
    await setMeta('lastExportAt', new Date().toISOString());
    setNotice('Exported. Save it to Obsidian/Funding/far-state.json so grant-writing sessions can read pipeline state.');
  };

  return (
    <div className="px-4 pt-3 pb-10 space-y-6">
      <section>
        <SectionHead>Export</SectionHead>
        <p className="mb-1 text-[13px] text-ink-2">
          Last export: <span className="tnum font-medium">{lastExportAt ? formatDateTime(lastExportAt) : 'never'}</span>
        </p>
        {dirty && (
          <p className="mb-2 text-[13px] font-medium text-signal">State has changed since the last export. Losing the phone loses the difference.</p>
        )}
        <button onClick={doExport} className="rounded-sm bg-ink px-4 py-2.5 text-[14px] font-semibold text-paper">Export full state (JSON)</button>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
          Convention: save the file to <span className="font-medium">Obsidian/Funding/far-state.json</span>.
          Monthly sweep packs live in <span className="font-medium">Obsidian/Funding/packs/</span>.
        </p>
      </section>

      <section>
        <SectionHead>Import a Radar Pack</SectionHead>
        <p className="mb-2 text-[13px] text-ink-2">
          Last import: <span className="tnum font-medium">{lastImportAt ? formatDateTime(lastImportAt) : 'never'}</span>
        </p>
        <Field label="Paste pack JSON">
          <textarea
            className={`${inputCls} tnum min-h-28 font-mono text-[12px]`}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder='{"packVersion": 1, …}'
          />
        </Field>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            onClick={() => pasted.trim() && runImport(pasted)}
            className="rounded-sm bg-ink px-4 py-2.5 text-[14px] font-semibold text-paper disabled:opacity-40"
            disabled={!pasted.trim()}
          >Import pasted</button>
          <button onClick={() => fileRef.current?.click()} className="rounded-sm border border-rule px-4 py-2.5 text-[14px] font-medium text-ink-2">Import file…</button>
          <button onClick={() => runImport(JSON.stringify(seedPack))} className="rounded-sm border border-rule px-4 py-2.5 text-[14px] font-medium text-ink-2">Load bundled seed pack</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </section>

      <section>
        <SectionHead>Restore full state</SectionHead>
        <p className="mb-2 text-[12px] text-ink-3">Replaces everything on this device with a previous far-state.json export.</p>
        <button onClick={() => stateFileRef.current?.click()} className="rounded-sm border border-rule px-4 py-2.5 text-[14px] font-medium text-ink-2">Restore from file…</button>
        <input ref={stateFileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </section>

      {notice && <p className="rounded-sm border border-rule bg-paper-raised p-3 text-[13px]">{notice}</p>}

      {error && (
        <div className="rounded-sm border border-signal bg-signal-wash p-3">
          <p className="mb-1 text-[13px] font-semibold text-signal">Import rejected</p>
          <ul className="space-y-0.5 text-[12px] text-ink">
            {error.slice(0, 12).map((p, i) => <li key={i}>{p}</li>)}
            {error.length > 12 && <li>…and {error.length - 12} more.</li>}
          </ul>
        </div>
      )}

      {report && <WhatChanged report={report} onDismiss={() => setReport(null)} />}
    </div>
  );
}

function WhatChanged({ report, onDismiss }: { report: MergeReport; onDismiss: () => void }) {
  return (
    <div className="rounded-sm border border-rule bg-paper-raised p-3">
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-[14px] font-bold">What changed</h3>
        <button onClick={onDismiss} className="text-[13px] text-ink-3">dismiss</button>
      </div>
      {reportIsEmpty(report) ? (
        <p className="text-[13px] text-ink-2">Nothing. This pack is already fully applied.</p>
      ) : (
        <div className="space-y-2 text-[13px]">
          {report.sweepNotes && <p className="border-l-2 border-rule pl-2 text-ink-2">{report.sweepNotes}</p>}
          {report.newFunds.length > 0 && (
            <p><span className="tnum font-semibold">{report.newFunds.length}</span> new funds → triage inbox: {report.newFunds.filter((f) => f.status === 'inbox').map((f) => f.name).join(', ') || '—'}
            {report.newFunds.some((f) => f.status !== 'inbox') && <span className="text-ink-3"> (plus {report.newFunds.filter((f) => f.status !== 'inbox').length} arrived dead/dormant)</span>}</p>
          )}
          {report.updatedFunds.length > 0 && (
            <div>
              <p className="font-semibold">Updated funds</p>
              <ul className="mt-0.5 space-y-0.5">
                {report.updatedFunds.map(({ fund, changes }) => (
                  <li key={fund.id}>{fund.name}: <span className="text-ink-2">{changes.map((c) => c.field).join(', ')}</span></li>
                ))}
              </ul>
            </div>
          )}
          {report.newDeadlines.length > 0 && <p><span className="tnum font-semibold">{report.newDeadlines.length}</span> new deadline{report.newDeadlines.length === 1 ? '' : 's'}.</p>}
          {report.changedDeadlines.length > 0 && (
            <div>
              <p className="font-semibold text-signal">Deadlines moved</p>
              <ul className="mt-0.5 space-y-0.5">
                {report.changedDeadlines.map(({ before, after }) => (
                  <li key={after.id} className="tnum">{after.fundId}: {before.date} → {after.date}</li>
                ))}
              </ul>
            </div>
          )}
          {report.removedDeadlines.length > 0 && (
            <p className="text-ink-2"><span className="tnum font-semibold">{report.removedDeadlines.length}</span> deadline{report.removedDeadlines.length === 1 ? '' : 's'} withdrawn by the sweep.</p>
          )}
          <p className="tnum text-[12px] text-ink-3">{report.unchangedFundCount} funds unchanged.</p>
        </div>
      )}
    </div>
  );
}

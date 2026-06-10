import { useState } from 'react';
import { useAssets } from '../lib/hooks';
import { db, touch } from '../lib/db';
import { isStale } from '../lib/format';
import { Empty, Field, inputCls } from '../components/ui';
import { ASSET_KINDS, type Asset, type AssetKind } from '../lib/types';
import { newId } from '../lib/id';

export default function Assets() {
  const assets = useAssets();
  const [editing, setEditing] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (!assets) return null;
  const now = Date.now();
  const sorted = [...assets].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  const editingAsset = editing ? assets.find((a) => a.id === editing) : null;

  const copy = async (a: Asset) => {
    if (!a.body) return;
    try {
      await navigator.clipboard.writeText(a.body);
    } catch {
      // iOS Safari fallback
      const ta = document.createElement('textarea');
      ta.value = a.body;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(a.id);
    setTimeout(() => setCopied((c) => (c === a.id ? null : c)), 1500);
  };

  return (
    <div className="px-4 pt-3 pb-6">
      {sorted.length === 0 && <Empty>No assets yet.</Empty>}
      <ul className="divide-y divide-rule border-y border-rule">
        {sorted.map((a) => {
          const stale = isStale(a.updatedAt, now);
          const empty = !a.body?.trim() && !a.vaultPath?.trim();
          return (
            <li key={a.id} className="flex items-center gap-2 px-1 py-2.5">
              <button onClick={() => setEditing(a.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[14px] font-medium">
                  {a.name}
                  {stale && <span className="ml-1.5 text-[11px] font-semibold uppercase tracking-wide text-signal">stale</span>}
                  {empty && <span className="ml-1.5 text-[11px] uppercase tracking-wide text-ink-3">empty</span>}
                </span>
                <span className="block truncate text-[12px] text-ink-3">
                  {a.kind}{a.vaultPath ? ` · vault: ${a.vaultPath}` : ''}
                </span>
              </button>
              {a.body?.trim() && (
                <button
                  onClick={() => copy(a)}
                  className={`shrink-0 rounded-sm border px-2.5 py-1.5 text-[12px] font-medium ${copied === a.id ? 'border-ok text-ok' : 'border-rule text-ink-2'}`}
                >{copied === a.id ? 'copied' : 'copy'}</button>
              )}
            </li>
          );
        })}
      </ul>
      <button onClick={() => setAdding(true)} className="mt-3 rounded-sm border border-rule px-3 py-2 text-[13px] font-medium text-ink-2">+ New asset</button>

      {(editingAsset || adding) && (
        <AssetEditor
          asset={editingAsset ?? undefined}
          onClose={() => { setEditing(null); setAdding(false); }}
        />
      )}
    </div>
  );
}

function AssetEditor({ asset, onClose }: { asset?: Asset; onClose: () => void }) {
  const [draft, setDraft] = useState<Asset>(asset ?? {
    id: newId('asset'), name: '', kind: 'other', body: '', updatedAt: new Date().toISOString(),
  });

  const save = async () => {
    if (!draft.name.trim()) return;
    await db.assets.put({ ...draft, updatedAt: new Date().toISOString() });
    await touch();
    onClose();
  };
  const remove = async () => {
    if (asset) { await db.assets.delete(asset.id); await touch(); }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-ink/30" onClick={onClose}>
      <div className="max-h-[88vh] w-full overflow-y-auto rounded-t-md bg-paper p-4 pb-safe" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[16px] font-bold">{asset ? 'Edit asset' : 'New asset'}</h2>
          <button onClick={onClose} className="text-[13px] text-ink-3">close</button>
        </div>
        <div className="space-y-3">
          <Field label="Name">
            <input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field label="Kind">
            <select className={inputCls} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as AssetKind })}>
              {ASSET_KINDS.map((k) => <option key={k}>{k}</option>)}
            </select>
          </Field>
          <Field label="Boilerplate text (copy-to-clipboard)">
            <textarea className={`${inputCls} min-h-32`} value={draft.body ?? ''} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </Field>
          <Field label="Vault path (for heavyweight assets in Obsidian)">
            <input className={inputCls} value={draft.vaultPath ?? ''} placeholder="Funding/assets/…"
              onChange={(e) => setDraft({ ...draft, vaultPath: e.target.value || undefined })} />
          </Field>
          <div className="flex gap-2 pt-1">
            {asset && <button onClick={remove} className="rounded-sm border border-rule px-3 py-2 text-[13px] text-ink-3">Delete</button>}
            <button onClick={save} className="flex-1 rounded-sm bg-ink px-3 py-2 text-[14px] font-semibold text-paper">Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}

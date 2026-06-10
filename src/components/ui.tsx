import type { ReactNode } from 'react';
import type { Route as RouteTag, Urgency } from './types-ui';
import { ROUTE_LABELS } from '../lib/types';

export function ProjectChip({ id, name }: { id: string; name?: string }) {
  const label = name ?? (id === 'tqs' ? 'TQS' : id === 'reckoning' ? 'Reckoning' : id);
  const short = id === 'tqs' ? 'TQS' : label.length > 12 ? label.slice(0, 12) : label;
  return (
    <span className="inline-flex items-center rounded-sm border border-rule bg-paper-sunken px-1.5 py-px text-[11px] font-medium uppercase tracking-wide text-ink-2">
      {short}
    </span>
  );
}

export function RouteChip({ route, active = true }: { route: RouteTag; active?: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-sm border px-1.5 py-px text-[11px] font-medium tracking-wide ${
      active ? 'border-ink/30 text-ink' : 'border-rule text-ink-3'
    }`}>
      {ROUTE_LABELS[route]}
    </span>
  );
}

export function UrgencyMark({ urgency }: { urgency: Urgency }) {
  if (urgency === 'start-now') {
    return <span className="inline-flex items-center gap-1.5 text-signal font-semibold text-[12px] uppercase tracking-wide"><Dot className="bg-signal" /> start now</span>;
  }
  if (urgency === 'due') {
    return <span className="inline-flex items-center gap-1.5 text-signal font-medium text-[12px] uppercase tracking-wide"><Dot className="bg-signal" /> check due</span>;
  }
  if (urgency === 'approaching') {
    return <span className="inline-flex items-center gap-1.5 text-signal-muted font-medium text-[12px] uppercase tracking-wide"><Dot className="bg-signal-muted" /> approaching</span>;
  }
  if (urgency === 'missed') {
    return <span className="inline-flex items-center gap-1.5 text-ink-3 text-[12px] uppercase tracking-wide">missed</span>;
  }
  return null;
}

function Dot({ className }: { className: string }) {
  return <span className={`inline-block h-1.5 w-1.5 rounded-full ${className}`} />;
}

export function SectionHead({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between border-b border-rule pb-1.5 mb-2">
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">{children}</h2>
      {right}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-[14px] text-ink-3">{children}</p>;
}

export function FilterButton({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-sm border px-2 py-1 text-[12px] font-medium transition-colors ${
        selected ? 'border-ink bg-ink text-paper' : 'border-rule bg-paper text-ink-2'
      }`}
    >
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink-3">{label}</span>
      {children}
    </label>
  );
}

export const inputCls = 'w-full rounded-sm border border-rule bg-paper-raised px-2 py-1.5 text-[14px]';

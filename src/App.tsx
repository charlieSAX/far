import { useEffect, useState } from 'react';
import { useRoute, navigate } from './lib/router';
import { useFunds } from './lib/hooks';
import { bootstrapIfEmpty } from './seed/bootstrap';
import Radar from './screens/Radar';
import Funds from './screens/Funds';
import FundDetail from './screens/FundDetail';
import Triage from './screens/Triage';
import Pipeline from './screens/Pipeline';
import Assets from './screens/Assets';
import Sync from './screens/Sync';

const TABS = [
  { to: '/radar', name: 'radar' as const, label: 'Radar' },
  { to: '/funds', name: 'funds' as const, label: 'Funds' },
  { to: '/triage', name: 'triage' as const, label: 'Triage' },
  { to: '/pipeline', name: 'pipeline' as const, label: 'Pipeline' },
  { to: '/assets', name: 'assets' as const, label: 'Assets' },
  { to: '/sync', name: 'sync' as const, label: 'Sync' },
];

const TITLES: Record<string, string> = {
  radar: 'Radar', funds: 'Funds', fund: 'Fund', triage: 'Triage',
  pipeline: 'Pipeline', assets: 'Assets', sync: 'Import / Export',
};

export default function App() {
  const [route] = useRoute();
  const [ready, setReady] = useState(false);
  const funds = useFunds();

  useEffect(() => {
    bootstrapIfEmpty().finally(() => setReady(true));
  }, []);

  if (!ready) return null;

  const inboxCount = funds?.filter((f) => f.status === 'inbox').length ?? 0;
  const activeTab = route.name === 'fund' ? 'funds' : route.name;

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <header className="pt-safe sticky top-0 z-40 border-b border-rule bg-paper/95 backdrop-blur-sm">
        <div className="flex items-baseline justify-between px-4 py-2.5">
          <button onClick={() => navigate('/radar')} className="text-[15px] font-bold tracking-tight">Far</button>
          <span className="text-[13px] font-medium text-ink-2">{TITLES[route.name]}</span>
        </div>
      </header>

      <main className="flex-1">
        {route.name === 'radar' && <Radar />}
        {route.name === 'funds' && <Funds />}
        {route.name === 'fund' && route.param && <FundDetail fundId={route.param} />}
        {route.name === 'triage' && <Triage />}
        {route.name === 'pipeline' && <Pipeline />}
        {route.name === 'assets' && <Assets />}
        {route.name === 'sync' && <Sync />}
      </main>

      <nav className="pb-safe sticky bottom-0 z-40 border-t border-rule bg-paper/95 backdrop-blur-sm">
        <div className="grid grid-cols-6">
          {TABS.map((t) => (
            <button
              key={t.name}
              onClick={() => navigate(t.to)}
              className={`relative py-3 text-[10px] font-semibold uppercase ${activeTab === t.name ? 'text-ink' : 'text-ink-3'}`}
            >
              {t.label}
              {t.name === 'triage' && inboxCount > 0 && (
                <span className="tnum absolute right-1/2 top-1 translate-x-4 rounded-full bg-signal px-1 text-[10px] font-bold leading-[14px] text-paper">
                  {inboxCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

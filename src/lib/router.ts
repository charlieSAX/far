import { useEffect, useState, useCallback } from 'react';

export type RouteName = 'radar' | 'funds' | 'fund' | 'triage' | 'pipeline' | 'assets' | 'sync';
export interface Route { name: RouteName; param?: string }

function parseHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [head, param] = h.split('/');
  switch (head) {
    case 'funds': return param ? { name: 'fund', param: decodeURIComponent(param) } : { name: 'funds' };
    case 'triage': return { name: 'triage' };
    case 'pipeline': return { name: 'pipeline' };
    case 'assets': return { name: 'assets' };
    case 'sync': return { name: 'sync' };
    default: return { name: 'radar' };
  }
}

export function navigate(to: string) {
  window.location.hash = to.startsWith('/') ? `#${to}` : `#/${to}`;
}

export function useRoute(): [Route, (to: string) => void] {
  const [route, setRoute] = useState<Route>(parseHash);
  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const nav = useCallback((to: string) => navigate(to), []);
  return [route, nav];
}

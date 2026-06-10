import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Fund, DeadlineInstance, Application, Project, Asset } from './types';

export function useFunds(): Fund[] | undefined {
  return useLiveQuery(() => db.funds.toArray(), []);
}
export function useDeadlines(): DeadlineInstance[] | undefined {
  return useLiveQuery(() => db.deadlines.toArray(), []);
}
export function useApplications(): Application[] | undefined {
  return useLiveQuery(() => db.applications.toArray(), []);
}
export function useProjects(): Project[] | undefined {
  return useLiveQuery(() => db.projects.toArray(), []);
}
export function useAssets(): Asset[] | undefined {
  return useLiveQuery(() => db.assets.toArray(), []);
}
export function useMetaValue(key: string): string | undefined {
  return useLiveQuery(async () => (await db.meta.get(key))?.value, [key]);
}

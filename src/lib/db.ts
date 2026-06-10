import Dexie, { type Table } from 'dexie';
import type { Fund, DeadlineInstance, Application, Project, Asset, AppState } from './types';

interface MetaRow { key: string; value: string }

export class FarDB extends Dexie {
  funds!: Table<Fund, string>;
  deadlines!: Table<DeadlineInstance, string>;
  applications!: Table<Application, string>;
  projects!: Table<Project, string>;
  assets!: Table<Asset, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super('far');
    this.version(1).stores({
      funds: 'id, status, kind',
      deadlines: 'id, fundId, date',
      applications: 'id, fundId, projectId, status',
      projects: 'id',
      assets: 'id, kind',
      meta: 'key',
    });
  }
}

export const db = new FarDB();

export async function getMeta(key: string): Promise<string | undefined> {
  return (await db.meta.get(key))?.value;
}
export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value });
}

/** Mark state dirty (changed since last export). */
export async function touch(): Promise<void> {
  await setMeta('lastChangeAt', new Date().toISOString());
}

export async function loadAll() {
  const [funds, deadlines, applications, projects, assets] = await Promise.all([
    db.funds.toArray(), db.deadlines.toArray(), db.applications.toArray(),
    db.projects.toArray(), db.assets.toArray(),
  ]);
  return { funds, deadlines, applications, projects, assets };
}

export async function exportState(): Promise<AppState> {
  const all = await loadAll();
  const lastExportAt = await getMeta('lastExportAt');
  const lastImportAt = await getMeta('lastImportAt');
  return {
    stateVersion: 1,
    exportedAt: new Date().toISOString(),
    ...all,
    meta: { lastExportAt, lastImportAt },
  };
}

/** Replace entire local state with an imported export. */
export async function importState(state: AppState): Promise<void> {
  await db.transaction('rw', [db.funds, db.deadlines, db.applications, db.projects, db.assets, db.meta], async () => {
    await Promise.all([
      db.funds.clear(), db.deadlines.clear(), db.applications.clear(),
      db.projects.clear(), db.assets.clear(),
    ]);
    await db.funds.bulkPut(state.funds);
    await db.deadlines.bulkPut(state.deadlines);
    await db.applications.bulkPut(state.applications);
    await db.projects.bulkPut(state.projects);
    await db.assets.bulkPut(state.assets);
    await db.meta.put({ key: 'lastImportAt', value: new Date().toISOString() });
  });
}

export async function applyMerge(funds: Fund[], deadlines: DeadlineInstance[]): Promise<void> {
  await db.transaction('rw', [db.funds, db.deadlines, db.meta], async () => {
    await db.funds.clear();
    await db.deadlines.clear();
    await db.funds.bulkPut(funds);
    await db.deadlines.bulkPut(deadlines);
    await db.meta.put({ key: 'lastChangeAt', value: new Date().toISOString() });
  });
}

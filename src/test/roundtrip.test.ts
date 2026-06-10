import { describe, it, expect } from 'vitest';
import { db, exportState, importState } from '../lib/db';
import { validateState } from '../lib/validate';
import type { AppState } from '../lib/types';

describe('state round-trip', () => {
  it('export → import → export loses nothing', async () => {
    await importState({
      stateVersion: 1, exportedAt: '2026-06-10T00:00:00Z',
      funds: [{
        id: 'gp', name: 'Grierson-Percy', org: 'Grierson Trust', kind: 'film-fund',
        geographyNote: 'UK', routes: ['UK_ENTITY'], stages: ['finishing'],
        amountMin: 10000, amountMax: 25000, currency: 'GBP', deadlineModel: 'fixed',
        strings: '', requirements: ['treatment'], url: 'https://x', source: 'https://x',
        status: 'active', fit: [{ projectId: 'tqs', score: 3 }], notes: 'UK entity open question',
      }],
      deadlines: [{ id: 'gp-1', fundId: 'gp', date: '2026-06-30', type: 'full', leadTimeWeeks: 6 }],
      applications: [{
        id: 'app-1', fundId: 'gp', projectId: 'tqs', status: 'preparing',
        asked: 25000, currency: 'GBP', materialsUsed: ['bio-charlie-150w'],
      }],
      projects: [{ id: 'tqs', name: 'The Quiet Soldier', stage: 'post', routes: ['UK_ENTITY'], currency: 'USD', target: 504000 }],
      assets: [{ id: 'bio-charlie-150w', name: 'Charlie bio 150w', kind: 'bio', body: 'Bio…', updatedAt: '2026-06-01T00:00:00Z' }],
      meta: {},
    });

    const out1 = await exportState();
    const json = JSON.stringify(out1);
    const parsed = validateState(JSON.parse(json)) as AppState;
    await importState(parsed);
    const out2 = await exportState();

    expect(out2.funds).toEqual(out1.funds);
    expect(out2.deadlines).toEqual(out1.deadlines);
    expect(out2.applications).toEqual(out1.applications);
    expect(out2.projects).toEqual(out1.projects);
    expect(out2.assets).toEqual(out1.assets);
    await db.delete();
  });
});

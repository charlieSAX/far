import { db, setMeta, getMeta } from '../lib/db';
import type { Project, Asset, Application } from '../lib/types';

/**
 * One-time first-run seed: the two slate projects, the asset slots,
 * and the one application already in flight (Grierson-Percy / TQS / preparing).
 * Fund and deadline data arrives via Radar Pack import — not here.
 */

const PROJECTS: Project[] = [
  {
    id: 'tqs',
    name: 'The Quiet Soldier',
    stage: 'post',
    routes: ['ARC4_ES', 'UK_ENTITY', 'ANTIPODE_NO', 'PERSONAL'],
    target: 504000,
    currency: 'USD',
  },
  {
    id: 'reckoning',
    name: 'Reckoning',
    stage: 'production',
    routes: ['ARC4_ES', 'ANTIPODE_NO', 'FISCAL_US', 'PERSONAL'],
    target: 760000,
    raised: 100000,
    currency: 'USD',
  },
];

const NOW = new Date().toISOString();

const ASSETS: Asset[] = [
  { id: 'bio-charlie-150w', name: 'Charlie bio 150w', kind: 'bio', body: '', updatedAt: NOW },
  { id: 'profile-arc4-100w', name: 'ARC4 profile 100w', kind: 'profile', body: '', updatedAt: NOW },
  {
    id: 'logline-tqs', name: 'TQS logline', kind: 'logline',
    body: 'Like Restrepo, but from the side that has to hide from the sky. The Quiet Soldier follows Karenni commander Khu Reedu and his fighters through Myanmar’s civil war — a story of memory, compassion, love and forgiveness under an antagonist that never lands: the air.',
    updatedAt: NOW,
  },
  {
    id: 'logline-reckoning', name: 'Reckoning logline', kind: 'logline',
    body: 'A Brazilian federal prosecutor and Yanomami leader Waihiri Hekurari build the first criminal case to classify the destruction of the Amazon as a crime against humanity.',
    updatedAt: NOW,
  },
  { id: 'synopsis-tqs', name: 'TQS synopsis', kind: 'synopsis', body: '', updatedAt: NOW },
  { id: 'synopsis-reckoning', name: 'Reckoning synopsis', kind: 'synopsis', body: '', updatedAt: NOW },
  { id: 'treatment-tqs', name: 'TQS treatment', kind: 'treatment', vaultPath: 'Funding/assets/TQS-treatment.md', updatedAt: NOW },
  { id: 'treatment-reckoning', name: 'Reckoning treatment', kind: 'treatment', vaultPath: 'Funding/assets/Reckoning-treatment.md', updatedAt: NOW },
  { id: 'budget-tqs', name: 'TQS budget ($504k)', kind: 'budget', vaultPath: 'Funding/assets/TQS-budget.xlsx', updatedAt: NOW },
  { id: 'budget-reckoning', name: 'Reckoning budget ($760k)', kind: 'budget', vaultPath: 'Funding/assets/Reckoning-budget.xlsx', updatedAt: NOW },
  { id: 'trailer-tqs', name: 'TQS 20-min sample reel', kind: 'trailer', vaultPath: 'Projects/TQS_20min_Sample_Reel_Breakdown.md', updatedAt: NOW },
  { id: 'trailer-reckoning', name: 'Reckoning trailer', kind: 'trailer', vaultPath: 'Funding/assets/Reckoning-trailer.md', updatedAt: NOW },
];

const APPLICATIONS: Application[] = [
  {
    id: 'app-grierson-percy-tqs',
    fundId: 'grierson-percy',
    projectId: 'tqs',
    status: 'preparing',
    asked: 25000,
    currency: 'GBP',
    materialsUsed: [],
    learnings: 'Open question: UK_ENTITY route — fund requires a UK-based applicant. Resolve before 30 June.',
  },
];

export async function bootstrapIfEmpty(): Promise<boolean> {
  const done = await getMeta('bootstrapped');
  if (done) return false;
  const projectCount = await db.projects.count();
  if (projectCount === 0) {
    await db.projects.bulkPut(PROJECTS);
    await db.assets.bulkPut(ASSETS);
    await db.applications.bulkPut(APPLICATIONS);
  }
  await setMeta('bootstrapped', new Date().toISOString());
  return true;
}

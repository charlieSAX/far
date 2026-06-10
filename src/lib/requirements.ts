import type { Asset, AssetKind } from './types';

/**
 * Cross-reference a fund's requirements list against the asset library.
 * Matching is keyword-based: a requirement like "treatment" or "bio-150w"
 * maps to an asset kind; project-specific assets win over generic ones.
 * An asset counts as held when it has body text or a vault pointer.
 */

const KIND_KEYWORDS: [AssetKind, string[]][] = [
  ['treatment', ['treatment']],
  ['trailer', ['trailer', 'taster', 'teaser', 'sample', 'rough cut', 'rough-cut', 'demo', 'footage', 'reel', 'work sample']],
  ['budget', ['budget', 'financing plan', 'finance plan', 'cost']],
  ['bio', ['bio', 'biography', 'cv', 'track record', 'filmography']],
  ['profile', ['profile', 'company', 'producer statement']],
  ['synopsis', ['synopsis']],
  ['logline', ['logline']],
  ['stills', ['stills', 'photo', 'image']],
];

export function assetIsHeld(a: Asset): boolean {
  return Boolean((a.body && a.body.trim()) || (a.vaultPath && a.vaultPath.trim()));
}

export function kindForRequirement(req: string): AssetKind | null {
  const r = req.toLowerCase();
  for (const [kind, words] of KIND_KEYWORDS) {
    if (words.some((w) => r.includes(w))) return kind;
  }
  return null;
}

export interface RequirementCheck {
  requirement: string;
  matched?: Asset;   // best matching held asset
  held: boolean;
  mappable: boolean; // false → requirement isn't an asset-library item (e.g. 'registered company account')
}

export function checkRequirements(
  requirements: string[],
  assets: Asset[],
  projectId?: string,
  projectName?: string,
): RequirementCheck[] {
  const pid = projectId?.toLowerCase();
  const pname = projectName?.toLowerCase();
  return requirements.map((requirement) => {
    const kind = kindForRequirement(requirement);
    if (!kind) return { requirement, held: false, mappable: false };
    const ofKind = assets.filter((a) => a.kind === kind && assetIsHeld(a));
    let matched = ofKind.find((a) => {
      const n = a.name.toLowerCase();
      const id = a.id.toLowerCase();
      return (pid && (n.includes(pid) || id.includes(pid))) || (pname && n.includes(pname));
    });
    if (!matched) {
      // generic asset (not tagged to any other project) is acceptable
      matched = ofKind[0];
    }
    return { requirement, matched, held: Boolean(matched), mappable: true };
  });
}

export function summary(checks: RequirementCheck[]): { held: number; total: number; missing: string[] } {
  const mappable = checks.filter((c) => c.mappable);
  return {
    held: mappable.filter((c) => c.held).length,
    total: mappable.length,
    missing: mappable.filter((c) => !c.held).map((c) => c.requirement),
  };
}

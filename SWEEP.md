# SWEEP.md — Far monthly funding sweep

> Self-contained command for a Cowork session. Run monthly (suggest the first
> Monday). Output: one valid Radar Pack JSON saved to the vault, plus a
> one-paragraph change note. The app consumes; the sweep produces.

## Context you need before starting

- **Far** is the funding radar PWA. It imports Radar Packs (schema below) and
  owns triage, deadlines, pipeline and assets. Never edit app state directly —
  produce a pack and let the merge rules do the work.
- **The slate:** read the current state export at
  `/Users/crosser/Obsidian/Funding/far-state.json` (if present) to know which
  funds are `active`, which projects exist, and what's already in the pipeline.
  The previous pack lives in `/Users/crosser/Obsidian/Funding/packs/`.
- **Routes:** `ARC4_ES` (Spanish entity, Barcelona), `UK_ENTITY` (UK applicant,
  status may still be unresolved — check the Grierson-Percy fund notes),
  `ANTIPODE_NO` (Norwegian route via Antipode Films), `FISCAL_US` (501(c)(3)
  via Redford Center), `PERSONAL` (Irish/UK citizen, Spain-resident).

## The job, in order

### 1. Verify every `active` fund

For each fund with `status: "active"` in the current state (or last pack):

- Fetch its **official page** (the `url` field). Verify: programme still
  exists, eligibility unchanged, amounts, and **deadlines**.
- **Never invent or assume a deadline.** If you cannot verify a concrete date
  on an official source, set `deadlineModel: "rolling"` and emit a `check`
  deadline instance roughly one quarter out.
- Record the URL you actually verified against (plus the date) in `source`.
- Funds found closed/paused → set status `dormant`; discontinued → `dead`.
  The merge respects these for funds the user hasn't triaged; for already
  triaged funds the change shows in the "what changed" panel and the user
  decides.

### 2. Hunt new funds

- **Candid** (candid.org / Foundation Directory) for US foundations: film,
  journalism, climate, Indigenous media — matched to the slate's themes.
- The doc-trade landscape: fund newsletters (Doc Society, IDA, DAE), industry
  press (Realscreen, Business Doc Europe, Documentary magazine), festival
  industry pages (IDFA, Hot Docs, Sheffield, CPH:DOX).
- For each candidate: verify on the official page before it enters the pack.
  Tag routes honestly — a fund with no viable route gets `routes: []` and a
  note explaining the relationship path.
- Score `fit` per project (1–3) with a one-line note. Don't inflate: a 3 means
  "drop other work and apply".

### 3. Output a Radar Pack

A single JSON object:

```ts
{
  packVersion: 1,
  generatedAt: string,   // ISO datetime, now
  sweepNotes: string,    // one-paragraph human change note — what moved, what died, what's urgent
  funds: Fund[],         // full records for everything verified this sweep
  deadlines: DeadlineInstance[]
}
```

Fund and DeadlineInstance schemas are in `src/lib/types.ts` in the Far repo
(`/Users/crosser/Documents/Claude/Projects/FAR`). Key rules:

- `id` is a stable kebab slug — **reuse existing ids exactly**, or the merge
  will duplicate funds.
- Deadline `id`s are stable per instance (e.g. `fritt-ord-2026-oct`). Reuse
  the same id to move a date; the app will surface it as "deadline moved".
  Omit an instance the fund no longer offers; the app marks it withdrawn.
- `leadTimeWeeks`: realistic writing time — 6 for a full application, 2 for an
  LOI, 0 for a `check`.
- All dates ISO `YYYY-MM-DD`. Currencies: GBP, EUR, USD, NOK only (no FX).
- Validate before saving: in the repo run
  `npx vitest run src/test/seedpack.test.ts` against your pack by temporarily
  pointing the test at it, or simply paste the pack into the app's Import
  screen — it rejects malformed packs with readable errors.

### 4. Save and hand over

1. Save the pack to
   `/Users/crosser/Obsidian/Funding/packs/pack-YYYY-MM.json`.
2. Append the change note to
   `/Users/crosser/Obsidian/Funding/Sweep Log.md` (create if missing).
3. Remind Charlie to import it in Far (Sync tab → Import file… or paste), and
   to **export state back to** `/Users/crosser/Obsidian/Funding/far-state.json`
   afterwards so the next sweep and grant-writing sessions read fresh state.

## Quality bar

- Every `active` fund re-verified on its official page this sweep — no
  carried-over dates.
- Every deadline either verified-fixed or downgraded to rolling + check.
- Dead funds reported, never silently dropped.
- The sweepNotes paragraph alone should tell Charlie what to do this month.

# Far — funding radar

A personal funding radar for a documentary slate. Offline-first installable
PWA: Vite + React + TypeScript + Tailwind, all state in IndexedDB, no backend,
no login, no analytics, no runtime network calls.

**The loop:** import a radar pack → triage funds → watch deadlines → run the
pipeline → export state.

## Deploy

Built for GitHub Pages at the `/far/` subpath.

1. Create the repo `far` on GitHub and push this directory to `main`.
2. Repo Settings → Pages → Source: **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) tests, builds and
   deploys on every push. App lands at `https://<you>.github.io/far/`.
4. On the phone: open the URL in Safari → Share → Add to Home Screen.
   Fully functional offline after first load.

If the repo is named anything other than `far`, change `base` in
`vite.config.ts` and the `start_url`/`scope` in the PWA manifest to match.

## Develop

```sh
npm install
npm run dev       # local dev server
npm test          # vitest: merge, urgency, validation, seed pack, round-trip
npm run build     # production build + service worker
```

## Conventions

- App exports go to `Obsidian/Funding/far-state.json`.
- Monthly sweep packs go to `Obsidian/Funding/packs/pack-YYYY-MM.json`.
- The sweep command lives in `SWEEP.md` — run it monthly in Cowork.
- The bundled seed pack is `src/seed/pack-2026-06.json` (verified 10 Jun 2026).

## Design tokens

`src/styles/app.css` holds the token block (`:root`). Fallback palette is
paper-white / near-black ink / one burnt orange-red signal colour reserved for
urgency. Swap in Paper System values without touching components.

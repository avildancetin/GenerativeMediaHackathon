# shared/ — the contract in code

Steward: **Person 1**. Changes follow the contract rule in the root `AGENTS.md`: additive only, small
`contract/<topic>` PR, one approval, announced in the team chat.

## What goes here

TypeScript types and constants that mirror `docs/API_CONTRACT.md` exactly, so the backend, dashboard
and mobile app cannot drift apart:

- `Issue`, `Report`, `Analysis`, `ReporterProfile`, request/response types
- `CATEGORIES` (id, labels EN/TR, emoji, priority weight), statuses, verdicts, reject reasons
- `computePriority()` as a pure function, so the dashboard can explain the score the backend stored

## Rules

- **Zero dependencies.** Plain `.ts` files only, no `package.json` here. Use `import type` and
  `as const` arrays instead of `enum` (works with every app's compiler settings).
- `docs/API_CONTRACT.md` is the source of truth; when they disagree, fix this folder.
- No app logic here, only what more than one app needs.

## How each app imports it

Every app points a path alias `@shared` at `../shared/src/index.ts`:

- backend (tsx): `paths` in `backend/tsconfig.json` is enough.
- dashboard (Vite): `resolve.alias` in `vite.config.ts` + `paths` in tsconfig, and
  `server.fs.allow: ['..']` so the dev server may read outside its folder.
- mobile (Metro): add `../shared` to `watchFolders` in `metro.config.js` + `paths` in tsconfig.

If the alias fights you during the hackathon, copying the types file into your app is an acceptable
fallback. Re-copy whenever the contract changes.

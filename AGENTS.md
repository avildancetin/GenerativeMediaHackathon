# AGENTS.md

Guide for humans and coding agents (Claude Code, Codex, Cursor, …) working in this repo.
Read this file first, then the `AGENTS.md` inside the folder you are working in.

## What we are building

Crowdsourced city infrastructure reporting. Residents photograph a pothole, a broken sidewalk, a dead
streetlight… A **fal vision pipeline** verifies the photo, classifies the problem, estimates severity
and merges duplicates (by location + visual similarity). Output: a **ranked worklist for the
municipality** and a **public map of open problems**. Users get instant feedback on whether their
report was accepted, so inference latency matters.

Context: Generative Media Hackathon (fal), **Dev track**, 28–29 Nov 2026. Judged on idea, quality of
implementation, and *use of generative media* (right model per step, cost/speed trade-offs).

## Repo layout and ownership

| Folder       | What                                                        | Owner                     |
| ------------ | ----------------------------------------------------------- | ------------------------- |
| `backend/`   | HTTP API, fal vision pipeline, storage                      | Vildan                    |
| `dashboard/` | Desktop web panel for the municipality (official, clean UI) | Barış                     |
| `mobile/`    | Citizen mobile app (Expo, serious light-only UI)            | Kamil Berkay Çetin        |
| `shared/`    | Contract types used by all three apps                       | Vildan is the steward     |
| `docs/`      | API contract, pipeline design, team workflow                | everyone (see rule 3)     |

Names, GitHub handles and responsibilities: `docs/TEAM.md`.

```
 mobile (Expo) ──photo+GPS──▶ backend ──▶ fal: analyze ─▶ dedupe ─▶ priority ──▶ storage
                  ◀── verdict, points ──┘                                          │
 dashboard (web) ◀──────────────── ranked issues, map, status updates ─────────────┘
```

## Hard rules

1. **Stay in your folder.** Agents: only edit files inside the folder you were asked to work in.
   If something outside it must change, say so in your answer instead of editing it.
2. **Contract first.** `docs/API_CONTRACT.md` is the source of truth for every endpoint and JSON
   shape. Do not invent fields or endpoints in code.
3. **Contract changes are additive** (new optional field, new endpoint). Renames/removals need all
   three people. Make them in a small `contract/<topic>` PR that touches only `docs/API_CONTRACT.md`
   (and `shared/`), and announce it in the team chat.
4. **No root `package.json`, no workspaces.** Each app has its own `package.json` and lockfile.
   Never run `npm install` at the repo root. This is what keeps lockfiles conflict-free.
5. **Secrets stay in `backend/.env`** (gitignored). `FAL_KEY` never appears in `dashboard/` or
   `mobile/`, never in a commit. Clients never call fal directly; they call the backend.
6. **Mock first.** The backend must run without a `FAL_KEY` (mock pipeline). The frontends must run
   without the backend (fixtures copied from the contract examples). Nobody waits on anybody.

## Branches and PRs

- `main` is always runnable. Branch per task: `backend/<topic>`, `dashboard/<topic>`,
  `mobile/<topic>`, `contract/<topic>`, `docs/<topic>`.
- Small PRs, merged at least every ~2 hours. Self-merge is fine when the PR only touches your own
  folder. `contract/*` PRs need one approval from another person.
- Before pushing: `git pull --rebase origin main`.
- Root files (`README.md`, this file, `.gitignore`, `.github/`) change in their own small PRs.

## Conventions

- **All user-facing UI text is Turkish** (target users: Turkish municipalities and residents).
  Code, comments, commit messages and `README.md` stay in English (the jury reads them). Team notes
  in `docs/TEAM.md` can be Turkish.
- **Light theme only, never dark mode**, in both apps. Visual tone: serious, calm, trustworthy public
  service, not a playful consumer app.
- Commit messages: `<area>: <what>`, e.g. `backend: add dedupe stage`, `mobile: result card`.
- Node 22 (`.nvmrc`). Ports: backend `8787`, dashboard `5173`, Expo `8081`.
- Every fal model id lives in one place in `backend/` config, never scattered through code.

## fal notes for everyone

- Before picking models, ask **fal Agent** (fal.ai/agent); the prompt we use is in `docs/PIPELINE.md`.
- Compare candidate models in the **Sandbox** (fal.ai/sandbox) before committing.
- The demo video must say **which models we used and why**. Keep `docs/PIPELINE.md` up to date with
  that, it becomes the script.

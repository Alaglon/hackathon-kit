# deploy

Host: **Vercel**. CLI via `npx vercel` (no global install needed). Main must always be deployable.

## First time (once per machine)
```bash
npx vercel login                      # browser login
npx vercel link                       # pick team + the existing project (or create it)
npx vercel env pull .env.local        # copies prod/dev env vars into .env.local
```

## Ship
```bash
npm run check                         # typecheck + tests + production build. Must pass.
npx vercel deploy --prod              # → prints the production URL
curl -s https://<prod-url>/api/health # llmMode: mock (default, no key) or live, dbMode: neon
curl -s -X POST https://<prod-url>/api/ask -H 'content-type: application/json' -d '{"question":"Say hi in Hungarian"}'   # meta.source: "mock" by default, "llm" if in-app AI is on
curl -s -X POST https://<prod-url>/api/workflows/demo -H 'content-type: application/json' -d '{"seed":1}'
```
If the GitHub repo is connected in Vercel (Project → Settings → Git), every push to `main` deploys to prod and every branch gets a preview URL. Then "deploy" = `git push`.

## Env vars
```bash
npx vercel env add ANTHROPIC_API_KEY production   # paste when prompted (repeat for preview/development)
npx vercel env ls
```
Env changes only apply to **new** deployments. Redeploy after adding one (`npx vercel deploy --prod`).

## Database
`lib/db.ts` picks the database automatically, with the same SQL in all three modes:
| Where | `DATABASE_URL` | Uses | Note |
|---|---|---|---|
| Local | unset | PGlite in `.data/pglite` | zero setup, persists between restarts. `rm -rf .data` to reset |
| Vercel | unset | PGlite **in memory** | ⚠ MOCK persistence: resets on cold start, badge on /runs |
| Vercel/local | set | Neon Postgres | real persistence |

Set up Neon (do this Friday before the first real feature):
1. Vercel dashboard → project → **Storage** → Create → **Neon** (free) → connect to all environments. It sets `DATABASE_URL`.
2. `npx vercel env pull .env.local` if you want local to use Neon too (otherwise local stays on PGlite).
3. Redeploy. `/api/health` → `dbMode: "neon"`.
4. Tables: `create table if not exists ...` in an `ensureXTable()` called before first use (see `ensureWorkflowTable` in `lib/workflow/runner.ts`). No migration tool.
Don't write files on Vercel: the filesystem is read-only except `/tmp`, which is per-instance.

## When it breaks (go top to bottom)
1. **Is it the latest deploy?** `/api/health` → `commit` field. `npx vercel ls` to list deploys.
2. **Build failed?** `npx vercel inspect <url> --logs`. Reproduce locally with `npm run build` (not `dev`, because `dev` hides type errors and some import issues).
3. **500 at runtime?** `npx vercel logs <prod-url>` while you hit the route. Every route logs `console.error("[/api/x]", error)`.
4. **`meta.source: "fallback"` with "ANTHROPIC_API_KEY is not set" / anthropicKeySet: false** → env var missing for *Production*, or you didn't redeploy after adding it. `llmMode: "mock"` → someone set `LLM_MODE=mock` in Vercel.
5. **401 from Anthropic** → wrong or revoked key. **429** → rate limit. Wait, or switch `ANTHROPIC_MODEL` to Haiku for bulk calls.
6. **Timeout (504 / FUNCTION_INVOCATION_TIMEOUT)** → add `export const maxDuration = 60` to the route, lower `effort`, shrink the prompt.
7. **Works locally, not in prod** → env var differences (`npx vercel env pull` and diff), filesystem writes, `localhost` URLs hard-coded, or a case-sensitive import path (macOS is case-insensitive, Vercel isn't).
8. **Panic button:** `npx vercel rollback` (or dashboard → Deployments → previous → Promote). Fix forward after the demo.

## Before the demo
- [ ] `npm run check` green on `main`
- [ ] Prod URL loads in a private window (no cached login, no localhost)
- [ ] `/api/health`: `llmMode` as decided, `dbMode: neon` (or MOCK persistence listed in MOCKS.md)
- [ ] The real loop works end to end on prod. Any mocked AI is badged and on the real-vs-mock slide
- [ ] Mock badges visible, MOCKS.md up to date
- [ ] Previous good deployment noted for rollback

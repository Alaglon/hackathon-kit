---
name: deploy
description: Exact steps to ship this Next.js app to production on Vercel (env vars, Neon Postgres, redeploy, rollback) plus a checklist for when production breaks. Use before the first deploy, after adding env vars, and whenever prod misbehaves.
---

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
curl -s https://<prod-url>/api/health # must say anthropicKeySet: true
curl -s -X POST https://<prod-url>/api/ask -H 'content-type: application/json' -d '{"question":"Say hi in Hungarian"}'
```
If the GitHub repo is connected in Vercel (Project → Settings → Git), every push to `main` deploys to prod and every branch gets a preview URL. Then "deploy" = `git push`.

## Env vars
```bash
npx vercel env add ANTHROPIC_API_KEY production   # paste when prompted (repeat for preview/development)
npx vercel env ls
```
Env changes only apply to **new** deployments. Redeploy after adding one (`npx vercel deploy --prod`).

## Database (only if the product needs persistence)
1. Vercel dashboard → project → **Storage** → Create → **Neon** (free). It sets `DATABASE_URL` for you.
2. `npx vercel env pull .env.local` to get it locally.
3. Create tables with plain SQL, e.g. a `scripts/migrate.ts` that runs `await sql()\`create table if not exists ...\``. Run it with `npx tsx --env-file=.env.local scripts/migrate.ts`.
4. `/api/health` will show `db: "ok"`.
Don't use SQLite or write files on Vercel: the filesystem is read-only and resets.

## When it breaks (go top to bottom)
1. **Is it the latest deploy?** `/api/health` → `commit` field. `npx vercel ls` to list deploys.
2. **Build failed?** `npx vercel inspect <url> --logs`. Reproduce locally with `npm run build` (not `dev`, because `dev` hides type errors and some import issues).
3. **500 at runtime?** `npx vercel logs <prod-url>` while you hit the route. Every route logs `console.error("[/api/x]", error)`.
4. **"ANTHROPIC_API_KEY is not set" / anthropicKeySet: false** → env var missing for *Production*, or you didn't redeploy after adding it.
5. **401 from Anthropic** → wrong or revoked key. **429** → rate limit. Wait, or switch `ANTHROPIC_MODEL` to Haiku for bulk calls.
6. **Timeout (504 / FUNCTION_INVOCATION_TIMEOUT)** → add `export const maxDuration = 60` to the route, lower `effort`, shrink the prompt.
7. **Works locally, not in prod** → env var differences (`npx vercel env pull` and diff), filesystem writes, `localhost` URLs hard-coded, or a case-sensitive import path (macOS is case-insensitive, Vercel isn't).
8. **Panic button:** `npx vercel rollback` (or dashboard → Deployments → previous → Promote). Fix forward after the demo.

## Before the demo
- [ ] `npm run check` green on `main`
- [ ] Prod URL loads in a private window (no cached login, no localhost)
- [ ] `/api/health` OK, the real loop works end to end on prod
- [ ] Mock badges visible, MOCKS.md up to date
- [ ] Previous good deployment noted for rollback

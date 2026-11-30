# Architecture

**Stack:** Next.js 15 (App Router, server components, server actions), TypeScript, Prisma on Postgres (local, preview and production), no client-side state library. Plain CSS design system in `src/app/globals.css` and `src/app/admin/admin.css`.

```
src/
  app/(site)/          public pages (route group with the shared header/footer)
  app/admin/           login + (panel)/ admin sections, each with page.tsx and actions.ts
  app/api/             JSON endpoints: subscribe, feedback, events, submissions, contact, tracking, cron, health, OAuth
  app/go/              tracked redirects
  components/          shared UI (DealCard, DealActions, NewsletterForm, …)
  lib/
    deals.ts           visibility rule (activeDealWhere), classifications, scoring, badges
    tracking.ts        destination resolution, network decoration, bot detection
    clicks.ts          click recording
    affiliate/         connector interface, registry, one file per network
    automation/        normalize, categorize, quality flags, import pipeline, jobs, engine
    email/             MailerLite client, newsletter selection and templates
    ai/draft.ts        optional AI article drafts (always reviewed)
    auth.ts, session.ts, crypto.ts, ratelimit.ts, log.ts, settings.ts, seo.ts
prisma/                schema, seed, seed data
scripts/               worker, run-job, create-admin, generate-brand
tests/                 unit tests (node:test via tsx)
```

## Key flows

**Import:** connector → `cleanPromotion` (strip HTML, tidy title, keep code exact, derive discount, map offer type) → resolve retailer and program (match by name, create hidden retailer if needed) → dedupe (network ID, then fingerprint) → `checkQuality` flags → `categorize` (keyword rules, editor locks win) → publishing rules → write + activity log. Existing live deals get staged `pendingUpdate`s unless auto-update is approved.

**Visibility:** one function, `activeDealWhere()`: status PUBLISHED, started, not ended, retailer visible. Every public query uses it, so an expired deal can't appear even if the lifecycle job hasn't run yet.

**Ranking:** `computeScore` blends savings, engagement (clicks, copies), shopper feedback, freshness, verification and exclusivity, minus expired reports. Commission is not an input. Sponsored deals are capped per homepage section and always labeled.

**Jobs:** definitions in `automation/jobs.ts`; `engine.ts` keeps a DB row per job (pause, interval, config), takes a lock, records a `JobRun` with logs and stats, alerts on failure and backs off exponentially. Triggered by `npm run worker` (long-running loop) or `GET /api/cron` with `Authorization: Bearer $CRON_SECRET`.

**Auth:** staff sign in at `/admin/login`; a signed JWT (jose) lives in an httpOnly cookie. Middleware gates `/admin`, and every page and server action calls `requireStaff(permission)` which re-reads the user from the database. Roles and permissions are in `src/lib/constants.ts`. Shoppers can optionally create accounts to sync saved items; browsing never requires one.

**Privacy:** analytics are first-party and only recorded after consent; IPs and user agents are stored as salted hashes; no third-party trackers.

## Phases
1. Brand, data model, public site, deal engine, tracked links (done)
2. Affiliate connectors and import pipeline (done)
3. Automation jobs, monitoring, alerts (done)
4. MailerLite, newsletters (done; moved from Constant Contact)
5. Admin, CMS, SEO, analytics, commissions (done)
6. Next: Amazon PA-API, curated search landing pages, retailer logo ingestion from networks, per-user alert emails, Postgres full-text search.

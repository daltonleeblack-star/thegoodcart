# The Good Cart

An automation-first affiliate shopping and savings marketplace. Shoppers browse promo codes, sales and offers by store, category and season; the platform imports, cleans, categorizes, publishes and retires deals on its own, with people approving what matters.

**Shop smarter. Find more. Save well.**

## What's inside

| Area | Highlights |
|---|---|
| Public site | Homepage with 12 admin-controlled sections, all-deals listing with filters, 11 deal classifications, 18 categories with subcategories, A–Z retailer directory and store pages, seasonal events, shopping guides, search, saved deals and favorite stores, deal submission, newsletter signup everywhere, legal pages. Mobile-first and accessible. |
| Deal engine | Copy-code flow (copy, confirm, reveal "Go to store"), tracked `/go/:id` redirects that keep network parameters intact, "did it work?" feedback, expired-code reports, automatic expiry. Nothing is ever shown as verified unless a person tested it. |
| Affiliate layer | Connectors for Impact, CJ, Awin, Rakuten, ShareASale, Amazon Associates and direct JSON/CSV feeds. One normalized schema, raw payloads preserved, several programs per retailer. Credentials encrypted with AES-256-GCM. |
| Automation | Scheduled imports, dedupe, normalization, auto-categorization, data-quality flags, lifecycle (schedule, expire, rescore), link monitoring, subscriber sync, weekly newsletter drafts, commission import. Every run is logged, failures alert and back off, jobs can be paused. |
| Email | MailerLite API (token from the environment). Consent-first signups with interests and source, unsubscribes synced back, branded templates with disclosures. Newsletters are drafted automatically but never sent without approval and an owner-level authorization. |
| Admin | Role-based (Owner, Admin, Editor, Analyst). Deals, retailers and programs, categories, homepage, CMS with reviewed AI drafts, SEO, integrations, newsletter, automation, analytics, commissions, feedback, alerts, activity log, team, settings. |

## Quick start

```bash
npm install
cp .env.example .env         # then fill in AUTH_SECRET, APP_ENCRYPTION_KEY, CRON_SECRET (see below)
npm run db:push              # create tables in your local Postgres (DATABASE_URL)
npm run db:seed              # categories, events, jobs and clearly labeled demo data
npm run dev                  # http://localhost:3000, admin at /admin
npm run worker               # in a second terminal: runs scheduled jobs
```

You need a Postgres database for development: a local install (`createdb goodcart`), Docker (`docker run -e POSTGRES_PASSWORD=goodcart -p 5432:5432 postgres:16`) or a free Neon dev branch.

Generate secrets with `openssl rand -base64 32`. The seed prints the owner login; set `ADMIN_EMAIL` / `ADMIN_PASSWORD` first to choose your own. `npm run create-admin` adds or resets a staff account.

Other scripts: `npm run build`, `npm start`, `npm test`, `npm run typecheck`, `npm run job <key>` (run one job now).

## Demo data

The seed loads 30 real store names with sample offers so the site can be previewed. Every demo code starts with `DEMO-`, every demo deal carries a "Demo data" badge, a banner explains it site-wide, and demo pages are `noindex`. Remove it all in **Admin → Settings → Demo data** before launch.

## Docs

- [docs/BRAND_GUIDE.md](docs/BRAND_GUIDE.md): logo system, color, type, voice
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit together
- [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md): exactly what each network and MailerLite needs
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Postgres, hosting, worker or cron, backups
- [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md): what to do before going live

## Ground rules baked into the code

- Codes are never invented; imports are never marked verified; verification requires a person to confirm they tested it.
- Expired deals are never shown as active (one shared visibility rule, `activeDealWhere`).
- Integrations show "Connected" only after a live connection test passes.
- Newsletters are never sent automatically.
- Credentials are encrypted at rest and never sent to the browser.
- Destructive actions need typed confirmation and are logged with the before-state.
- Ranking never uses commission; sponsored placements are always labeled and capped.

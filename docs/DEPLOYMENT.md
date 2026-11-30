# Deployment

## 1. Database: Postgres
The schema targets Postgres. Set `DATABASE_URL` to your database (Neon's pooled URL on Vercel; Supabase, RDS or Railway also work). Then run:

```bash
npx prisma db push      # or prisma migrate deploy once you adopt migrations
npm run db:seed         # reference data (+ demo data, removable from the admin)
```

Search uses case-insensitive `contains`. Postgres full-text search is planned for phase 6.

## 2. Environment
| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | |
| `SITE_URL` | yes | Public origin, e.g. `https://thegoodcart.com`. Used for canonicals, sitemap, OAuth redirect, email links. |
| `AUTH_SECRET` | yes | 32+ random bytes. Signs staff and shopper sessions. |
| `APP_ENCRYPTION_KEY` | yes | 32 random bytes (base64). Encrypts integration credentials. Never rotate without re-entering credentials. |
| `CRON_SECRET` | yes | Bearer token for `/api/cron`. |
| `DEMO_MODE` | no | `true` shows the demo banner. Set `false` at launch. |
| `MAILERLITE_API_KEY` | for email | MailerLite API token. Mark it Sensitive. See INTEGRATIONS.md. |
| `MAILERLITE_GROUP_ID`, `MAILERLITE_FROM_EMAIL` | optional | Weekly Cart group id and verified sender. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | optional | AI drafts. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed only | First owner account. |

## 3. Hosting
Any Node 20+ host works: `npm ci && npm run build && npm start`.

- **Vercel:** `vercel.json` registers a daily cron (11:00 UTC) that calls `/api/cron`. Set `CRON_SECRET` in the project and Vercel sends it automatically. The Hobby plan only allows daily crons; on Pro, change the schedule to `*/15 * * * *`.
- **Vercel / serverless:** schedule a cron (every 5–15 minutes) calling `GET /api/cron` with `Authorization: Bearer $CRON_SECRET`. Retailer logo uploads write to `public/uploads`, which is not persistent on serverless; use logo URLs there, or swap `saveLogo` in `src/app/admin/(panel)/retailers/actions.ts` for object storage (S3, R2, Vercel Blob).
- **VM / container (Render, Fly, Railway):** run `npm start` and `npm run worker` as two processes. The worker runs due jobs every minute.

Job locks live in the database, so running both cron and a worker is safe.

## 4. After deploy
- Visit `/api/health`.
- Sign in at `/admin` and change the owner password (Settings).
- Work through [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md).

## Backups
Enable automated daily backups on your Postgres provider. The activity log keeps before-states of deletions, but it isn't a substitute for backups.

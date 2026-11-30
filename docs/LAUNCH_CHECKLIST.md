# Launch checklist

## Content and data
- [ ] Remove demo data: **Admin → Settings → Demo data**. Set `DEMO_MODE=false`.
- [ ] Clear or replace the direct feed URL that points at `/demo/feed.json`.
- [ ] Add real retailers' official logos (from their press kits or your networks).
- [ ] Add licensed hero photography and alt text (**Admin → Homepage**).
- [ ] Review category intros and keywords; write retailer descriptions for your top stores (stores with no deals and no description stay `noindex`).
- [ ] Replace or update the four starter guides; review the AI draft in the queue or delete it.

## Affiliate
- [ ] Apply to and get approved by programs on each network.
- [ ] Enter credentials, run **Test connection**, then switch on scheduled imports.
- [ ] Start every network on **Manual review**. Only mark a source Trusted after a few clean import cycles.
- [ ] Set tracking templates for retailers' primary programs so store-level links are tracked.
- [ ] Amazon: set the Associate tag; don't display Amazon prices.

## Email
- [ ] Add `MAILERLITE_API_KEY` (and `MAILERLITE_GROUP_ID`), then **Test connection** and **Set up groups** in Admin → Integrations → MailerLite. Set a verified sender.
- [ ] Add your physical mailing address in MailerLite (required by CAN-SPAM; it appears in their footer).
- [ ] Save the Weekly Deals layout as a MailerLite template, and send yourself a test before the first real campaign.
- [ ] Decide whether the Owner should enable scheduling from the admin (off by default).

## Legal (have a lawyer review)
- [ ] Privacy Policy, Terms, Cookie Policy and Affiliate Disclosure in `src/content/legal.ts` are solid starting drafts, not legal advice. Fill in your company name, address, contact email and governing law.
- [ ] Confirm FTC disclosure placement and the Amazon Associates statement.
- [ ] Check CCPA/CPRA and GDPR obligations for your audience; the consent banner and analytics are designed to be privacy-first.

## Technical
- [ ] Postgres, environment variables and secrets set (see DEPLOYMENT.md).
- [ ] Worker or cron running; check **Admin → Automation** shows recent successful runs.
- [ ] Submit `/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
- [ ] Change the owner password; add teammates with the least role they need.
- [ ] Set up uptime monitoring on `/api/health`.

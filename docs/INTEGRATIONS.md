# Integrations setup

Every integration starts as **Not configured**. Saving credentials moves it to **Saved, not tested**. It shows **Connected** only after **Test connection** succeeds against the live API. Scheduled imports can only be switched on for a connected integration.

Credentials are entered in **Admin → Integrations → [network]**, encrypted with AES-256-GCM using `APP_ENCRYPTION_KEY`, and never sent back to the browser (only a masked hint is shown). Leave a secret field blank to keep the stored value. Changing `APP_ENCRYPTION_KEY` makes stored credentials unreadable, so keep it stable and backed up.

## Import rules (per network)

| Setting | Default | Effect |
|---|---|---|
| Publishing | Manual review | New deals land in **Deals → Pending review**. |
| Auto-publish | Off | Publishes clean deals immediately. Only works when the source is also marked **Trusted**, the retailer is visible, and the deal has no blocking flags (suspicious discount, bad URL, date conflict and so on). |
| Trusted source | Off | Also lets new retailers created by an import go live without review. |
| Apply updates to live deals | Off | When off, changes to a live deal are staged as a proposed update you can apply or discard. |
| Run scheduled imports | Off | Includes this network in the `import-promotions` job (every 6 hours by default). |

Imports are never marked verified. Dedupe uses the network's own ID first, then a fingerprint of retailer, code, title and end date. Raw payloads are stored on each deal for troubleshooting.

## Affiliate networks

### Impact
- **Credentials:** Account SID and Auth Token (Impact → Settings → API). A read-only token is enough.
- **Imports:** promotions, advertisers (campaigns), commissions (actions). Tracking links are used verbatim.
- Promotions only appear for brands you're approved for.

### CJ (Commission Junction)
- **Credentials:** Personal Access Token (developers.cj.com → Authentication), Company ID (CID), Website ID (PID).
- **Imports:** link search promotions, joined advertisers, commissions (GraphQL).
- Deep link template: `https://www.anrdoezrs.net/click-{PID}-{AID}?url={url}&sid={subid}`.

### Awin
- **Credentials:** API Token (Toolbox → API Credentials) and Publisher ID.
- **Imports:** promotions and vouchers, joined programmes, transactions (fetched in ≤31-day windows).
- ShareASale programs that have moved to Awin should be imported here.

### Rakuten Advertising
- **Credentials:** Token Key (Base64 of client id:secret, from the Developer portal) and Site ID (SID).
- **Settings:** optional saved "Signature Orders" report URL for commissions.
- Deep link template: `https://click.linksynergy.com/deeplink?id={SID}&mid={MID}&murl={url}&u1={subid}`.

### ShareASale
- **Credentials:** Affiliate ID, API Token, API Secret. Whitelist the server's outbound IP in ShareASale's API Manager.
- **Imports:** coupon/deal feed. Advertisers and commissions are not available through this connector.

### Amazon Associates
- **Settings:** your Associate tag (e.g. `goodcart-20`). Links to Amazon get `tag=` added only if they don't already have one.
- No promotions feed. Add Amazon deals manually without prices (Amazon only allows prices pulled live from PA-API; PA-API is a planned phase 6 addition).
- The required disclosure, "As an Amazon Associate I earn from qualifying purchases.", is in the footer and on the disclosure page.
- Commissions: download the earnings report from Associates Central and upload it in **Admin → Commissions**.

### Direct programs and feeds
- **Settings:** feed URL (JSON or CSV), optional format, optional API key header and key.
- Fields understood: `retailer`, `title`, `code`, `description`, `type`, `discountPercent`, `discountAmount`, `freeShipping`, `startsAt`, `endsAt`, `terms`, `trackingUrl`, `url`, `category` (common aliases like `merchant`, `name`, `expires` also work).
- Use **Upload & import** for one-off CSV or JSON files.
- The seed points this at `/demo/feed.json`, a sample feed that exercises dedupe, expiry, suspicious-offer and date-conflict handling. Change or clear the URL before launch.

### Adding a network
Write a connector in `src/lib/affiliate/connectors/` implementing the `Connector` interface (`testConnection`, and any of `fetchPromotions`, `fetchAdvertisers`, `fetchCommissions`), register it in `src/lib/affiliate/registry.ts`, and re-run `npm run db:seed` to create its row. It then appears in Admin → Integrations with its own credential form.

## Click tracking and commissions
- Every "Go to store" goes through `/go/:dealId` (or `/go/r/:retailerSlug`). We record the click (bot traffic flagged, no raw IPs) and redirect with 302.
- Destination order: the deal's own tracking URL (verbatim) → the retailer's primary program template → the plain store URL, recorded as untracked.
- `{subid}` / `{clickid}` placeholders receive our click ID so commission reports can be matched back to deals.
- Commission statuses (pending, approved, paid, reversed) come from the network. "Estimated" is only used if you import it as such. Nothing is computed or guessed.

## MailerLite (newsletter)

1. In MailerLite, go to **Integrations → MailerLite API** and create a token. Add it to the server environment as `MAILERLITE_API_KEY` (in Vercel, mark it **Sensitive**). It is read from the environment only, never stored in the database or shown in the admin.
2. Optional: set `MAILERLITE_GROUP_ID` to the id of the group for The Weekly Cart (**Subscribers → Groups**, the number in the group's URL). Optional: set `MAILERLITE_FROM_EMAIL` to your verified sender.
3. **Admin → Integrations → MailerLite → Test connection.** Nothing syncs until this passes.
4. **Set up groups.** Creates (or reuses by name) one group per newsletter (The Weekly Cart, Fresh Finds, Seasonal Savings, Category Picks) and a text field called **Interests**. The Weekly Cart uses `MAILERLITE_GROUP_ID` when it's set.
5. **Sender:** set a from name and a from address that is *verified* in MailerLite (domain authentication for shopgoodcart.com covers hello@).

How it behaves:
- Signups are stored locally first with email, first name, source, consent text and timestamp, interests and tags. The signup form pushes them to MailerLite right away when connected, and the `subscriber-sync` job (every 30 minutes) retries anything pending. Interests go into the Interests field as a comma-separated list, so you can build segments like "Interests contains Home".
- Only a fresh tick of the consent box asks MailerLite to reactivate an unsubscribed address. The background sync never does: when MailerLite reports someone as unsubscribed, they're marked unsubscribed here too.
- Unsubscribes made in MailerLite are pulled back every sync and honored.
- The `newsletter-prepare` job drafts The Weekly Cart every week. An admin reviews, edits, approves or rejects it. Approval can create a **draft** campaign in MailerLite with the subject, sender and group filled in.
- **Free plan:** MailerLite only accepts custom HTML emails on paid plans. On the free plan the draft arrives without a body, and you build it in MailerLite's drag-and-drop editor using the approved preview in the admin (see "Weekly Deals layout" below). On a paid plan the approved HTML is sent with the draft automatically.
- Scheduling a send from The Good Cart is off until the **Owner** enables it in **Settings → Email sending**, and each send still needs an approved campaign, a designed email in MailerLite, and a ticked confirmation. Times are sent to MailerLite in UTC.

### Weekly Deals layout (free plan, drag-and-drop editor)
Save this once as a template in MailerLite (**Campaigns → Templates**), then reuse it each week:
1. **Header:** the newsletter header image (`https://shopgoodcart.com/brand/newsletter-header.jpg`, 600px wide), linked to the homepage. Background Paper `#ECE7DC`.
2. **Title block:** small caps label "Weekly Deals" in Forest `#2E4A3D`, headline "Shop smarter. Find more. Save well." in Deep Forest `#1F3329`. MailerLite doesn't load Spectral or Space Grotesk, so use Georgia for headlines and Arial for body text.
3. **Intro:** one or two sentences on the week's theme, copied from the approved draft.
4. **Deal cards (repeat):** retailer name (small caps), savings line, deal title, a "Use code" box only when the deal has a real code, a Deep Forest button "Get deal at [Retailer]" linking to the deal's `/go/` link from the preview, and the end date.
5. **Button:** outline button "Browse all deals" to `https://shopgoodcart.com/deals`.
6. **Disclosure:** the "How we make money" paragraph from the preview, on a `#E3DCCD` background. It must appear in every issue.
7. **Footer:** MailerLite's footer with your mailing address and unsubscribe link (required).

A ready HTML version for paid plans lives in the project files as `email/weekly-deals-mailerlite.html`.

## AI drafts (optional)
Set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`, default `claude-opus-5-5`) to enable **Generate draft** in Admin → Guides. Drafts are saved as "In review", may only mention offers that are live on the site, and can't be published until an editor ticks "I reviewed and fact-checked this".

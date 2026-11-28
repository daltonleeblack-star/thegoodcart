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

## Constant Contact

1. Create an app at **developer.constantcontact.com** (OAuth2, authorization code with PKCE).
2. Add the redirect URI `https://YOUR-DOMAIN/api/integrations/constant-contact/callback` (shown in the admin).
3. Set `CONSTANT_CONTACT_CLIENT_ID` and `CONSTANT_CONTACT_CLIENT_SECRET` in the server environment.
4. **Admin → Integrations → Constant Contact → Connect.** Scopes: `contact_data campaign_data offline_access`. Tokens are encrypted and refreshed automatically.
5. **Set up lists & tags.** Creates (or reuses) one list per newsletter (The Weekly Cart, Fresh Finds, Seasonal Savings, Category Picks) and one tag per interest.
6. **Sender:** set a from name and a *verified* from address.

How it behaves:
- Signups are stored locally first with email, first name, source, consent text and timestamp, interests and tags. The `subscriber-sync` job (every 30 minutes) pushes them to Constant Contact via the sign-up form endpoint, which records explicit opt-in.
- Unsubscribes made in Constant Contact are pulled back and honored. Suppressed or unsubscribed contacts are never resubscribed unless they opt in again.
- The `newsletter-prepare` job drafts The Weekly Cart every week (add more types in its config). An admin reviews, edits, approves or rejects it. Approval can create a **draft** campaign in Constant Contact.
- Scheduling a send from The Good Cart is off until the **Owner** enables it in **Settings → Email sending**, and each send still needs an approved campaign and a ticked confirmation.

## AI drafts (optional)
Set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`, default `claude-opus-5-5`) to enable **Generate draft** in Admin → Guides. Drafts are saved as "In review", may only mention offers that are live on the site, and can't be published until an editor ticks "I reviewed and fact-checked this".

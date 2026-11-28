import type { Connector } from "../types";

// Amazon Associates. Amazon does not provide a promo-code feed to associates, so this connector
// handles compliant link tagging only. Product data via the Product Advertising API (PA-API 5)
// requires qualifying sales and SigV4 signing; it's planned for Phase 6 (see docs/INTEGRATIONS.md).
export const amazon: Connector = {
  key: "amazon",
  name: "Amazon Associates",
  website: "https://affiliate-program.amazon.com",
  docsUrl: "https://webservices.amazon.com/paapi5/documentation/",
  summary: "Adds your Associate tag to Amazon links that don't already carry one.",
  credentialFields: [],
  settingFields: [{ name: "associateTag", label: "Associate tag", placeholder: "goodcart-20", help: "Required. Links are tagged only if they have no tag already." }],
  capabilities: { promotions: false, advertisers: false, commissions: false, deepLinks: true },
  setupNotes: [
    "Amazon's Operating Agreement requires the disclosure 'As an Amazon Associate I earn from qualifying purchases.' It's on every page footer and the disclosure page.",
    "Amazon prices and availability must not be shown unless pulled live from PA-API, so Amazon deals should not display prices.",
    "Commission reports: download from Associates Central and upload the CSV in Admin → Commissions.",
  ],
  async testConnection(ctx) {
    const tag = ctx.settings.associateTag;
    if (!tag) return { ok: false, message: "Add your Associate tag in settings." };
    if (!/^[a-z0-9-]+-\d{2}$/i.test(tag)) return { ok: false, message: `"${tag}" doesn't look like an Associate tag (e.g. goodcart-20).` };
    return { ok: true, message: `Tag ${tag} looks valid. Link tagging is active; Amazon has no API to confirm it remotely.` };
  },
};

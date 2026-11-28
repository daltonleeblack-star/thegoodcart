export const ROLES = ["OWNER", "ADMIN", "EDITOR", "ANALYST", "SHOPPER"] as const;
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES: Role[] = ["OWNER", "ADMIN", "EDITOR", "ANALYST"];

/** What each staff role may do. Checked server-side on every admin action. */
export const PERMISSIONS = {
  "deals:write": ["OWNER", "ADMIN", "EDITOR"],
  "deals:verify": ["OWNER", "ADMIN", "EDITOR"],
  "retailers:write": ["OWNER", "ADMIN", "EDITOR"],
  "categories:write": ["OWNER", "ADMIN", "EDITOR"],
  "content:write": ["OWNER", "ADMIN", "EDITOR"],
  "content:publish": ["OWNER", "ADMIN", "EDITOR"],
  "homepage:write": ["OWNER", "ADMIN", "EDITOR"],
  "integrations:manage": ["OWNER", "ADMIN"],
  "automation:manage": ["OWNER", "ADMIN"],
  "newsletter:approve": ["OWNER", "ADMIN"],
  "newsletter:edit": ["OWNER", "ADMIN", "EDITOR"],
  "commissions:import": ["OWNER", "ADMIN"],
  "users:manage": ["OWNER"],
  "settings:manage": ["OWNER", "ADMIN"],
  "analytics:read": ["OWNER", "ADMIN", "EDITOR", "ANALYST"],
  "admin:read": ["OWNER", "ADMIN", "EDITOR", "ANALYST"],
} as const satisfies Record<string, Role[]>;
export type Permission = keyof typeof PERMISSIONS;

export const DEAL_STATUSES = ["DRAFT", "PENDING_REVIEW", "SCHEDULED", "PUBLISHED", "REJECTED", "EXPIRED", "ARCHIVED"] as const;
export const OFFER_TYPES = ["CODE", "SALE", "FREE_SHIPPING", "AUTOMATIC", "CLEARANCE", "BOGO", "PRODUCT", "GIFT"] as const;
export const OFFER_TYPE_LABELS: Record<string, string> = {
  CODE: "Promo code", SALE: "Sale", FREE_SHIPPING: "Free shipping", AUTOMATIC: "Automatic discount",
  CLEARANCE: "Clearance", BOGO: "Buy one, get one", PRODUCT: "Product deal", GIFT: "Gift with purchase",
};
export const VERIFICATION_STATUSES = ["UNVERIFIED", "VERIFIED", "FAILED"] as const;

/** Public classification pages: /deals/[slug] */
export const DEAL_CLASSIFICATIONS = {
  verified: { label: "Verified Deals", blurb: "Offers our team has checked by hand, with the date we last confirmed them." },
  exclusive: { label: "Exclusive Offers", blurb: "Savings arranged for Good Cart shoppers that you won't find everywhere." },
  popular: { label: "Popular Deals", blurb: "What other shoppers are using most this week." },
  new: { label: "New Deals", blurb: "Fresh offers added in the last few days." },
  "ending-soon": { label: "Ending Soon", blurb: "Last call. These offers expire within 72 hours." },
  "free-shipping": { label: "Free Shipping", blurb: "Skip the shipping fee at these stores." },
  automatic: { label: "Automatic Discounts", blurb: "No code needed. The savings apply at checkout." },
  codes: { label: "Promo Codes", blurb: "Copy a code, shop, and paste it at checkout." },
  clearance: { label: "Clearance", blurb: "Final markdowns and end-of-season sales." },
  seasonal: { label: "Seasonal Promotions", blurb: "Holiday and event savings, updated through the year." },
  "under-25": { label: "Best Deals Under $25", blurb: "Small prices, good finds." },
} as const;
export type Classification = keyof typeof DEAL_CLASSIFICATIONS;

export const INTERESTS = ["Fashion", "Home", "Beauty", "Electronics", "Family", "Grocery", "Travel", "Pets", "Entertainment", "Sports", "General Deals"] as const;

export const NEWSLETTERS = {
  WEEKLY_CART: { name: "The Weekly Cart", blurb: "A weekly roundup of the best deals across every category." },
  FRESH_FINDS: { name: "Fresh Finds", blurb: "Newly added deals and promo codes." },
  SEASONAL_SAVINGS: { name: "Seasonal Savings", blurb: "Holiday, seasonal and special-event promotions." },
  CATEGORY_PICKS: { name: "Category Picks", blurb: "Hand-picked deals for the interests you choose." },
} as const;

export const ARTICLE_TYPES: Record<string, string> = {
  GUIDE: "Shopping guide", BEST_OF: "Best-of list", GIFT_GUIDE: "Gift guide", TIPS: "Shopping tips",
  FEATURE: "Retailer feature", SEASONAL: "Seasonal deals", REVIEW: "Retailer review",
};

export const ENDING_SOON_HOURS = 72;
export const NEW_DEAL_DAYS = 4;

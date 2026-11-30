import { db } from "./db";

export const SETTING_DEFAULTS = {
  "site.heroImageUrl": "/images/site/hero-home-friends.webp",
  "site.heroImageAlt": "Three friends laughing as they look into their shopping bags on a sunny street",
  "site.announcement": "",
  "newsletter.allowScheduling": "false", // explicit owner authorization required before anything can be scheduled to send
  "sponsored.maxPerSection": "1",
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;

export async function getSetting(key: SettingKey): Promise<string> {
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? SETTING_DEFAULTS[key];
}

export async function getSettings(keys: SettingKey[] = Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
  const rows = await db.setting.findMany({ where: { key: { in: keys } } });
  return Object.fromEntries(keys.map((k) => [k, rows.find((r) => r.key === k)?.value ?? SETTING_DEFAULTS[k]])) as Record<SettingKey, string>;
}

export async function setSetting(key: SettingKey, value: string) {
  await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

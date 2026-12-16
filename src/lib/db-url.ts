/**
 * Neon's free tier puts the database to sleep when it's idle, and waking it can take
 * longer than Prisma's default 5-second connect timeout. When that happens, the first
 * visitor after a quiet spell gets "Can't reach database server". Giving the connection
 * more time to open lets the database wake up instead of failing the page.
 *
 * A connect_timeout already in the URL is kept as it is.
 */
export const DEFAULT_CONNECT_TIMEOUT_SECONDS = 15;

export function withConnectTimeout(url: string | undefined, seconds = DEFAULT_CONNECT_TIMEOUT_SECONDS): string | undefined {
  if (!url) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) return url;
  if (parsed.searchParams.has("connect_timeout")) return url;
  parsed.searchParams.set("connect_timeout", String(seconds));
  return parsed.toString();
}

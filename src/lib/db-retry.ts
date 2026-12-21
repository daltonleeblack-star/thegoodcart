/**
 * Neon's free tier sleeps when idle. The first queries after a quiet spell can
 * fail while it wakes: "Can't reach database server" (P1001), "Server has
 * closed the connection" (P1017) or a connection-pool timeout (P2024). These
 * clear up on their own a moment later, so a read that hits one is retried
 * once after a short pause instead of failing the whole page.
 *
 * Only reads are retried. A write that failed mid-flight may already have been
 * applied, and running it twice could double-count (for example a click).
 */

const TRANSIENT_CODES = new Set(["P1001", "P1002", "P1017", "P2024"]);

const TRANSIENT_MESSAGES = [
  "can't reach database server",
  "server has closed the connection",
  "timed out fetching a new connection",
  "connection terminated unexpectedly",
];

const READ_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

export const DEFAULT_RETRY_DELAY_MS = 500;

export function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; name?: unknown; message?: unknown };
  if (typeof e.code === "string" && TRANSIENT_CODES.has(e.code)) return true;
  const message = typeof e.message === "string" ? e.message.toLowerCase() : "";
  return TRANSIENT_MESSAGES.some((m) => message.includes(m));
}

export function isReadOperation(operation: string): boolean {
  return READ_OPERATIONS.has(operation);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withReadRetry<T>(
  operation: string,
  run: () => Promise<T>,
  delayMs = DEFAULT_RETRY_DELAY_MS,
): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (!isReadOperation(operation) || !isTransientDbError(err)) throw err;
    await sleep(delayMs);
    return run();
  }
}

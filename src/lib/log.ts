import { db } from "./db";

type Actor = { id: string } | null | "SYSTEM";

/** Every meaningful change goes through here so there is a complete activity log. */
export async function logActivity(actor: Actor, action: string, summary: string, opts: { entityType?: string; entityId?: string; details?: unknown } = {}) {
  await db.activityLog.create({
    data: {
      actorId: actor && actor !== "SYSTEM" ? actor.id : null,
      actorType: actor === "SYSTEM" ? "SYSTEM" : actor ? "USER" : "SHOPPER",
      action, summary, entityType: opts.entityType, entityId: opts.entityId,
      details: opts.details === undefined ? null : JSON.stringify(opts.details),
    },
  });
}

/** Raise an admin alert. `dedupeKey` keeps one open alert per problem instead of hundreds. */
export async function raiseAlert(a: { severity: "INFO" | "WARNING" | "CRITICAL"; type: string; message: string; entityType?: string; entityId?: string; dedupeKey?: string }) {
  if (a.dedupeKey) {
    const existing = await db.alert.findUnique({ where: { dedupeKey: a.dedupeKey } });
    if (existing) {
      return db.alert.update({ where: { id: existing.id }, data: { message: a.message, severity: a.severity, resolvedAt: null, createdAt: existing.resolvedAt ? new Date() : existing.createdAt } });
    }
  }
  return db.alert.create({ data: a });
}

export async function resolveAlertByKey(dedupeKey: string) {
  await db.alert.updateMany({ where: { dedupeKey, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: "SYSTEM" } });
}

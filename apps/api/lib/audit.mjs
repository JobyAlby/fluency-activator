import { db } from "./db.mjs";

export async function recordAuditLog({ actorId = null, action, targetType, targetId, details = null }) {
  try {
    await db.adminAuditLog.create({
      data: {
        actorId,
        action,
        targetType,
        targetId: String(targetId),
        details,
      },
    });
  } catch (error) {
    console.error("[audit] Failed to write AdminAuditLog:", error instanceof Error ? error.message : error);
  }
}

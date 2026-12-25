import { db } from "./db";

export async function audit(action: string, entity: string, detail: string, actorEmail: string | null = null) {
  await db.auditLog.create({
    data: { action, entity, detail: detail.slice(0, 500), actorEmail },
  });
}

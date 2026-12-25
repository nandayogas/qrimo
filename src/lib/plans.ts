import { db } from "./db";

type PlanOwner = { planId: string; planExpiresAt: Date | null };

// Paket berbayar hanya berlaku sampai planExpiresAt. Setelah itu kembali ke Gratis.
export async function getEffectivePlan(user: PlanOwner) {
  const paidActive =
    user.planId === "free" || (user.planExpiresAt !== null && user.planExpiresAt.getTime() > Date.now());
  const planId = paidActive ? user.planId : "free";
  const plan = await db.plan.findUnique({ where: { id: planId } });
  return plan ?? db.plan.findUniqueOrThrow({ where: { id: "free" } });
}

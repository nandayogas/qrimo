import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/crypto";

const db = new PrismaClient();

const PLANS = [
  { id: "free", name: "Gratis", priceIdr: 0, dynamicLimit: 3, apiEnabled: false, highlight: false, sortOrder: 0, description: "QR statis selamanya, tanpa akun." },
  { id: "pro", name: "Pro", priceIdr: 29000, dynamicLimit: 50, apiEnabled: false, highlight: true, sortOrder: 1, description: "QR dinamis, analitik, dan logo." },
  { id: "business", name: "Business", priceIdr: 99000, dynamicLimit: 500, apiEnabled: true, highlight: false, sortOrder: 2, description: "Tim, batch CSV, dan REST API." },
  { id: "enterprise", name: "Enterprise", priceIdr: null, dynamicLimit: 10000, apiEnabled: true, highlight: false, sortOrder: 3, description: "Kuota khusus, SLA, dan penagihan khusus." },
];

async function main() {
  // update: {} agar perubahan harga yang sudah diatur admin tidak tertimpa saat seed ulang.
  for (const plan of PLANS) {
    await db.plan.upsert({ where: { id: plan.id }, update: {}, create: plan });
  }
  console.log(`Seeded ${PLANS.length} paket.`);

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 12) throw new Error("ADMIN_PASSWORD minimal 12 karakter");
    const passwordHash = await hashPassword(password);
    await db.user.upsert({
      where: { email },
      update: { role: "ADMIN" },
      create: { email, name: "Administrator", passwordHash, role: "ADMIN", planId: "enterprise" },
    });
    console.log(`Admin siap: ${email}`);
  } else {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD tidak diisi, akun admin dilewati.");
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

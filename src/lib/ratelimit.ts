import { db } from "./db";

// Pembatas laju berbasis PostgreSQL. Aman untuk banyak instance.
// Mengembalikan false jika kuota dalam jendela waktu sudah habis.
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE
        WHEN "RateLimit"."resetAt" < now() THEN now() + make_interval(secs => ${windowSeconds})
        ELSE "RateLimit"."resetAt"
      END
    RETURNING "count"`;
  return Number(rows[0]?.count ?? 0) <= limit;
}

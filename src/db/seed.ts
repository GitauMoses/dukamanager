import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import bcrypt from "bcryptjs";
import { sql as dsql } from "drizzle-orm";
import * as schema from "./schema";

async function main() {
  const { DATABASE_URL, SEED_USER_EMAIL, SEED_USER_PASSWORD } = process.env;
  if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!SEED_USER_EMAIL || !SEED_USER_PASSWORD) {
    throw new Error("SEED_USER_EMAIL and SEED_USER_PASSWORD must be set");
  }

  const sql = neon(DATABASE_URL);
  const db = drizzle(sql, { schema });

  // 1. Singleton app_settings row.
  await db
    .insert(schema.appSettings)
    .values({ id: 1 })
    .onConflictDoNothing();
  console.log("app_settings ensured.");

  // 2. Seed user (idempotent — only inserts when email is absent).
  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(dsql`${schema.users.email} = ${SEED_USER_EMAIL}`);

  if (existing.length === 0) {
    const passwordHash = await bcrypt.hash(SEED_USER_PASSWORD, 12);
    await db.insert(schema.users).values({
      email: SEED_USER_EMAIL,
      passwordHash,
      name: "Shop",
    });
    console.log(`Seeded user ${SEED_USER_EMAIL}.`);
  } else {
    console.log(`User ${SEED_USER_EMAIL} already exists; skipping.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

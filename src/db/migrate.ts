import { config } from "dotenv";
config({ path: ".env.local" });
config(); // also load .env if present
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  const sql = neon(process.env.DATABASE_URL);

  // Ensure pg_trgm before applying migrations.
  const here = dirname(fileURLToPath(import.meta.url));
  const ext = readFileSync(resolve(here, "extensions.sql"), "utf8");
  for (const stmt of ext.split(";").map((s) => s.trim()).filter(Boolean)) {
    await sql.query(stmt);
  }
  console.log("Extensions ensured.");

  const db = drizzle(sql);
  await migrate(db, { migrationsFolder: resolve(here, "migrations") });
  console.log("Migrations applied.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

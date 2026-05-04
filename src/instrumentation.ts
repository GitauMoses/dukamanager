/**
 * Runs once when the Next.js server boots. Pings Neon to wake it from
 * suspension so the first user request doesn't pay the cold-start tax.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.DATABASE_URL) return;
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.DATABASE_URL);
    await sql`SELECT 1`;
    // eslint-disable-next-line no-console
    console.log("[boot] Neon warmed");
  } catch (err) {
    console.warn("[boot] Neon warm failed:", err);
  }
}

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

// postgres.js connects lazily, so a missing DATABASE_URL (e.g. during `next build`)
// only fails when a query actually runs.
globalForDb.pgClient ??= postgres(process.env.DATABASE_URL ?? "postgres://localhost/missing-database-url", {
  max: 5,
});

export const db = drizzle(globalForDb.pgClient, { schema });
export type Db = typeof db;

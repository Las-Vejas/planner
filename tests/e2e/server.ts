/** Starts an empty database in a temporary folder, fills in the usual starting data and runs the built app on it. */
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { startApps } from "./apps";
import { APP_PORT, APPS_URL, DATABASE_URL, DB_PORT } from "./ports";

const dir = mkdtempSync(join(tmpdir(), "planner-test-"));
// The database library may end the process itself, so this can't wait for stop().
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
const pg = new EmbeddedPostgres({
  databaseDir: join(dir, "db"),
  user: "postgres",
  password: "postgres",
  port: DB_PORT,
  persistent: false,
  postgresFlags: ["-h", "127.0.0.1", "-k", dir],
  onLog: () => {},
});

async function main() {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("planner_test");

  await startApps();
  const env = {
    ...process.env,
    DATABASE_URL,
    STUDY_URL: `${APPS_URL}/study`,
    STUDY_TOKEN: "sample-study",
    RECALL_URL: `${APPS_URL}/recall/`,
    RECALL_TOKEN: "sample-recall",
  };
  for (const script of ["scripts/migrate.ts", "scripts/seed.ts"]) {
    execFileSync(process.execPath, ["--import", "tsx", script], { env, stdio: "inherit" });
  }
  const app = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(APP_PORT)],
    { env, stdio: "inherit" },
  );

  let stopping = false;
  async function stop(code: number) {
    if (stopping) return;
    stopping = true;
    app.kill();
    await pg.stop();
    process.exit(code);
  }
  process.on("SIGTERM", () => void stop(0));
  process.on("SIGINT", () => void stop(0));
  app.on("exit", (code) => void stop(code ?? 1));
}

main().catch(async (err) => {
  console.error(err);
  await pg.stop().catch(() => {});
  process.exit(1);
});

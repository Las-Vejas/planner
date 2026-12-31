import "server-only";
import { readCards, readExam, readTimer, type Connection, type Connections } from "@/lib/connections";

/** Short, so a sleeping app never holds Planner up. */
const TIMEOUT_MS = 5_000;

export type AppName = "study" | "recall";
type App = { url: string; token: string };

function settings(name: AppName): App | null {
  const url = (name === "study" ? process.env.STUDY_URL : process.env.RECALL_URL)?.trim().replace(/\/+$/, "");
  const token = (name === "study" ? process.env.STUDY_TOKEN : process.env.RECALL_TOKEN)?.trim();
  return url && token ? { url, token } : null;
}

export const isConnected = (name: AppName) => settings(name) !== null;

function call(app: App, path: string, body?: unknown) {
  return fetch(app.url + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${app.token}`, ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

class Refused extends Error {}

async function read(app: App, path: string): Promise<unknown> {
  const res = await call(app, path);
  if (res.status === 401 || res.status === 403) throw new Refused(`${path} answered ${res.status}`);
  if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  return res.json();
}

async function connect<T>(name: AppName, load: (app: App) => Promise<T>): Promise<Connection<T>> {
  const app = settings(name);
  if (!app) return { state: "off" };
  try {
    return { state: "ok", url: app.url, data: await load(app) };
  } catch (error) {
    console.warn(`Reading ${name} failed:`, error instanceof Error ? error.message : error);
    return { state: error instanceof Refused ? "refused" : "down" };
  }
}

export async function getConnections(): Promise<Connections> {
  const [study, recall] = await Promise.all([
    connect("study", async (app) => {
      const [tests, timer] = await Promise.all([read(app, "/api/tests?status=upcoming"), read(app, "/api/timer")]);
      return { exam: readExam(tests, new Date()), timer: readTimer(timer) };
    }),
    connect("recall", async (app) => readCards(await read(app, "/api/decks"))),
  ]);
  return { study, recall };
}

export type StartResult = { ok: true; url: string } | { ok: false; error: string };

/** Starts Study's own timer. Study keeps the time; Planner only presses the button. */
export async function startInStudy(subject: string): Promise<StartResult> {
  const app = settings("study");
  if (!app) return { ok: false, error: "Study isn't connected" };
  try {
    const res = await call(app, "/api/timer", { mode: "POMODORO", subjectId: subject });
    // 409: a timer is already on, so show that one.
    if (res.ok || res.status === 409) return { ok: true, url: `${app.url}/timer` };
    console.warn(`Starting Study's timer failed: ${res.status}`);
    if (res.status === 404) return { ok: false, error: `Study has no subject called ${subject}` };
    if (res.status === 401 || res.status === 403) return { ok: false, error: "Study doesn't accept Planner's token" };
  } catch (error) {
    console.warn("Starting Study's timer failed:", error instanceof Error ? error.message : error);
  }
  return { ok: false, error: "Can't reach Study" };
}

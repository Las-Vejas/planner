/** Pretend versions of Study and Recall, with only the parts Planner uses. */
import { createServer } from "node:http";
import { APPS_PORT } from "./ports";

type Test = { title: string; kind: string; startsAt: string; subject: { name: string } };
type Timer = { subject: { name: string } | null; state: { status: string } };
type Deck = { counts: { new: number; learn: number; review: number } };

/** An app that is left out doesn't work. `tokens: false` makes both refuse Planner. */
export type AppsState = {
  study?: { tests: Test[]; timer: Timer | null; subjects: string[] };
  recall?: Deck[];
  tokens?: false;
};

export function startApps() {
  let state: AppsState = {};
  let started: string[] = [];

  const server = createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    const answer = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const { study, recall, tokens } = state;
    const route = `${req.method} ${req.url}`;
    if (route === "POST /set") {
      state = JSON.parse(text) as AppsState;
      const before = started;
      started = [];
      return answer(200, before);
    }
    // The pages Planner opens in the browser.
    if (route === "GET /study/timer" || route === "GET /recall/study/all") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(`<link rel="icon" href="data:,"><h1>${route}</h1>`);
    }
    const inStudy = req.url?.startsWith("/study/");
    if (inStudy ? !study : !recall) return answer(503, {});
    const token = `Bearer sample-${inStudy ? "study" : "recall"}`;
    if (tokens === false || req.headers.authorization !== token) return answer(401, {});
    if (route === "GET /study/api/tests?status=upcoming") return answer(200, study!.tests);
    if (route === "GET /study/api/timer") return answer(200, study!.timer);
    if (route === "GET /recall/api/decks") return answer(200, recall);
    if (route === "POST /study/api/timer") {
      const { subjectId } = JSON.parse(text) as { subjectId: string };
      if (study!.timer) return answer(409, {});
      if (!study!.subjects.includes(subjectId)) return answer(404, {});
      started.push(subjectId);
      study!.timer = { subject: { name: subjectId }, state: { status: "running" } };
      return answer(201, study!.timer);
    }
    answer(404, {});
  });
  return new Promise<void>((done) => server.listen(APPS_PORT, "127.0.0.1", done));
}

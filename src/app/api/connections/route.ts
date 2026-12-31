import { connection } from "next/server";
import { getConnections } from "@/server/connections";

/** What Study and Recall have for today. Always answers, also when one of them is down. */
export async function GET() {
  await connection();
  return Response.json(await getConnections(), { headers: { "Cache-Control": "no-store" } });
}

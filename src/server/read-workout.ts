import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { isDateString, TIME_RE } from "@/lib/dates";
import type { ScannedWorkout } from "@/lib/workouts";

const scanSchema = z.object({
  found: z.boolean().describe("Whether the screenshots show exercises with sets"),
  name: z.string().nullable().describe('Name of the workout, such as "Upper"'),
  date: z.string().nullable().describe("YYYY-MM-DD"),
  startTime: z.string().nullable().describe("24-hour HH:MM"),
  totalDurationMin: z.number().nullable().describe("Total Duration (not Active Duration), in minutes"),
  exercises: z.array(
    z.object({
      name: z.string(),
      equipment: z.string().nullable().describe('The text under the name, before the dot: "Machine", "Cable (Single)"'),
      sets: z.array(z.object({ weightKg: z.number().nullable(), reps: z.number().nullable() })),
    }),
  ),
  totals: z.object({
    exercises: z.number().nullable(),
    sets: z.number().nullable(),
    reps: z.number().nullable(),
    weightKg: z.number().nullable(),
  }),
});

const instructions = (today: string) => `These are screenshots of one finished strength workout from the Bevel app. Copy out the workout.

- The screenshots can be in any order and can overlap. List each exercise once, in the order of the workout, with all its sets. An exercise cut off at the edge of one screenshot is usually complete in another.
- Numbers can use a decimal comma and a dot for thousands: "37,5" is 37.5 and "4.960 kg" is 4960.
- Use null for anything that isn't visible, and for the weight of a bodyweight set. Don't work out or guess values.
- "totals" are the numbers the app prints itself ("6 exercises, 16 sets", Total Reps, Total Weight). Copy them as shown, even if they don't match the sets.
- Today is ${today}, for dates shown without a year or as "Today" or "Yesterday".`;

export type ScreenshotImage = { mediaType: "image/jpeg" | "image/png" | "image/webp"; base64: string };

/** Reads a workout from screenshots with Claude. Null when there is no workout on them. */
export async function readWorkout(images: ScreenshotImage[], today: string): Promise<ScannedWorkout | null> {
  const client = new Anthropic({ timeout: 90_000, maxRetries: 1 });
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-6",
    max_tokens: 16000,
    // If a safety filter wrongly stops a request, another model answers it.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(scanSchema) },
    messages: [
      {
        role: "user",
        content: [
          ...images.map((image) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: image.mediaType, data: image.base64 },
          })),
          { type: "text", text: instructions(today) },
        ],
      },
    ],
  });
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    throw new Error(`No usable reading: ${response.stop_reason}`);
  }

  const scan = response.parsed_output;
  if (!scan.found || scan.exercises.length === 0) return null;
  return {
    name: scan.name,
    date: isDateString(scan.date) ? scan.date : null,
    startTime: scan.startTime && TIME_RE.test(scan.startTime) ? scan.startTime : null,
    durationMin: scan.totalDurationMin === null ? null : Math.round(scan.totalDurationMin),
    exercises: scan.exercises,
    totals: scan.totals,
  };
}

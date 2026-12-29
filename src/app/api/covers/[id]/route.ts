import type { NextRequest } from "next/server";

/** Passes on a cover from Open Library, so the browser only talks to Planner and keeps the picture for a year. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) return new Response(null, { status: 404 });
  const size = request.nextUrl.searchParams.has("small") ? "M" : "L";
  try {
    const cover = await fetch(`https://covers.openlibrary.org/b/id/${id}-${size}.jpg?default=false`, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!cover.ok || !cover.headers.get("content-type")?.startsWith("image/jpeg")) {
      return new Response(null, { status: 404 });
    }
    return new Response(await cover.arrayBuffer(), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
    });
  } catch (error) {
    console.error("Loading a cover failed:", error);
    return new Response(null, { status: 502 });
  }
}

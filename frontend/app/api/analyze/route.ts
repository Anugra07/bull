import { readShape } from "@/lib/parcel";
import { analyze } from "@/lib/ctrees";
export const maxDuration = 60;
import { vegetation } from "@/lib/vegetation";
// Per-worker burst bound. Use an authenticated gateway for customer installations.
let busy = 0;
let budget = 30;
let last = Date.now();
export async function POST(req: Request) {
  const reply = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply({ error: "Use GeoJSON." }, 415);
  if (Number(req.headers.get("content-length")) > 65000)
    return reply({ error: "Simplify the boundary." }, 413);
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return reply({ error: "Open Bull to run the screen." }, 403);
  let shape;
  try {
    const data = await req.text();
    if (data.length > 65000)
      return reply({ error: "Simplify the boundary." }, 413);
    shape = readShape(JSON.parse(data));
  } catch (err) {
    return reply(
      {
        error:
          err instanceof Error && err.constructor === Error
            ? err.message
            : "Invalid parcel geometry.",
      },
      422,
    );
  }
  const now = Date.now();
  budget = Math.min(30, budget + (now - last) / 2000);
  last = now;
  if (busy >= 3 || budget < 1)
    return reply({ error: "This server is busy. Retry in a minute." }, 429);
  busy++;
  budget--;
  try {
    return reply(
      new URL(req.url).searchParams.get("layer") === "vegetation"
        ? await vegetation(shape)
        : await analyze(shape),
    );
  } catch (e) {
    const issue = e instanceof Error ? e.message : "";
    if (/^(Too few usable|No woody|Area check|No clear)/.test(issue))
      return reply({ error: issue }, 422);
    console.error(
      "Raster read failed",
      e instanceof Error ? e.name : "unknown",
    );
    return reply(
      {
        error:
          "Satellite data is temporarily unavailable. Your boundary is still here. Retry in a moment.",
      },
      503,
    );
  } finally {
    busy--;
  }
}

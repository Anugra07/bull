import { readShape } from "@/lib/parcel";
import { analyze } from "@/lib/ctrees";
export const maxDuration = 60;
import { vegetation, interval } from "@/lib/vegetation";
// Per-worker burst bound. Use an authenticated gateway for customer installations.
import { maxBytes, readBody, workerPool } from "@/lib/traffic";
const schedule = workerPool(3);
let budget = 30;
let last = Date.now();
export async function POST(req: Request) {
  const reply = (body: unknown, status = 200) =>
    Response.json(body, {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 || status === 503 ? { "Retry-After": "15" } : {}),
      },
    });
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply({ error: "Use GeoJSON." }, 415);
  if (Number(req.headers.get("content-length")) > maxBytes)
    return reply({ error: "Simplify the boundary." }, 413);
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return reply({ error: "Open Bull to run the screen." }, 403);
  const layer = new URL(req.url).searchParams.get("layer");
  if (layer !== null && layer !== "vegetation" && layer !== "biomass")
    return reply({ error: "Unknown analysis layer." }, 400);
  const params = new URL(req.url).searchParams;
  const period = {
    year: Number(params.get("year") ?? 2025),
    quarter: Number(params.get("quarter") ?? 0),
  };
  try {
    interval(period);
  } catch {
    return reply({ error: "Invalid observation period." }, 400);
  }
  let shape;
  try {
    const data = await readBody(req);
    if (data === null) return reply({ error: "Simplify the boundary." }, 413);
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
  const unavailable = () =>
    reply({ error: "Server busy. Try again in 15 seconds." }, 429);
  if (budget < 1) return unavailable();
  budget--;
  const optical = layer === "vegetation";
  const result = schedule(
    JSON.stringify([optical ? period : null, shape]),
    () => (optical ? vegetation(shape, period) : analyze(shape)),
  );
  if (!result) return unavailable();
  try {
    return reply(await result);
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
          "Satellite data is temporarily unavailable. Your boundary is still here. Retry in 15 seconds.",
      },
      503,
    );
  }
}

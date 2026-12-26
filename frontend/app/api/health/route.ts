export function GET() {
  return Response.json(
    {
      service: "bull",
      version: "2.0.0",
      status: "ok",
      latestBiomassYear: 2025,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

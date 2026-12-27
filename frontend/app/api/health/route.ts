export function GET() {
  return Response.json(
    {
      service: "bull",
      version: "2.4.0",
      status: "ok",
      latestBiomassYear: 2025,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

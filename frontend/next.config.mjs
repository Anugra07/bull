export default {
  poweredByHeader: false,
  serverExternalPackages: ["geotiff"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'; connect-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; font-src 'self'",
          },
          {
            key: "Permissions-Policy",
            value: "geolocation=(), camera=(), microphone=()",
          },
        ],
      },
    ];
  },
  async redirects() {
    return ["/login", "/signup", "/dashboard", "/projects/:id"].map(
      (source) => ({ source, destination: "/saved", permanent: false }),
    );
  },
};

import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";
import { fileURLToPath } from "node:url";

export default function config(phase: string): NextConfig {
  let distDir = process.env.CRAVZO_PLAYWRIGHT === "1" ? ".next-test" : ".next";
  if (phase === PHASE_DEVELOPMENT_SERVER) distDir = ".next-dev";

  return {
    devIndicators: false,
    poweredByHeader: false,
    async headers() {
      return [
        { source: "/:path*", headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ] },
        { source: "/auth/confirm", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      ];
    },
    distDir,
    images: { localPatterns: [{ pathname: "/food/**", search: "" }] },
    outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  };
}

import type { NextConfig } from "next";

const AGENTIFY_URL = process.env.AGENTIFY_URL ?? "http://localhost:3000";
const AGENTIFY_SITE = process.env.AGENTIFY_SITE ?? "arch-store";

const config: NextConfig = {
  // ── AgentifyThis install: this is the only line a site owner adds. ──
  // Serves the agent interface at /agents on this site's own domain.
  async rewrites() {
    return [
      { source: "/agents", destination: `${AGENTIFY_URL}/gateway/${AGENTIFY_SITE}` },
      { source: "/agents/:path*", destination: `${AGENTIFY_URL}/gateway/${AGENTIFY_SITE}/:path*` },
    ];
  },
};
export default config;

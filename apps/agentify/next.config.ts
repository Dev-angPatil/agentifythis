import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@agentify/core"],
  serverExternalPackages: ["playwright", "playwright-core", "jsdom", "@mozilla/readability", "turndown"],
};
export default config;

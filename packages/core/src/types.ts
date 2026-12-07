import { z } from "zod";

/** Safety class decides what the policy engine requires before a tool runs. */
export const Safety = z.enum(["read", "write", "danger"]);
export type Safety = z.infer<typeof Safety>;

/** A single input parameter of a tool (flat — agents handle flat args best). */
export const Param = z.object({
  name: z.string(),
  type: z.enum(["string", "number", "integer", "boolean"]),
  description: z.string().default(""),
  required: z.boolean().default(false),
  /** Where the value goes in the HTTP request. */
  in: z.enum(["path", "query", "body"]),
  enum: z.array(z.string()).optional(),
});
export type Param = z.infer<typeof Param>;

/** How a tool maps onto the site's real HTTP API. */
export const HttpBinding = z.object({
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  /** Path template relative to the site origin, e.g. /api/products/:id */
  path: z.string().startsWith("/"),
  /**
   * Session variables: values captured from responses (e.g. cartId) and
   * injected automatically into later calls. Hidden from the agent's input schema.
   */
  sessionParams: z.array(z.string()).default([]),
});
export type HttpBinding = z.infer<typeof HttpBinding>;

/** For danger tools: how to learn the money at stake before running. */
export const CostProbe = z.object({
  method: z.literal("GET"),
  path: z.string().startsWith("/"),
  /** Dot path into the JSON response, e.g. "total". */
  field: z.string(),
});
export type CostProbe = z.infer<typeof CostProbe>;

export const Tool = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]{1,63}$/, "snake_case tool name"),
  title: z.string(),
  description: z.string(),
  safety: Safety,
  enabled: z.boolean().default(true),
  params: z.array(Param).default([]),
  http: HttpBinding,
  costProbe: CostProbe.optional(),
  /** Where this tool was discovered (for the review UI). */
  source: z.enum(["network", "form", "manual"]).default("manual"),
});
export type Tool = z.infer<typeof Tool>;

export const PageInfo = z.object({
  path: z.string(),
  title: z.string(),
  summary: z.string().default(""),
});
export type PageInfo = z.infer<typeof PageInfo>;

export const Manifest = z.object({
  version: z.number().int().default(1),
  site: z.object({
    id: z.string(),
    name: z.string(),
    origin: z.string().url(),
    description: z.string().default(""),
  }),
  pages: z.array(PageInfo).default([]),
  tools: z.array(Tool),
  generatedBy: z.enum(["manual", "heuristic", "llm"]).default("manual"),
  generatedAt: z.string().default(() => new Date().toISOString()),
});
export type Manifest = z.infer<typeof Manifest>;

// ---------- Scanner output ----------

export interface ScannedForm {
  pagePath: string;
  action: string;
  method: string;
  id?: string;
  name?: string;
  heading?: string;
  submitText?: string;
  fields: {
    name: string;
    type: string;
    required: boolean;
    label?: string;
    options?: string[];
  }[];
}

export interface ScannedApiCall {
  method: string;
  url: string; // full URL as observed
  path: string;
  query: Record<string, string>;
  body?: unknown;
  status: number;
  responseSample?: unknown;
  trigger: string; // what interaction caused it
  /** Set by the REST probe: this item endpoint belongs to that collection path. */
  itemOf?: string;
}

export interface ScannedPage {
  path: string;
  title: string;
  markdown: string;
  htmlTokens: number;
  markdownTokens: number;
  jsonLdTypes: string[];
}

export interface ScanResult {
  origin: string;
  siteName: string;
  description: string;
  pages: ScannedPage[];
  forms: ScannedForm[];
  apiCalls: ScannedApiCall[];
  /** Cookies the site sets from its API (e.g. cartId) — treated as session state. */
  sessionCookies: string[];
  startedAt: string;
  finishedAt: string;
}

export type ScanEvent =
  | { type: "status"; message: string; warning?: boolean }
  | { type: "page"; path: string; title: string }
  | { type: "form"; pagePath: string; action: string; method: string }
  | { type: "api"; method: string; path: string; trigger: string }
  | { type: "tool"; name: string; safety: Safety }
  | { type: "done"; manifest: Manifest }
  | { type: "error"; message: string };

// ---------- Trust layer ----------

export interface AgentIdentity {
  keyId: string;
  agentName: string;
  onBehalfOf: string;
  scopes: Safety[];
  spendLimit: number; // in site currency; danger tools over this need approval
}

export type PolicyDecision =
  | { action: "allow"; reason: string }
  | { action: "deny"; reason: string }
  | { action: "approve"; reason: string };

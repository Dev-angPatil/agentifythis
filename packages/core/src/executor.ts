import type { Manifest, Tool } from "./types";

export type Session = Record<string, string>;

export interface ExecResult {
  ok: boolean;
  status: number;
  data: unknown;
  /** Session values captured from this response (e.g. a new cartId). */
  captured: Session;
}

function getPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

function coerce(value: unknown, type: string): unknown {
  if (value === undefined || value === null || value === "") return value;
  if (type === "number" || type === "integer") {
    const n = Number(value);
    return Number.isFinite(n) ? n : value;
  }
  if (type === "boolean") return value === true || value === "true";
  return String(value);
}

/** All session variable names used anywhere in the manifest. */
export function sessionKeys(manifest: Manifest): string[] {
  return [...new Set(manifest.tools.flatMap((t) => t.http.sessionParams))];
}

function buildUrl(origin: string, pathTemplate: string, pathVals: Record<string, unknown>, query: Record<string, unknown>) {
  const path = pathTemplate.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_, k) => encodeURIComponent(String(pathVals[k] ?? "")));
  const url = new URL(path, origin);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  return url;
}

/** Look up how much money a danger tool would move, using its cost probe. */
export async function probeCost(manifest: Manifest, tool: Tool, session: Session): Promise<number | null> {
  if (!tool.costProbe) return null;
  try {
    const url = buildUrl(manifest.site.origin, tool.costProbe.path, session, session);
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const n = Number(getPath(await res.json(), tool.costProbe.field));
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** Execute a tool against the site's real HTTP API. */
export async function executeTool(
  manifest: Manifest,
  tool: Tool,
  args: Record<string, unknown>,
  session: Session,
  extraHeaders: Record<string, string> = {},
): Promise<ExecResult> {
  const pathVals: Record<string, unknown> = {};
  const query: Record<string, unknown> = {};
  const body: Record<string, unknown> = {};

  for (const p of tool.params) {
    const v = coerce(args[p.name], p.type);
    if (v === undefined || v === "") continue;
    (p.in === "path" ? pathVals : p.in === "query" ? query : body)[p.name] = v;
  }
  // Inject session variables (e.g. cartId) — the agent never has to juggle them.
  for (const s of tool.http.sessionParams) {
    if (session[s] === undefined) continue;
    if (tool.http.path.includes(`:${s}`)) pathVals[s] = session[s];
    else if (tool.http.method === "GET" || tool.http.method === "DELETE") query[s] = session[s];
    else body[s] = session[s];
  }

  const url = buildUrl(manifest.site.origin, tool.http.path, pathVals, query);
  const hasBody = !["GET", "DELETE"].includes(tool.http.method);
  const res = await fetch(url, {
    method: tool.http.method,
    headers: { accept: "application/json", ...(hasBody ? { "content-type": "application/json" } : {}), ...extraHeaders },
    body: hasBody ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    /* non-JSON response — return raw text */
  }

  const captured: Session = {};
  if (data && typeof data === "object") {
    for (const k of sessionKeys(manifest)) {
      const v = (data as Record<string, unknown>)[k];
      if (typeof v === "string" || typeof v === "number") captured[k] = String(v);
    }
  }
  return { ok: res.ok, status: res.status, data, captured };
}

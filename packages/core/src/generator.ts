import { generateObject, type LanguageModel } from "ai";
import { z } from "zod";
import { Manifest, type Param, type ScanResult, type ScannedApiCall, type ScannedForm, type Tool } from "./types";

const DANGER = /(checkout|order|pay|purchase|buy|subscribe|transfer|withdraw|delete[-_]?account)/i;

// ───────────────────────── helpers ─────────────────────────

const singular = (w: string) => w.replace(/ies$/, "y").replace(/(s|x|z|ch|sh)es$/, "$1").replace(/s$/, "");
const snake = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "_$1").slice(0, 60) || "action";

function resourceOf(path: string) {
  const segs = path.split("/").filter((s) => s && s !== "api" && !/^v\d+$/.test(s) && !s.startsWith(":"));
  return segs[segs.length - 1] ?? "item";
}

function inferType(v: unknown): Param["type"] {
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  if (typeof v === "boolean") return "boolean";
  if (typeof v === "string" && /^-?\d+$/.test(v) && v.length < 10) return "integer";
  return "string";
}

const FIELD_TYPE: Record<string, Param["type"]> = { number: "number", range: "number", checkbox: "boolean" };

interface Endpoint {
  method: string;
  path: string; // templated
  calls: ScannedApiCall[];
  forms: ScannedForm[];
}

/** Group observed calls + forms into endpoints with templated paths (/api/products/:id). */
function collectEndpoints(scan: ScanResult): Endpoint[] {
  const map = new Map<string, Endpoint>();
  const add = (method: string, path: string) => {
    const key = `${method} ${path}`;
    if (!map.has(key)) map.set(key, { method, path, calls: [], forms: [] });
    return map.get(key)!;
  };
  for (const c of scan.apiCalls) {
    if (c.status >= 400) continue;
    const path = c.itemOf ? `${c.itemOf.replace(/\/$/, "")}/:id` : c.path;
    add(c.method, path).calls.push(c);
  }
  for (const f of scan.forms) {
    if (f.method === "GET") continue; // GET forms navigate to HTML pages (search UI) — the API behind them is captured via network
    add(f.method, f.action).forms.push(f);
  }
  return [...map.values()];
}

function buildParams(ep: Endpoint, sessionKeys: Set<string>): Param[] {
  const params = new Map<string, Param>();
  const put = (p: Param) => {
    if (sessionKeys.has(p.name)) return;
    const prev = params.get(p.name);
    params.set(p.name, prev ? { ...prev, ...p, required: prev.required && p.required, enum: p.enum ?? prev.enum } : p);
  };

  // Path params
  for (const m of ep.path.matchAll(/:(\w+)/g))
    put({ name: m[1], type: "string", in: "path", required: true, description: `${singular(resourceOf(ep.path))} id` });

  // Query params: union across calls, collect enum-like values (e.g. sort)
  const qValues = new Map<string, Set<string>>();
  for (const c of ep.calls) for (const [k, v] of Object.entries(c.query)) (qValues.get(k) ?? qValues.set(k, new Set()).get(k)!).add(v);
  for (const [k, vals] of qValues) {
    const looksEnum = vals.size >= 2 && [...vals].every((v) => /^[a-z_]+$/.test(v)) && k !== "q";
    put({
      name: k,
      type: inferType([...vals][0]),
      in: ep.method === "GET" || ep.method === "DELETE" ? "query" : "body",
      required: ep.method === "DELETE" && !sessionKeys.has(k),
      description: k === "q" ? "Free-text search query" : "",
      enum: looksEnum ? [...vals] : undefined,
    });
  }

  // JSON bodies observed on the network
  const bodies = ep.calls.map((c) => c.body).filter((b): b is Record<string, unknown> => !!b && typeof b === "object");
  for (const b of bodies)
    for (const [k, v] of Object.entries(b)) {
      const type = inferType(v);
      put({ name: k, type, in: "body", required: type === "string" && bodies.every((x) => k in x), description: "" });
    }

  // Form fields
  for (const f of ep.forms)
    for (const fld of f.fields) {
      if (fld.type === "hidden" && bodies.length === 0 && !fld.name.toLowerCase().endsWith("id")) continue;
      put({
        name: fld.name,
        type: FIELD_TYPE[fld.type] ?? "string",
        in: "body",
        required: fld.required || fld.type === "hidden",
        description: [fld.label, fld.type === "date" ? "(YYYY-MM-DD)" : fld.type === "email" ? "(email address)" : ""].filter(Boolean).join(" "),
        enum: fld.options?.length ? fld.options : undefined,
      });
    }
  return [...params.values()];
}

function nameAndTitle(ep: Endpoint, params: Param[]): { name: string; title: string } {
  const res = resourceOf(ep.path);
  const one = singular(res);
  const form = ep.forms[0];
  if (form?.submitText) return { name: snake(form.submitText), title: form.submitText };
  // A click names the endpoint only for writes; GETs fired after a click are just refreshes.
  const click = ep.method === "GET" ? undefined : ep.calls.map((c) => c.trigger.match(/^click "([^"]+)"/)?.[1]).find(Boolean);
  if (click) {
    const n = snake(click);
    return n.includes(one) ? { name: n, title: click } : { name: `${n}_${n.startsWith("add") ? "to" : "from"}_${one}`, title: `${click} (${one})` };
  }
  if (ep.method === "GET") {
    if (ep.path.includes(":")) return { name: `get_${one}`, title: `Get ${one} details` };
    if (params.some((p) => p.name === "q")) return { name: `search_${res}`, title: `Search ${res}` };
    if (res === one) return { name: `view_${one}`, title: `View ${one}` };
    return { name: `list_${res}`, title: `List ${res}` };
  }
  const verb = { POST: "create", PUT: "update", PATCH: "update", DELETE: "delete" }[ep.method] ?? "call";
  return { name: `${verb}_${one}`, title: `${verb[0].toUpperCase()}${verb.slice(1)} ${one}` };
}

function describe(ep: Endpoint, title: string, safety: Tool["safety"]) {
  const form = ep.forms[0];
  const call = ep.calls[0];
  const click = call?.trigger.match(/^click "([^"]+)"/)?.[1];
  const origin = form
    ? `Equivalent to submitting the "${form.heading || title}" form on ${form.pagePath}.`
    : call?.itemOf
      ? `Detail endpoint for items returned by ${call.itemOf}.`
      : click && ep.method !== "GET"
        ? `Equivalent to clicking "${click}" on the website.`
        : call
          ? `The data the website loads on ${call.trigger.replace(/^(load|type .* into search on|select .* on) /, "")}.`
          : "";
  const sample = ep.calls.find((c) => c.responseSample && typeof c.responseSample === "object")?.responseSample as Record<string, unknown> | undefined;
  const returns = sample ? ` Returns JSON with: ${Object.keys(sample).slice(0, 8).join(", ")}.` : "";
  const warn = safety === "danger" ? " Performs a real transaction; may require human approval." : "";
  return `${title}. ${origin}${returns}${warn}`;
}

// ───────────────────────── heuristic generator ─────────────────────────

/** Deterministic scan → manifest. Works offline, no LLM needed. */
export function heuristicManifest(scan: ScanResult, siteId: string): Manifest {
  const endpoints = collectEndpoints(scan);
  // Session keys: cookies the API sets whose names also appear as response fields (cartId).
  const sessionKeys = new Set(
    scan.sessionCookies.filter((c) => scan.apiCalls.some((a) => a.responseSample && typeof a.responseSample === "object" && c in (a.responseSample as object))),
  );

  const tools: Tool[] = [];
  for (const ep of endpoints) {
    const params = buildParams(ep, sessionKeys);
    const { name, title } = nameAndTitle(ep, params);
    const formText = ep.forms.map((f) => `${f.heading} ${f.submitText}`).join(" ");
    const safety: Tool["safety"] = DANGER.test(`${ep.path} ${formText}`) ? "danger" : ep.method === "GET" ? "read" : "write";
    // An endpoint uses the session if it returns session data (cart endpoints) or is a transaction
    // (checkout reads the cart from the session cookie).
    const sessionParams = [...sessionKeys].filter(
      (k) => safety === "danger" || ep.calls.some((c) => c.responseSample && typeof c.responseSample === "object" && k in (c.responseSample as object)),
    );

    let uniqueName = name;
    for (let i = 2; tools.some((t) => t.name === uniqueName); i++) uniqueName = `${name}_${i}`;
    tools.push({
      name: uniqueName,
      title,
      description: describe(ep, title, safety),
      safety,
      enabled: true,
      params,
      http: { method: ep.method as Tool["http"]["method"], path: ep.path, sessionParams },
      source: ep.forms.length ? "form" : "network",
    });
  }

  // Cost probe for danger tools: a session-aware GET that returns a numeric total.
  const totalEndpoint = endpoints.find(
    (e) => e.method === "GET" && e.calls.some((c) => typeof (c.responseSample as Record<string, unknown>)?.total === "number") && [...sessionKeys].length,
  );
  for (const t of tools)
    if (t.safety === "danger" && totalEndpoint) t.costProbe = { method: "GET", path: totalEndpoint.path, field: "total" };

  const order = { read: 0, write: 1, danger: 2 };
  tools.sort((a, b) => order[a.safety] - order[b.safety]);

  return Manifest.parse({
    version: 1,
    site: { id: siteId, name: scan.siteName, origin: scan.origin, description: scan.description },
    pages: scan.pages.map((p) => ({
      path: p.path,
      title: p.title,
      summary: p.markdown.replace(/[#*_>`[\]()!-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140),
    })),
    tools,
    generatedBy: "heuristic",
  });
}

// ───────────────────────── LLM enrichment ─────────────────────────

const Enrichment = z.object({
  siteDescription: z.string().describe("2 sentences: what the site is and what an agent can do here"),
  tools: z.array(
    z.object({
      originalName: z.string(),
      name: z.string().describe("clear snake_case verb_noun name, e.g. search_products, add_to_cart, place_order"),
      title: z.string(),
      description: z.string().describe("1-3 sentences for an AI agent: when to use it, what it returns, gotchas"),
      safety: z.enum(["read", "write", "danger"]).describe("read = no side effects; write = reversible change; danger = money, irreversible or external effects"),
      params: z.array(z.object({ name: z.string(), description: z.string() })),
    }),
  ),
});

/**
 * Let an LLM improve names, descriptions and safety labels. It can only edit what the
 * scanner found — it cannot invent endpoints — and its output is validated before use.
 */
export async function enrichWithLlm(manifest: Manifest, scan: ScanResult, model: LanguageModel): Promise<Manifest> {
  const brief = {
    site: manifest.site,
    pages: scan.pages.map((p) => ({ path: p.path, title: p.title, excerpt: p.markdown.slice(0, 400) })),
    tools: manifest.tools.map((t) => ({
      name: t.name,
      method: t.http.method,
      path: t.http.path,
      safety: t.safety,
      params: t.params.map((p) => ({ name: p.name, type: p.type, in: p.in, enum: p.enum, label: p.description })),
      sampleResponse: JSON.stringify(
        scan.apiCalls.find((c) => c.method === t.http.method && (c.path === t.http.path || c.itemOf))?.responseSample ?? null,
      )?.slice(0, 600),
    })),
  };
  const { object } = await generateObject({
    model,
    schema: Enrichment,
    system:
      "You turn a scanned website into an excellent tool interface for AI agents. Improve names and descriptions so an agent picks the right tool first time. Never mark anything that spends money or is irreversible as less than 'danger'. Keep every tool; do not invent new ones or parameters.",
    prompt: JSON.stringify(brief, null, 2),
  });

  const byName = new Map(object.tools.map((t) => [t.originalName, t]));
  const used = new Set<string>();
  const rank = { read: 0, write: 1, danger: 2 } as const;
  const tools = manifest.tools.map((t) => {
    const e = byName.get(t.name);
    if (!e) return t;
    const name = /^[a-z][a-z0-9_]{1,63}$/.test(e.name) && !used.has(e.name) ? e.name : t.name;
    used.add(name);
    return {
      ...t,
      name,
      title: e.title || t.title,
      description: e.description || t.description,
      // The LLM may only make safety stricter, never looser.
      safety: rank[e.safety] > rank[t.safety] ? e.safety : t.safety,
      params: t.params.map((p) => ({ ...p, description: e.params.find((x) => x.name === p.name)?.description || p.description })),
    };
  });
  return Manifest.parse({ ...manifest, site: { ...manifest.site, description: object.siteDescription || manifest.site.description }, tools, generatedBy: "llm" });
}

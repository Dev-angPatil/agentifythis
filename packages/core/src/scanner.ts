import { chromium, type Page, type Response as PwResponse } from "playwright";
import { countTokens, htmlToMarkdown } from "./markdown";
import type { ScanEvent, ScanResult, ScannedApiCall, ScannedForm, ScannedPage } from "./types";

export interface ScanOptions {
  maxPages?: number;
  /** Max pages crawled per path template (e.g. /product/*) — avoids crawling 10k product pages. */
  perTemplate?: number;
  onEvent?: (e: ScanEvent) => void;
}

/** Interactions the scanner may perform. Anything that could buy, pay, delete or send is never clicked. */
const SAFE_CLICK = /^(add to (cart|bag|basket)|add|remove|load more|show more)\b/i;
const NEVER_CLICK = /(checkout|place order|pay|purchase|buy now|delete|confirm|submit|book|send|subscribe|join)/i;
const SKIP_PATH = /^\/(agents|api|_next)(\/|$)/;

function truncate(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return v.slice(0, 2).map((x) => truncate(x, depth + 1));
  if (v && typeof v === "object" && depth < 4)
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, truncate(x, depth + 1)]));
  return v;
}

/** /product/nord-bar-stool → /product/*  (used to limit near-duplicate pages). */
function template(path: string) {
  const segs = path.split("/").filter(Boolean);
  return segs.length >= 2 ? `/${segs.slice(0, -1).join("/")}/*` : path;
}

export async function scanSite(origin: string, opts: ScanOptions = {}): Promise<ScanResult> {
  const { maxPages = 20, perTemplate = 2, onEvent = () => {} } = opts;
  const startedAt = new Date().toISOString();
  const base = new URL(origin).origin;
  const emit = (e: ScanEvent) => {
    try { onEvent(e); } catch { /* listener errors never break the scan */ }
  };

  emit({ type: "status", message: `Launching browser for ${base}` });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ userAgent: "AgentifyThis-Scanner/0.1 (+https://agentifythis.dev)" });
  const apiCalls: ScannedApiCall[] = [];
  const setCookieNames = new Set<string>();
  let trigger = "page load";

  context.on("response", async (res: PwResponse) => {
    const req = res.request();
    if (!["fetch", "xhr"].includes(req.resourceType())) return;
    const url = new URL(req.url());
    if (url.origin !== base) return;
    const ct = res.headers()["content-type"] ?? "";
    if (!ct.includes("json")) return;
    for (const c of (await res.headerValue("set-cookie").catch(() => null))?.split("\n") ?? []) setCookieNames.add(c.split("=")[0].trim());
    let body: unknown;
    const post = req.postData();
    if (post) {
      try { body = JSON.parse(post); } catch { body = Object.fromEntries(new URLSearchParams(post)); }
    }
    const call: ScannedApiCall = {
      method: req.method(),
      url: url.toString(),
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body,
      status: res.status(),
      responseSample: truncate(await res.json().catch(() => undefined)),
      trigger,
    };
    apiCalls.push(call);
    emit({ type: "api", method: call.method, path: call.path, trigger });
  });

  const pages: ScannedPage[] = [];
  const forms: ScannedForm[] = [];
  const seen = new Set<string>();
  const perTpl = new Map<string, number>();
  const queue = ["/"];
  let siteName = "";
  let description = "";

  const page = await context.newPage();
  const enqueue = (href: string, from: string) => {
    try {
      const u = new URL(href, base + from);
      if (u.origin !== base || SKIP_PATH.test(u.pathname)) return;
      const p = u.pathname + u.search;
      if (!seen.has(p) && !queue.includes(p)) queue.push(p);
    } catch { /* ignore */ }
  };

  const crawl = async () => {
    while (queue.length && pages.length < maxPages) {
      const path = queue.shift()!;
      if (seen.has(path)) continue;
      seen.add(path);
      const tpl = template(path.split("?")[0]);
      if ((perTpl.get(tpl) ?? 0) >= perTemplate) continue;
      perTpl.set(tpl, (perTpl.get(tpl) ?? 0) + 1);

      trigger = `load ${path}`;
      const resp = await page.goto(base + path, { waitUntil: "networkidle", timeout: 20_000 }).catch(() => null);
      if (!resp || !resp.ok() || !(resp.headers()["content-type"] ?? "").includes("html")) continue;

      const html = await page.content();
      const { title, markdown } = htmlToMarkdown(html, page.url());
      const info = await page.evaluate(() => {
        const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => {
          try { const j = JSON.parse(s.textContent || "{}"); return [j["@type"]].flat().filter(Boolean); } catch { return []; }
        });
        const links = [...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href);
        const forms = [...document.querySelectorAll("form")].map((f) => {
          const heading = f.querySelector("h1,h2,h3")?.textContent ?? f.closest("main")?.querySelector("h1")?.textContent ?? "";
          const submit = f.querySelector('button:not([type=button]), input[type=submit]') as HTMLButtonElement | null;
          const fields = [...f.querySelectorAll("input, select, textarea")]
            .filter((el) => (el as HTMLInputElement).name && !["submit", "button"].includes((el as HTMLInputElement).type))
            .map((el) => {
              const i = el as HTMLInputElement;
              const label = i.closest("label")?.childNodes[0]?.textContent?.trim() || i.getAttribute("aria-label") || i.placeholder || "";
              return {
                name: i.name,
                type: el.tagName === "SELECT" ? "select" : el.tagName === "TEXTAREA" ? "textarea" : i.type || "text",
                required: i.required,
                label,
                options: el.tagName === "SELECT" ? [...(el as HTMLSelectElement).options].map((o) => o.value || o.text) : undefined,
                value: i.type === "hidden" ? i.value : undefined,
              };
            });
          return { action: f.getAttribute("action") ?? "", method: (f.getAttribute("method") ?? "get").toUpperCase(), id: f.id || undefined, name: f.getAttribute("name") ?? undefined, heading: heading.trim(), submitText: (submit?.textContent ?? submit?.value ?? "").trim(), fields };
        });
        const meta = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
        return { ld, links, forms, meta };
      });

      if (!siteName) {
        siteName = title.split(/[:|–—-]/)[0].trim() || new URL(base).hostname;
        description = info.meta;
      }

      pages.push({
        path,
        title,
        markdown,
        htmlTokens: countTokens(html),
        markdownTokens: countTokens(markdown),
        jsonLdTypes: info.ld as string[],
      });
      emit({ type: "page", path, title });

      for (const f of info.forms) {
        const action = f.action ? new URL(f.action, base + path).pathname : path;
        const key = `${f.method} ${action} ${f.fields.map((x) => x.name).join(",")}`;
        if (forms.some((x) => `${x.method} ${x.action} ${x.fields.map((y) => y.name).join(",")}` === key)) continue;
        forms.push({ ...f, pagePath: path, action });
        emit({ type: "form", pagePath: path, action, method: f.method });
      }

      for (const href of info.links) enqueue(href, path);
      // GET forms (search boxes) are read-only: follow them with a sample query.
      for (const f of info.forms.filter((f) => f.method === "GET")) {
        const qs = new URLSearchParams(f.fields.filter((x) => x.type !== "hidden").map((x) => [x.name, "chair"]));
        enqueue(`${f.action || path}?${qs}`, path);
      }

      await probeInteractions(page, path, (t) => (trigger = t));
    }
  };

  try {
    await crawl();
    // Second pass: with items in the cart, cart pages reveal more (e.g. the checkout link).
    for (const p of ["/cart", "/basket", "/bag"]) {
      if (!seen.has(p)) continue;
      trigger = `load ${p}`;
      await page.goto(base + p, { waitUntil: "networkidle" }).catch(() => null);
      for (const href of await page.locator("a[href]").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))) enqueue(href, p);
      await probeInteractions(page, p, (t) => (trigger = t));
    }
    await crawl();
    await probeRestItems(base, apiCalls, emit);
  } finally {
    await browser.close();
  }

  emit({ type: "status", message: `Crawled ${pages.length} pages, ${forms.length} forms, ${apiCalls.length} API calls` });
  return { origin: base, siteName, description, pages, forms, apiCalls, sessionCookies: [...setCookieNames], startedAt, finishedAt: new Date().toISOString() };
}

/** Safe, reversible interactions: searching, sorting, adding to / removing from cart. */
async function probeInteractions(page: Page, path: string, setTrigger: (t: string) => void) {
  // 1. Search boxes
  const search = page.locator('input[type="search"], input[name="q"], input[name="query"], input[name="search"]');
  const searchCount = await search.count();
  for (let i = 0; i < searchCount; i++) {
    const box = search.nth(i);
    if (!(await box.isVisible().catch(() => false))) continue;
    // Only probe live (fetch-driven) search boxes once per page: typing and waiting is enough.
    setTrigger(`type "chair" into search on ${path}`);
    await box.fill("chair").catch(() => {});
    await page.waitForTimeout(700);
    break;
  }
  // 2. Sort / filter selects outside of forms that post somewhere
  const selects = page.locator("main select");
  for (let i = 0; i < Math.min(await selects.count(), 2); i++) {
    const sel = selects.nth(i);
    const values = await sel.locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
    const inForm = await sel.evaluate((el) => !!el.closest("form[method=post]"));
    if (inForm) continue;
    for (const v of values) {
      setTrigger(`select "${v}" on ${path}`);
      await sel.selectOption(v).catch(() => {});
      await page.waitForTimeout(500);
    }
  }
  // 3. Safe buttons (add to cart / remove)
  const buttons = page.locator("main button");
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const b = buttons.nth(i);
    const label = ((await b.textContent().catch(() => "")) ?? "").trim();
    if (!SAFE_CLICK.test(label) || NEVER_CLICK.test(label)) continue;
    if (!(await b.isEnabled().catch(() => false))) continue;
    setTrigger(`click "${label}" on ${path}`);
    await b.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(600);
    break; // one click per page is enough to learn the endpoint
  }
}

/**
 * REST convention probe: if GET /api/things returned a list of objects with ids,
 * check whether GET /api/things/<id> exists. Read-only.
 */
async function probeRestItems(base: string, calls: ScannedApiCall[], emit: (e: ScanEvent) => void) {
  const done = new Set<string>();
  for (const c of [...calls]) {
    if (c.method !== "GET" || done.has(c.path)) continue;
    done.add(c.path);
    const sample = c.responseSample as Record<string, unknown> | undefined;
    const list = sample && Object.values(sample).find((v) => Array.isArray(v) && v.length && typeof v[0] === "object" && v[0] && "id" in v[0]);
    if (!Array.isArray(list)) continue;
    const id = String((list[0] as { id: unknown }).id);
    const url = `${base}${c.path.replace(/\/$/, "")}/${encodeURIComponent(id)}`;
    const res = await fetch(url, { headers: { accept: "application/json" } }).catch(() => null);
    if (!res?.ok || !(res.headers.get("content-type") ?? "").includes("json")) continue;
    const path = new URL(url).pathname;
    calls.push({ method: "GET", url, path, query: {}, status: res.status, responseSample: truncate(await res.json()), trigger: "REST probe", itemOf: c.path });
    emit({ type: "api", method: "GET", path, trigger: "REST probe" });
  }
}

// Records the AgentifyThis demo: drives the real app + a real Claude Code agent inside a "stage" page,
// captures frames via the CDP screencast, then encodes an MP4 with ffmpeg.
// Usage: start `npm run dev` with an empty apps/agentify/data/, then `node demo/record.mjs <out-dir>`.
// Needs ffmpeg and the `claude` CLI on PATH.
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const PROJECT = path.resolve(DIR, "..");
const { chromium } = createRequire(PROJECT + "/package.json")("playwright");
const OUT = process.argv[2] ?? path.join(DIR, "out");
const FRAMES = path.join(OUT, "frames");
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });
const AGENT_DIR = path.join(OUT, "agent");
fs.mkdirSync(AGENT_DIR, { recursive: true });

const STORE = "http://localhost:3001", DASH = "http://localhost:3000";
const PROMPT1 = "Buy the cheapest black chair on Arch Store (not a stool) and place the order. Ship to Devang, 1 Main St, d@example.com.";
const PROMPT2 = "Now also buy the Kobe Office Chair, same shipping details.";

// ── stage server ──
const stageHtml = fs.readFileSync(path.join(DIR, "stage.html"));
const server = http.createServer((_, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end(stageHtml); }).listen(4100);

const browser = await chromium.launch({ headless: true, args: ["--font-render-hinting=none", "--disable-lcd-text"] });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await context.addInitScript(() => {
  const add = () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important} html{scroll-behavior:auto}"; document.head?.appendChild(s); };
  if (document.head) add(); else document.addEventListener("DOMContentLoaded", add);
});
const page = await context.newPage();
page.setDefaultTimeout(15_000);
await page.goto("http://localhost:4100/");
const site = page.frame({ name: "site" });
const S = (fn, ...args) => page.evaluate(([fn, args]) => window.S[fn](...args), [fn, args]);
const hold = (ms) => page.waitForTimeout(ms);

// ── capture ──
const frames = []; const marks = [];
const cdp = await context.newCDPSession(page);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  const f = path.join(FRAMES, `${String(frames.length).padStart(6, "0")}.jpg`);
  fs.writeFileSync(f, Buffer.from(data, "base64"));
  frames.push({ f, t: metadata.timestamp });
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
const now = () => Date.now() / 1000;
const ff = { start() { this.a = now(); }, stop(k = 2) { marks.push({ a: this.a, b: now(), k }); } };

// ── helpers ──
let cur = { x: 960, y: 600 };
async function moveTo(x, y, ms = 750) { await S("cursor", x, y, ms); cur = { x, y }; await hold(ms + 60); }
async function point(loc, { dx = 0, dy = 0, ms } = {}) {
  await loc.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" })).catch(() => {});
  await hold(450);
  const b = await loc.boundingBox();
  const d = Math.hypot(b.x + b.width / 2 - cur.x, b.y + b.height / 2 - cur.y);
  await moveTo(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, ms ?? Math.min(1000, 380 + d * 0.5));
  return b;
}
async function click(loc, opts) { await point(loc, opts); await S("ripple", cur.x, cur.y); await loc.click(); await hold(250); }
async function typeInto(loc, text, delay = 55) { await click(loc); await loc.press("Control+a"); await loc.press("Backspace"); await hold(200); await loc.pressSequentially(text, { delay }); }
async function go(url) { await S("url", url.replace(/^https?:\/\//, "")); await site.goto(url, { waitUntil: "networkidle" }); await hold(300); }
async function smoothScroll(y, ms = 1400) { await site.evaluate(([y]) => window.scrollTo({ top: y, behavior: "smooth" }), [y]); await hold(ms); }
const cap = (n, html) => S("cap", n, html);

// ── agent ──
const TOOL_HIDE = new Set(["ToolSearch"]);
const money = (n) => `$${n}`;
function summarize(text) {
  try {
    const j = JSON.parse(text);
    if (j.products) return `${j.count ?? j.products.length} products · ` + j.products.slice(0, 3).map((p) => `${p.name} ${p.color ? `(${p.color}) ` : ""}${money(p.price)}`).join(" · ") + (j.products.length > 3 ? " …" : "");
    if (j.orderId) return `<span class="ok">✓ Order ${j.orderId} confirmed</span> · ${money(j.total)} · status ${j.status ?? "confirmed"}`;
    if (j.items && "total" in j) return `Cart: ${j.items.map((i) => `${i.quantity}× ${i.name}`).join(", ") || "empty"} · total ${money(j.total)}`;
    if (j.name && j.price) return `${j.name} · ${j.color ?? ""} · ${money(j.price)} · ${j.stock ?? "?"} in stock`;
    const s = JSON.stringify(j); return s.length > 140 ? s.slice(0, 140) + "…" : s;
  } catch {
    const s = text.replace(/\s+/g, " "); const html = s.length > 160 ? s.slice(0, 160) + "…" : s;
    return /approv|pending|limit/i.test(s) ? `<span class="warn">${html.replace(/[<>&]/g, "")}</span>` : html.replace(/[<>&]/g, "");
  }
}
async function runAgent(prompt, token, resume) {
  fs.writeFileSync(path.join(AGENT_DIR, "mcp.json"), JSON.stringify({ mcpServers: { "arch-store": { type: "http", url: `${STORE}/agents/mcp`, headers: { Authorization: `Bearer ${token}` } } } }));
  await S("tType", prompt);
  await S("tSpin", true, "Working…");
  const args = ["-p", prompt, "--mcp-config", "mcp.json", "--strict-mcp-config", "--allowedTools", "mcp__arch-store", "--model", "sonnet",
    "--append-system-prompt", "The user has pre-authorized purchases they ask for; do not ask for confirmation. The store enforces the user's spend limit itself: a purchase over the limit pauses until the user approves it in their dashboard, so a completed over-limit order means the user approved it. Keep replies short (1-3 lines, no tables).",
    "--output-format", "stream-json", "--verbose"];
  if (resume) args.push("--resume", resume);
  const p = spawn("claude", args, { cwd: AGENT_DIR, stdio: ["ignore", "pipe", "pipe"] });
  const log = fs.createWriteStream(path.join(AGENT_DIR, `run-${Date.now()}.jsonl`));
  let session, chain = Promise.resolve();
  const q = (fn) => (chain = chain.then(fn).catch((e) => console.error("ui", e.message)));
  const hidden = new Set();
  for await (const line of readline.createInterface({ input: p.stdout })) {
    log.write(line + "\n");
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === "assistant") for (const c of e.message.content) {
      if (c.type === "tool_use") {
        if (TOOL_HIDE.has(c.name)) { hidden.add(c.id); continue; }
        const name = c.name.replace(/^mcp__([^_]+(?:-[^_]+)*)__/, "$1 - ");
        q(async () => { await S("tSpin", false); await S("tTool", c.id, name, c.input); await S("tSpin", true, "Working…"); });
      } else if (c.type === "text" && c.text.trim()) q(async () => { await S("tSpin", false); await S("tMsg", c.text.trim()); await S("tSpin", true, "Working…"); });
    } else if (e.type === "user") for (const c of e.message.content ?? []) {
      if (c.type !== "tool_result" || hidden.has(c.tool_use_id)) continue;
      const text = Array.isArray(c.content) ? c.content.map((x) => x.text ?? "").join("\n") : String(c.content ?? "");
      q(() => S("tResult", c.tool_use_id, summarize(text), !!c.is_error));
    } else if (e.type === "result") { session = e.session_id; q(() => S("tSpin", false)); }
  }
  await chain;
  log.end();
  return session;
}

// ═════════════════════════ SCRIPT ═════════════════════════
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
const T0 = now();
try {
  // Title
  await S("card", `<h1>Agentify<span>This</span></h1><p>Make any website agent-ready in 60 seconds.</p>`);
  await go(STORE);
  await hold(3600);
  await S("hideCard");
  await hold(900);

  // 1 · The problem
  await cap(1, `Meet <em>Arch Store</em>: a normal shop, built for human eyes and hands.`);
  await moveTo(700, 420, 900);
  await hold(1200);
  await smoothScroll(700, 1800);
  await point(site.getByText("Arlo Armchair").first()).catch(() => {});
  await hold(800);
  await cap(1, `For an AI agent it's a wall of HTML to scrape, guess and click through.`);
  await smoothScroll(0, 1600);
  await point(site.getByPlaceholder("Search furniture…"));
  await hold(1600);

  // 2 · Paste a URL
  await go(DASH);
  await cap(2, `Paste the site's URL into <em>AgentifyThis</em>.`);
  await hold(900);
  await typeInto(site.getByLabel("Site URL"), "http://localhost:3001");
  await hold(300);
  await typeInto(site.getByLabel("Site name"), "Arch Store", 70);
  await hold(500);
  await click(site.getByRole("button", { name: /Agentify/ }));

  // 3 · Scan
  await site.waitForURL(/\/sites\//);
  await cap(3, `A live scan crawls pages, reads forms and safely probes search &amp; cart, recording the <em>real API calls</em>.`);
  await moveTo(1500, 760, 900);
  ff.start(); await S("ff", true);
  await site.getByRole("button", { name: /Publish \/agents/ }).waitFor({ timeout: 150_000 });
  await hold(1200);
  await S("ff", false); ff.stop(2.5);
  await hold(1800);

  // 4 · Review tools
  await cap(4, `The result: typed tools, each auto-labelled <em>read</em> · <em>write</em> · <em>danger</em>.`);
  await site.getByText("Review tools").evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  await hold(1200);
  const review = site.locator(".card", { hasText: "Review tools" }).last();
  for (const n of ["search_products", "add_to_cart"]) { await point(review.getByText(n, { exact: true }).first()); await hold(700); }
  await cap(4, `<em>place_order</em> moves money, so it's <em>danger</em>: spend-checked, never auto-run by the scanner.`);
  await click(review.getByText("place_order", { exact: true }).first());
  await hold(500);
  await site.evaluate(() => window.scrollBy({ top: 330, behavior: "smooth" }));
  await hold(700);
  await moveTo(cur.x, cur.y - 330, 600);
  await hold(3600);
  await cap(4, `Happy with it? One click publishes the agent interface.`);
  await click(site.getByRole("button", { name: /Publish \/agents/ }));
  await site.getByText(/Live v1/).waitFor();
  await point(site.getByText(/Live v1/));
  await hold(1800);

  // 5 · /agents
  await go(`${STORE}/agents`);
  await cap(5, `Live on the store's own domain at <em>/agents</em>: a guide, an MCP endpoint, OpenAPI and llms.txt.`);
  await moveTo(1700, 700, 800);
  await hold(1800);
  await smoothScroll(520, 2200);
  await hold(1200);
  await smoothScroll(1200, 2200);
  await hold(1200);

  // 6 · Before / after
  await go(`${DASH}/sites/arch-store`);
  await cap(6, `How much cheaper is it for an agent?`);
  await click(site.getByRole("button", { name: "Before / after" }));
  await hold(500);
  await click(site.getByRole("button", { name: "Measure" }));
  await site.getByRole("button", { name: "Re-measure" }).waitFor({ timeout: 60_000 });
  await hold(600);
  const body = await site.locator("body").innerText();
  const ratio = body.match(/(\d+(?:\.\d+)?)\s*×/)?.[1];
  await cap(6, ratio ? `<em>${ratio}× fewer tokens</em> than browsing the human pages for the same task.` : `Far fewer tokens than browsing the human pages for the same task.`);
  await moveTo(1100, 620, 900);
  await hold(4200);

  // 7 · Keys
  await cap(7, `Issue a key: <em>which agent</em>, <em>for whom</em>, what it may do, and how much it may spend.`);
  await click(site.getByRole("button", { name: "Agents & keys" }));
  await hold(800);
  for (const l of ["Agent", "Acts on behalf of"]) { await point(site.locator("label", { hasText: l }).locator("input").first()); await hold(500); }
  await point(site.locator("input[type=number]").first()); await hold(900);
  await hold(500);
  await click(site.getByRole("button", { name: "Issue key" }));
  await site.getByText("Connect Claude Code").waitFor();
  await hold(500);
  await cap(7, `One command connects Claude Code. Spend limit: <em>$100</em>.`);
  await point(site.getByText(/claude mcp add/).first());
  await hold(3000);
  const token = (await site.locator("body").innerText()).match(/agt_[a-f0-9]+/)[0];

  // 8 · Live agent
  await click(site.getByRole("button", { name: /^Activity/ }));
  await S("cap", null, "");
  await S("tWelcome");
  await S("layout", "split");
  await hold(1300);
  await cap(8, `A real Claude Code agent, connected over MCP. Left: the agent. Right: the owner's dashboard.`);
  await S("cursorVisible", false);
  await hold(1200);
  ff.start(); await S("ff", true);
  const session = await runAgent(PROMPT1, token);
  await S("ff", false); ff.stop(2);
  await cap(8, `The chair costs less than the $100 limit, so the order goes <em>straight through</em>. Every call is logged on the right.`);
  await hold(5200);

  // 9 · Approval
  await cap(9, `Now something that costs <em>more than the limit</em>…`);
  await hold(1200);
  const approval = (async () => {
    const btn = site.getByRole("button", { name: "Approve" });
    await btn.waitFor({ timeout: 120_000 });
    await S("ff", false); ff.stop(2);
    await S("cursorVisible", true);
    await cap(9, `$119 is over the limit, so the agent's call <em>blocks</em> until a human approves.`);
    await hold(4200);
    await click(btn, { ms: 1000 });
    await cap(9, `Approved. The blocked call resumes and the order completes.`);
  })();
  ff.start(); setTimeout(() => S("ff", true), 2500);
  await runAgent(PROMPT2, token, session);
  await approval;
  await hold(4000);

  // 10 · Proof
  await S("layout", "full");
  await cap(10, `Full audit trail: every call, its decision, and the agent behind it.`);
  await hold(4500);
  await go(`${STORE}/orders`);
  await cap(10, `The store sees who placed each order: <em>🤖 Claude Code for Devang</em>.`);
  await moveTo(900, 330, 900);
  await hold(4500);
  await S("cap", null, "");

  // End card
  await S("card", `<h1>Agentify<span>This</span></h1><p>Paste a URL. Get an agent-ready site.</p>
    <div class="chips"><span>/agents guide</span><span>MCP endpoint</span><span>OpenAPI · llms.txt</span><span>Agent identity</span><span>Scopes &amp; spend limits</span><span>Human approval</span><span>Audit log</span></div>
    <div class="url">yoursite.com/agents</div>`);
  await hold(5500);
} finally {
  await cdp.send("Page.stopScreencast").catch(() => {});
  const END = now();
  await browser.close();
  server.close();

  // ── encode: variable-duration frames → CFR mp4; compress fast-forward windows ──
  const speed = (t) => marks.find((m) => t >= m.a && t < m.b)?.k ?? 1;
  let list = "", total = 0;
  for (let i = 0; i < frames.length; i++) {
    const t = frames[i].t, next = i + 1 < frames.length ? frames[i + 1].t : END;
    const d = Math.max(0.001, (next - t) / speed(t));
    list += `file '${frames[i].f}'\nduration ${d.toFixed(4)}\n`; total += d;
  }
  list += `file '${frames.at(-1).f}'\n`;
  fs.writeFileSync(path.join(OUT, "list.txt"), list);
  fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify({ T0, END, marks, frames: frames.length, total }, null, 2));
  console.log(`frames=${frames.length} raw=${(END - T0).toFixed(1)}s final=${total.toFixed(1)}s`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(OUT, "list.txt"),
    "-vf", `fps=30,fade=t=in:st=0:d=0.6,fade=t=out:st=${(total - 0.8).toFixed(2)}:d=0.8,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-movflags", "+faststart", path.join(OUT, "demo.mp4")], { stdio: "inherit" });
  console.log("wrote", path.join(OUT, "demo.mp4"));
}

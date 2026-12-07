# AgentifyThis — Implementation Plan

> Paste your URL → get an agent-ready version of your site: a `/agents` page agents can read,
> MCP tools they can call, and a trust layer that controls what they're allowed to do.

## 1. Demo story (3 min)

1. **The problem**: Arch Store (`localhost:3001`) is a normal human site. An agent reading it gets ~40k tokens of HTML soup.
2. **Agentify it**: open the AgentifyThis dashboard (`localhost:3000`), paste `http://localhost:3001`, hit **Scan**. Live progress: pages crawled, forms found, API calls captured, tools generated.
3. **Review & publish**: tools listed with auto safety labels (read / write / danger). Tweak a policy (checkout limit $50). **Publish**.
4. **The agent page**: `localhost:3001/agents` now serves a clean agent guide. The "before/after" panel shows tokens: HTML vs `/agents` (~20× smaller).
5. **Live agent**: Claude Code, connected to `localhost:3001/agents/mcp`, gets "buy me the cheapest black chair under $100". It searches, then adds to the cart in a few tool calls.
6. **Trust moment**: checkout is $120, over the limit, so the dashboard pops an **approval request** (who: "Claude Code for Devang", what, amount). Approve, and the order goes through. The agent's call was blocked until a human approved it.
7. **Audit log + install**: every call is logged per agent. Install = one rewrite line in the site's config.

## 2. Exact features (MVP = must ship; Stretch = if time)

### A. Arch Store — demo target site (`apps/store`, port 3001)
- [MVP] Product catalog (~24 furniture items, seeded JSON): home, category, product detail pages.
- [MVP] Search (`/search?q=`), cart, checkout form, "book a design consultation" form.
- [MVP] Backed by JSON API routes: `GET /api/products`, `GET /api/products/:id`, `POST /api/cart`, `GET /api/cart`, `POST /api/checkout`, `POST /api/bookings`.
- [MVP] JSON-LD `Product` markup on product pages (realistic, helps the scanner).
- [MVP] One-line install: `next.config` rewrite `/agents/:path*` → AgentifyThis gateway.

### B. Scanner (`packages/core/scanner`)
- [MVP] Playwright crawl of same-origin links (max ~25 pages), per page: title, Readability→Markdown (Turndown), links, forms (fields, types, required, action, method), JSON-LD.
- [MVP] **Network capture**: interact with search inputs and buttons (search, add to cart) and record the `fetch`/XHR JSON calls (method, path, query/body shape, sample response). This is what makes the tools *real* rather than guessed.
- [MVP] Streams progress events to the dashboard (SSE).

### C. Generator (`packages/core/generator`)
- [MVP] **LLM mode** (bring-your-own key: Anthropic / OpenAI / Gemini / Groq / OpenRouter via Vercel AI SDK): turns the scan into a site summary, tools (name, description, Zod/JSON-Schema input, HTTP binding) and safety class.
- [MVP] **Heuristic fallback (no key)**: deterministic rules (GET → read, POST to cart/booking → write, POST with payment/checkout/order → danger) so the demo works offline.
- [MVP] Output validated with Zod → saved as a versioned **Agent Manifest** (JSON) in SQLite.
- [MVP] Generates the `/agents` markdown page (llms.txt-compatible) from the manifest.

### D. Agent Gateway (served by `apps/agentify`, proxied under the site's `/agents`)
- [MVP] `GET /agents`: markdown agent guide (site purpose, how to authenticate, tool list, examples).
- [MVP] `GET /agents/llms.txt`, `GET /agents/manifest.json`, `GET /agents/openapi.json`.
- [MVP] `POST /agents/mcp`: MCP server (streamable HTTP, official TS SDK) exposing generated tools, executed against the site's real API.
- [MVP] `GET /agents/pages/<path>`: markdown version of any human page.
- [Stretch] `webmcp.js`: drop-in `<script>` registering the same tools via `@mcp-b/global` for in-browser agents.

### E. Trust layer
- [MVP] **Agent keys**: issued in the dashboard; each has agent name, "acts on behalf of" (user), scopes (`read`, `write`, `danger`) and a spend limit.
- [MVP] **Policy engine**: read → allow; write → allow if scoped; danger → allow if under the spend limit, otherwise **requires human approval**.
- [MVP] **Approval flow**: the tool call blocks (up to ~60s) while the dashboard shows an approve/deny modal. On timeout it returns `pending` with an `approval_id` plus a `check_approval` tool.
- [MVP] **Audit log**: agent, user, tool, args, decision, latency, result status. Live-updating in the dashboard.
- [Stretch] Signed agent identity (HTTP Message Signatures / Web Bot Auth) in place of bearer keys.

### F. Dashboard (`apps/agentify`, port 3000)
- [MVP] Sites → Scan (live progress) → Review tools (toggle, rename, edit description, change safety) → Publish.
- [MVP] Settings: paste an LLM API key and choose a provider (stored locally, never committed).
- [MVP] Agent keys page (create, copy the `claude mcp add` command).
- [MVP] Live activity log and approval modal.
- [MVP] Before/after panel: token count of human HTML vs `/agents` markdown.
- [Stretch] Agent race: a browser-use run vs an MCP run on the same task, side by side (or a pre-recorded clip).

## 3. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript (Node 26) | One language end-to-end |
| Repo | npm workspaces: `apps/store`, `apps/agentify`, `packages/core` | Simple and needs no extra tooling |
| Web apps | Next.js 16 (App Router) + Tailwind v4 | Fast to build, looks polished |
| Crawl | Playwright (Chromium already installed locally) | Forms, clicks, network capture |
| HTML→MD | `@mozilla/readability` + `jsdom` + `turndown` | Clean agent-readable pages |
| MCP | `@modelcontextprotocol/sdk` (streamable HTTP) | Claude Code / Desktop / Cursor connect natively |
| LLM | Vercel AI SDK (`ai` + provider packages) | Bring your own key, swap providers with one setting |
| Validation | Zod | Generated tools must be valid before publish |
| DB | SQLite via Node's built-in `node:sqlite` | Zero setup, no native build |
| Live updates | Server-Sent Events | Scan progress, audit log, approvals |
| Tokens | `gpt-tokenizer` (approximation) | Before/after numbers |

## 4. Repo layout

```
HomingoHack/
├── apps/
│   ├── store/          # Arch Store (demo target), :3001
│   └── agentify/       # Dashboard + gateway API, :3000
├── packages/
│   └── core/           # scanner, generator, manifest types, policy engine, mcp builder
├── PLAN.md
└── README.md           # run instructions + demo script
```

## 5. Timeline (realistic with Claude Code)

| # | Phase | Est. | Done when |
|---|---|---|---|
| 0 | Scaffold workspaces, Next apps, Tailwind, SQLite | 20 min | both apps boot |
| 1 | Arch Store (catalog, search, cart, checkout, booking, API, JSON-LD) | 45 min | can buy a chair by hand |
| 2 | Gateway + hand-written manifest: `/agents`, MCP endpoint, tool executor | 45 min | **Claude Code buys a chair via MCP** ← first demoable milestone |
| 3 | Trust layer: agent keys, policy, approvals, audit log | 40 min | over-limit checkout blocks until approved |
| 4 | Scanner (crawl + forms + network capture) + heuristic generator | 60 min | scan reproduces the hand-written manifest |
| 5 | LLM generator (BYO key) | 25 min | better names/descriptions with a key |
| 6 | Dashboard UI (scan flow, review, keys, log, approval modal, before/after) | 50 min | full demo flow clickable |
| 7 | End-to-end rehearsal, fixes, README, backup recording | 25 min | demo runs 3× clean |
| | **Total** | **~5h 10m** | |

Stretch goals, in priority order: webmcp.js → agent race → signed identity.

**Cut line if behind**: after phase 3 we have a complete demo (with a hand-written manifest).
Phase 4 is the "magic". If it runs long, ship the heuristic generator and skip phase 5.

## 6. Demo-day setup

```bash
npm install && npm run dev          # store :3001, agentify :3000
claude mcp add --transport http arch-store http://localhost:3001/agents/mcp \
  --header "Authorization: Bearer <agent-key-from-dashboard>"
```

## 7. Status (2026-12-07)

| Phase | Status |
|---|---|
| 0 Scaffold | ✅ |
| 1 Arch Store | ✅ catalog, search, cart, checkout, booking, admin orders view |
| 2 Gateway + MCP | ✅ verified with MCP client: search → add → checkout |
| 3 Trust layer | ✅ keys, scopes, spend limit, blocking approval, audit |
| 4 Scanner + heuristic generator | ✅ 9 pages, 4 forms, 5 endpoints → 7 tools, correct safety labels |
| 5 LLM enrichment | ✅ built, **untested until an API key is added** |
| 6 Dashboard | ✅ scan, review/edit, publish, keys, activity, approval modal, before/after (24.2×), install |
| 7 Rehearsal | ⏳ live run with Claude Code; record backup video |
| Stretch: webmcp.js, agent race, signed identity | ⏳ |

# AgentifyThis

**Make any website agent-ready in 60 seconds.** Paste a URL → AgentifyThis scans it, turns its forms and
APIs into tools, and publishes an agent interface at `yoursite.com/agents`: a markdown guide, an MCP
endpoint, OpenAPI and llms.txt. Agent identity, scoped permissions, spend limits, human approval and an
audit log are built in.

```
apps/store      Arch Store, the demo website (Next.js, :3001)
apps/agentify   Dashboard + agent gateway (Next.js, :3000)
packages/core   Scanner (Playwright), generator (heuristic + LLM), MCP server, policy engine
```

## Demo video

[![Demo](demo/poster.png)](demo/agentifythis-demo.mp4)

▶ [Watch the 2.5-minute demo](demo/agentifythis-demo.mp4): scan → tools → publish → a real Claude Code agent buys within its limit, then waits for human approval when over it.

## Run

```bash
npm install
npx playwright install chromium   # first time only
npm run dev                       # store → http://localhost:3001, dashboard → http://localhost:3000
```

An LLM key is required to scan. Add one in step 1 on the dashboard's start page (Anthropic, OpenAI, Gemini, Groq or
OpenRouter): it stays in your browser and is sent only with your own scans. For local development you can set an
environment variable instead (see `.env.example`). If the LLM call fails, the scan says so and falls back to built-in rules.

## Hosted demo (for judges)

One Docker image runs either app (`APP=store` or `APP=agentify`). Deploy it as **two services** from this repo, e.g. on [Railway](https://railway.com) (New Project → Deploy from GitHub repo, then add a second service from the same repo). Give each a public domain, then set:

| Service | Variables |
|---|---|
| dashboard | `APP=agentify` · `ALLOWED_ORIGINS=https://<store domain>` |
| store | `APP=store` · `AGENTIFY_URL=https://<dashboard domain>` |

`ALLOWED_ORIGINS` locks the dashboard to the demo store: the URL box is prefilled and any other URL is refused. `AGENTIFY_URL` is read at build time (it's baked into the store's `/agents` rewrite), so redeploy the store after setting it. The host's `PORT` is used automatically. Data lives in the container and resets on each deploy.

Judges then open the dashboard, add their LLM key in step 1, and follow the demo script above with the public URLs in place of `localhost`.

## Demo script (≈3 min)

1. **Problem:** open http://localhost:3001, a normal store built for eyes and hands.
2. **Agentify:** http://localhost:3000 → URL `http://localhost:3001`, name `Arch Store` → **Agentify ⚡**.
   Watch the live scan: pages, forms, API calls captured while it safely searches and adds items to a cart.
3. **Review:** 7 tools, each auto-labelled read / write / danger. Open `place_order` to show its binding and spend check. **Publish**.
4. **The agent page:** open http://localhost:3001/agents (same domain as the store).
5. **Before/after tab → Measure:** ~24× fewer tokens than browsing the HTML.
6. **Agents & keys:** issue a key for "Claude Code" acting for you, scopes read+write+danger, limit $100. Copy the command:
   ```bash
   claude mcp add --transport http arch-store http://localhost:3001/agents/mcp \
     --header "Authorization: Bearer agt_…"
   ```
7. **Live agent:** in Claude Code: *"Buy me the cheapest black chair from Arch Store. Ship to Devang, 1 Main St, d@example.com."*
   The $72 stool is within the limit and goes straight through.
   Then: *"Now also buy the Kobe Office Chair."* At $119 it's over the limit, so the **approval popup** appears in the dashboard. Approve it and the order completes.
8. **Proof:** the Activity tab shows every call, and http://localhost:3001/orders shows `🤖 Claude Code for Devang`.


## How it works

| Piece | What it does |
|---|---|
| Scanner | Playwright crawl (deduped by URL template), forms + JSON-LD, safe probes (search, sort, add/remove cart) with network capture, REST item probe. Never clicks checkout/pay/delete/submit. |
| Generator | Heuristics: endpoints → typed tools, path templating, session detection (`cartId` cookie), safety classification, cost probe. Optional LLM pass improves names and descriptions and may only make safety *stricter*. Zod-validated. |
| Gateway | `/agents` (markdown), `/agents/mcp` (MCP streamable HTTP), `/agents/manifest.json`, `/agents/openapi.json`, `/agents/llms.txt`, `/agents/pages/<path>` (any page as markdown), `POST /agents/tools/<name>` (REST). |
| Trust layer | Bearer agent keys tied to *agent + person*, scopes, spend limits. Policy: read → allow; write → needs scope; danger → within limit or human approval (the call blocks while you decide). Every call is audited. |

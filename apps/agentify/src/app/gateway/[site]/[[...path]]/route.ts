import { handleMcpRequest, htmlToMarkdown, manifestToMcpTools, renderAgentsMarkdown, renderLlmsTxt, renderOpenApi, type McpToolDef } from "@agentify/core";
import { callTool, identify, resolveApproval, type CallOutcome } from "@/lib/gateway";
import { getSite, publishedManifest } from "@/lib/repo";
import { agentsHtml } from "@/lib/agentsHtml";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Ctx = { params: Promise<{ site: string; path?: string[] }> };

/** The URL agents see. When the site proxies /agents to us, use the site's own host. */
function publicBase(req: Request, siteId: string) {
  const fwdHost = req.headers.get("x-forwarded-host");
  const url = new URL(req.url);
  if (fwdHost && fwdHost !== url.host) {
    const proto = req.headers.get("x-forwarded-proto")?.split(",")[0] ?? "http";
    return `${proto}://${fwdHost}/agents`;
  }
  return `${url.origin}/gateway/${siteId}`;
}

const text = (body: string, type: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": `${type}; charset=utf-8`, "access-control-allow-origin": "*" } });
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data, null, 2), { status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });

const BUILTIN_TOOLS: McpToolDef[] = [
  {
    name: "read_page",
    description: "Read any page of the website as clean markdown. Use for content not covered by other tools (policies, delivery info, etc).",
    inputSchema: { type: "object", properties: { path: { type: "string", description: "Page path, e.g. / or /category/chairs" } }, required: ["path"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "check_approval",
    description: "Check a pending human approval. If it was approved, the original action runs now and its result is returned.",
    inputSchema: { type: "object", properties: { approval_id: { type: "string" } }, required: ["approval_id"] },
  },
];

function toMcpResult(o: CallOutcome) {
  switch (o.status) {
    case "ok":
      return { content: [{ type: "text" as const, text: JSON.stringify(o.data, null, 2) }] };
    case "error":
      return { isError: true, content: [{ type: "text" as const, text: `Site returned HTTP ${o.httpStatus}: ${JSON.stringify(o.data)}` }] };
    case "denied":
      return { isError: true, content: [{ type: "text" as const, text: `DENIED by site policy: ${o.reason}` }] };
    case "rejected":
      return { isError: true, content: [{ type: "text" as const, text: `REJECTED: ${o.reason} Do not retry; tell the user.` }] };
    case "pending":
      return {
        content: [{
          type: "text" as const,
          text: `PENDING HUMAN APPROVAL (${o.reason}). approval_id=${o.approvalId}. The site owner has been notified. Tell the user, then call check_approval with this id to continue.`,
        }],
      };
  }
}

async function readPage(origin: string, path: string) {
  const res = await fetch(new URL(path || "/", origin), { headers: { accept: "text/html" } });
  const { title, markdown } = htmlToMarkdown(await res.text(), res.url);
  return { status: res.status, body: `# ${title}\n\nSource: ${path || "/"}\n\n${markdown}` };
}

async function handle(req: Request, ctx: Ctx) {
  const { site: siteId, path = [] } = await ctx.params;
  const site = getSite(siteId);
  if (!site) return json({ error: `Unknown site ${siteId}` }, 404);
  const m = publishedManifest(siteId);
  const base = publicBase(req, siteId);
  const [head, ...rest] = path;

  if (!m) return text(`# ${site.name}\n\nThis site has not published an agent interface yet.`, "text/markdown", 404);

  // ── MCP endpoint ──
  if (head === "mcp") {
    const agent = identify(siteId, req);
    return handleMcpRequest(req, {
      serverName: `${m.site.name} (AgentifyThis)`,
      instructions: `You are connected to ${m.site.name} (${m.site.origin}) as "${agent.agentName}" acting for "${agent.onBehalfOf}" with scopes [${agent.scopes.join(", ")}]${agent.scopes.includes("danger") ? ` and a spend limit of ${agent.spendLimit}` : ""}. ${m.site.description} Use these tools instead of browsing the website. Session state such as the cart is kept for you automatically. Actions marked [safety: danger] may require human approval.`,
      tools: [...manifestToMcpTools(m), ...BUILTIN_TOOLS],
      call: async (name, args) => {
        if (name === "read_page") {
          const p = await readPage(m.site.origin, String(args.path ?? "/"));
          return { content: [{ type: "text", text: p.body }] };
        }
        if (name === "check_approval") return toMcpResult(await resolveApproval(siteId, m, agent, String(args.approval_id)));
        return toMcpResult(await callTool(siteId, m, agent, name, args, req.signal));
      },
    });
  }

  if (req.method === "POST" && head === "tools" && rest[0]) {
    // Plain REST access to the same tools (same policy + audit pipeline).
    const agent = identify(siteId, req);
    const args = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const o = await callTool(siteId, m, agent, rest[0], args, req.signal);
    const code = o.status === "ok" ? 200 : o.status === "pending" ? 202 : o.status === "denied" || o.status === "rejected" ? 403 : 502;
    return json(o, code);
  }

  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  switch (head) {
    case undefined: {
      const md = renderAgentsMarkdown(m, base);
      const wantsHtml = (req.headers.get("accept") ?? "").includes("text/html");
      return wantsHtml ? text(agentsHtml(m.site.name, md), "text/html") : text(md, "text/markdown");
    }
    case "llms.txt":
      return text(renderLlmsTxt(m, base), "text/plain");
    case "manifest.json":
      return json(m);
    case "openapi.json":
      return json(renderOpenApi(m));
    case "pages": {
      const p = await readPage(m.site.origin, "/" + rest.join("/") + new URL(req.url).search);
      return text(p.body, "text/markdown", p.status);
    }
    default:
      return json({ error: "Not found", see: base }, 404);
  }
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema, type CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Manifest } from "./types";
import { inputSchema } from "./render";

export interface McpToolDef {
  name: string;
  title?: string;
  description: string;
  inputSchema: { type: "object"; properties?: Record<string, unknown>; required?: string[] };
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
}

export type ToolCaller = (name: string, args: Record<string, unknown>) => Promise<CallToolResult>;

/** MCP tool definitions for a manifest's enabled tools. */
export function manifestToMcpTools(m: Manifest): McpToolDef[] {
  return m.tools
    .filter((t) => t.enabled)
    .map((t) => ({
      name: t.name,
      title: t.title,
      description: `${t.description}\n\n[safety: ${t.safety}]`,
      inputSchema: inputSchema(t),
      annotations: {
        readOnlyHint: t.safety === "read",
        destructiveHint: t.safety === "danger",
        openWorldHint: false,
      },
    }));
}

/**
 * Handle one MCP HTTP request statelessly: a fresh server + transport per request,
 * which is the simplest correct model for serverless/Next.js route handlers.
 */
export async function handleMcpRequest(
  req: Request,
  opts: { serverName: string; instructions: string; tools: McpToolDef[]; call: ToolCaller },
): Promise<Response> {
  const server = new Server(
    { name: opts.serverName, version: "1.0.0" },
    { capabilities: { tools: {} }, instructions: opts.instructions },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: opts.tools }));
  server.setRequestHandler(CallToolRequestSchema, async (r) => {
    const def = opts.tools.find((t) => t.name === r.params.name);
    if (!def) return { isError: true, content: [{ type: "text", text: `Unknown tool: ${r.params.name}` }] };
    return opts.call(r.params.name, (r.params.arguments ?? {}) as Record<string, unknown>);
  });

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // Response body is fully materialized in JSON mode, safe to close.
    void transport.close();
    void server.close();
  }
}

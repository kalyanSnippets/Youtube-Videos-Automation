import { TOOLS, TOOL_MAP } from "./tools";

/**
 * A small Model Context Protocol server (Streamable HTTP, stateless, JSON responses) so an agent
 * like Hermes can use AI with Kalyan OS as a set of tools. Every request is one JSON-RPC message
 * (or a batch); there are no sessions, which suits serverless hosting.
 */
const SUPPORTED = ["2025-06-18", "2025-03-26", "2024-11-05"];

interface RpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const INSTRUCTIONS =
  "Tools for AI with Kalyan OS: Kalyan's YouTube + Instagram videos, the prompts/resources viewers get, the comment bot, analytics, upload packages and the Studio pre-production pipeline. " +
  "Call `overview` first to see what needs attention. Tools whose description starts with WRITE change things; tell Kalyan exactly what you will change and get a yes before calling them, " +
  "and for anything PUBLIC (replies) show the exact text first.";

function ok(id: RpcRequest["id"], result: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}
function fail(id: RpcRequest["id"], code: number, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

async function handle(msg: RpcRequest): Promise<object | null> {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return fail(msg?.id, -32600, "Invalid request");
  const isNotification = msg.id === undefined;
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return ok(msg.id, {
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "ai-with-kalyan-os", title: "AI with Kalyan OS", version: "1.0.0" },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok(msg.id, {});
    case "tools/list":
      return ok(msg.id, {
        tools: TOOLS.map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: { readOnlyHint: !t.write, destructiveHint: t.write, openWorldHint: false },
        })),
      });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const tool = TOOL_MAP.get(name);
      if (!tool) return fail(msg.id, -32602, `Unknown tool: ${name}`);
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      const started = Date.now();
      try {
        const result = await tool.run(args);
        console.log(`[mcp] ${name} ok in ${Date.now() - started}ms${tool.write ? " (write)" : ""}`);
        return ok(msg.id, { content: [{ type: "text", text: JSON.stringify(result, null, 1) }] });
      } catch (error) {
        console.error(`[mcp] ${name} failed:`, (error as Error).message);
        // Tool errors go back to the model as a result it can read and act on, not a protocol error.
        return ok(msg.id, { content: [{ type: "text", text: `Error: ${(error as Error).message}` }], isError: true });
      }
    }
    case "resources/list":
      return ok(msg.id, { resources: [] });
    case "prompts/list":
      return ok(msg.id, { prompts: [] });
    default:
      if (isNotification) return null; // notifications/initialized, notifications/cancelled, ...
      return fail(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

/** Handles one POST body. Returns null when there is nothing to send back (only notifications). */
export async function handleMcpBody(body: unknown): Promise<object | null> {
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handle(m as RpcRequest)))).filter((x): x is object => x !== null);
    return out.length ? out : null;
  }
  return handle(body as RpcRequest);
}

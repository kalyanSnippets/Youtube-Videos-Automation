import { TOOLS, TOOL_MAP } from "./tools";
import { heartbeat, recordEvent } from "@/lib/events";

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

/** One readable line for the activity feed, e.g. "Hermes set keyword IMMICH on 'latest short'". */
function describeWrite(name: string, a: Record<string, unknown>): string {
  const v = typeof a.video === "string" ? ` on “${a.video.slice(0, 60)}”` : "";
  const parts: string[] = [];
  if (typeof a.keyword === "string") parts.push(`keyword ${a.keyword || "(removed)"}`);
  if (typeof a.bot_enabled === "boolean") parts.push(`bot ${a.bot_enabled ? "on" : "off"}`);
  if (typeof a.content_text === "string") parts.push("prompt/resource text");
  if (typeof a.name === "string") parts.push(`name “${a.name.slice(0, 40)}”`);
  if (typeof a.hidden === "boolean") parts.push(a.hidden ? "hidden" : "shown");
  switch (name) {
    case "update_video":
      return `Hermes changed ${parts.join(", ") || "a video"}${v}`;
    case "attach_file_from_url":
    case "attach_file":
      return `Hermes attached a file${v}`;
    case "remove_file":
      return `Hermes removed the file${v}`;
    case "import_upload_package":
      return "Hermes imported an upload package";
    case "link_package_to_video":
      return `Hermes linked a package item${v}`;
    case "reply_to_comment":
      return `Hermes replied to a comment: “${String(a.text ?? "").slice(0, 80)}”`;
    case "retry_comment":
      return "Hermes retried a comment";
    case "sync_videos_now":
      return "Hermes checked for new videos";
    case "start_idea_research":
      return `Hermes started idea research${a.focus ? `: “${String(a.focus).slice(0, 60)}”` : ""}`;
    case "start_new_video":
      return `Hermes started a new video: “${String(a.idea ?? "").slice(0, 60)}”`;
    case "select_idea":
      return "Hermes picked an idea for a Studio project";
    case "run_studio_step":
      return `Hermes ran the ${String(a.step ?? "")} step`;
    case "approve_script":
      return "Hermes approved a script";
    case "update_brand_notes":
      return "Hermes updated the brand notes";
    default:
      return `Hermes used ${name}`;
  }
}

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
        await heartbeat("hermes", true, `Used ${name}`);
        if (tool.write) await recordEvent("hermes", describeWrite(name, args), { meta: { tool: name } });
        return ok(msg.id, { content: [{ type: "text", text: JSON.stringify(result, null, 1) }] });
      } catch (error) {
        console.error(`[mcp] ${name} failed:`, (error as Error).message);
        await heartbeat("hermes", true, `Tried ${name}`);
        if (tool.write) await recordEvent("hermes", `${describeWrite(name, args)}: failed (${(error as Error).message.slice(0, 150)})`, { level: "warn", meta: { tool: name } });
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

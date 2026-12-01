import { timingSafeEqual } from "node:crypto";
import { handleMcpBody } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";

/**
 * MCP endpoint for Hermes (or any MCP client): https://<site>/api/mcp
 * Auth: "Authorization: Bearer <HERMES_MCP_TOKEN>". The token is set in Netlify; without it the
 * endpoint is switched off. See docs/HERMES.md.
 */
function authorised(request: Request): boolean | "off" {
  const token = process.env.HERMES_MCP_TOKEN;
  if (!token || token.length < 24) return "off";
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const auth = authorised(request);
  if (auth === "off") return Response.json({ error: "The Hermes connection is off: set HERMES_MCP_TOKEN in Netlify." }, { status: 503 });
  if (!auth) return Response.json({ error: "Wrong or missing key" }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  }
  const result = await handleMcpBody(body);
  if (result === null) return new Response(null, { status: 202 });
  return Response.json(result);
}

/** This server doesn't stream server-to-client messages. */
export function GET() {
  return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}

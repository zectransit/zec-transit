// Model Context Protocol endpoint, Streamable HTTP transport, stateless, JSON responses.
import { TOOLS } from '@/lib/mcp-tools';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-session-id, authorization' };
const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

async function handle(m: any): Promise<any | null> {
  const reply = (result: unknown) => ({ jsonrpc: '2.0', id: m.id, result });
  const fail = (code: number, message: string) => ({ jsonrpc: '2.0', id: m?.id ?? null, error: { code, message } });
  if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(-32600, 'Invalid request');
  if (m.id === undefined) return null; // notification
  switch (m.method) {
    case 'initialize':
      return reply({ protocolVersion: VERSIONS.includes(m.params?.protocolVersion) ? m.params.protocolVersion : VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'zec-transit', title: 'Zec Transit', version: '1.0.0' }, instructions: 'Read-only tools over public Zcash mainnet data. zec_verify_header re-checks proof of work from raw bytes instead of trusting the source.' });
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema, annotations: { readOnlyHint: true } })) });
    case 'tools/call': {
      const t = TOOLS.find((x) => x.name === m.params?.name);
      if (!t) return fail(-32602, `Unknown tool: ${m.params?.name}`);
      try {
        const out = await t.run(m.params?.arguments ?? {});
        return reply({ content: [{ type: 'text', text: JSON.stringify(out, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2) }], isError: false });
      } catch (e) {
        return reply({ content: [{ type: 'text', text: e instanceof Error ? e.message : 'Tool failed' }], isError: true });
      }
    }
    default: return fail(-32601, `Method not found: ${m.method}`);
  }
}

export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: CORS }); }
  const out = Array.isArray(body) ? (await Promise.all(body.map(handle))).filter(Boolean) : await handle(body);
  if (!out || (Array.isArray(out) && !out.length)) return new Response(null, { status: 202, headers: CORS });
  return Response.json(out, { headers: { ...CORS, 'cache-control': 'no-store' } });
}
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
export const GET = () => Response.json({ error: 'This is an MCP endpoint. Send JSON-RPC with POST. A console lives at /mcp-console.' }, { status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } });

import 'dotenv/config';
import http from 'node:http';
import crypto from 'node:crypto';

/**
 * Minimal read-only, Bearer-token-authenticated MCP (Model Context Protocol)
 * server exposing ATEHON weekly stats over Streamable HTTP / JSON-RPC 2.0.
 *
 * Env:
 *   MCP_AUTH_TOKEN=<strong-random-token>  (required — server fails closed if unset)
 *   MCP_PORT=3005
 *   API_BASE_URL=http://localhost:3000/api/v1
 */
const AUTH_TOKEN = process.env.MCP_AUTH_TOKEN || '';
if (!AUTH_TOKEN) {
  console.error('MCP_AUTH_TOKEN is required (fail-closed read-only MCP server).');
  process.exit(1);
}

const PORT = Number(process.env.MCP_PORT || 3005);
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000/api/v1';

function timingSafeMatch(a, b) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

const TOOLS = [
  {
    name: 'get_weekly_stats',
    description:
      'Read-only: return the authenticated user weekly fitness, nutrition, hydration, and recovery summary.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_ai_capabilities',
    description: 'Read-only: list available Sarvam AI models configured on the ATEHON API.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // Constant-time Bearer auth check
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || !timingSafeMatch(token, AUTH_TOKEN)) {
    res.writeHead(401);
    return res.end(JSON.stringify({ error: 'Unauthorized: valid Bearer token required.' }));
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200);
    return res.end(JSON.stringify({ ok: true, mode: 'read-only-mcp', tools: TOOLS.map((t) => t.name) }));
  }

  if (req.method !== 'POST' || req.url !== '/mcp') {
    res.writeHead(404);
    return res.end(JSON.stringify({ error: 'Not found. Use POST /mcp.' }));
  }

  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', async () => {
    let rpc;
    try {
      rpc = JSON.parse(body || '{}');
    } catch {
      res.writeHead(400);
      return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
    }

    const { id = null, method, params = {} } = rpc;

    if (method === 'initialize') {
      res.writeHead(200);
      return res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2025-03-26',
            capabilities: { tools: {} },
            serverInfo: { name: 'atheon-weekly-stats-mcp', version: '0.1.0' },
          },
        }),
      );
    }

    if (method === 'tools/list') {
      res.writeHead(200);
      return res.end(JSON.stringify({ jsonrpc: '2.0', id, result: { tools: TOOLS } }));
    }

    if (method === 'tools/call') {
      if (params.name === 'get_ai_capabilities') {
        const r = await fetch(`${API_BASE_URL}/ai/health`);
        const data = await r.json();
        res.writeHead(200);
        return res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id,
            result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] },
          }),
        );
      }

      if (params.name === 'get_weekly_stats') {
        // Forward to authenticated NestJS /reports/weekly when configured
        const upstreamToken = process.env.ATEHON_USER_JWT || '';
        if (!upstreamToken) {
          res.writeHead(200);
          return res.end(
            JSON.stringify({
              jsonrpc: '2.0',
              id,
              result: {
                isError: true,
                content: [
                  {
                    type: 'text',
                    text: 'Set ATEHON_USER_JWT to read live Postgres weekly stats from /api/v1/reports/weekly.',
                  },
                ],
              },
            }),
          );
        }
        const r = await fetch(`${API_BASE_URL}/reports/weekly`, {
          headers: { Authorization: `Bearer ${upstreamToken}` },
        });
        const data = await r.json();
        res.writeHead(200);
        return res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id,
            result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] },
          }),
        );
      }

      res.writeHead(404);
      return res.end(
        JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${params.name}` } }),
      );
    }

    res.writeHead(200);
    return res.end(
      JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported method: ${method}` } }),
    );
  });
});

server.listen(PORT, () => {
  console.log(`ATEHON read-only MCP server listening on http://localhost:${PORT}/mcp`);
});

#!/usr/bin/env node
import http from 'node:http';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {createOpenMographMcpServer} from './tools.js';

export {createOpenMographMcpServer};

const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('server.js') ||
  process.argv[1]?.endsWith('open-mograph-mcp');

if (isMain) {
  const args = process.argv.slice(2);
  const useHttp = args.includes('--http');
  const getArg = (flag: string, def: string): string => {
    const eq = args.find((a) => a.startsWith(`--${flag}=`));
    if (eq) return eq.slice(flag.length + 3);
    const i = args.indexOf(`--${flag}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : def;
  };

  if (useHttp) {
    const port = Number(getArg('port', '3333'));
    const host = getArg('host', '127.0.0.1');
    const authToken = getArg('token', '');

    const httpServer = http.createServer(async (req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Mcp-Session-Id');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (authToken && req.headers.authorization !== `Bearer ${authToken}`) {
        res.writeHead(401, {'Content-Type': 'application/json'});
        res.end(JSON.stringify({error: 'Unauthorized'}));
        return;
      }

      if (req.url === '/health') {
        res.writeHead(200, {'Content-Type': 'application/json'});
        res.end(JSON.stringify({ok: true, name: 'open-mograph', version: '2.0.0'}));
        return;
      }

      if (!req.url?.startsWith('/mcp')) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      let body: unknown;
      if (chunks.length > 0) {
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          body = undefined;
        }
      }

      const server = createOpenMographMcpServer();
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });
      res.on('close', () => {
        transport.close().catch(() => undefined);
        server.close().catch(() => undefined);
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    });

    httpServer.listen(port, host, () => {
      console.error(`open-mograph MCP Streamable HTTP listening at http://${host}:${port}/mcp`);
    });
  } else {
    const server = createOpenMographMcpServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
  }
}

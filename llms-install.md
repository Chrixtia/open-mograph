# Install open-mograph MCP server

Requires Node.js 22+ and FFmpeg for media rendering.

The npm package is not published yet; do not use an `npx @open-mograph/mcp` config until it is published and pinned to a version.

Clone and build: `npm install && npm run build`, then run `node packages/mcp/dist/server.js` (stdio, no auth). HTTP mode: `node packages/mcp/dist/server.js --http --port 3333` with a bearer `MCP_TOKEN`.

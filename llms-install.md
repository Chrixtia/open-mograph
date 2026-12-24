# Install open-mograph MCP server

Requires Node.js 22+ and FFmpeg for media rendering.

```json
{
  "mcpServers": {
    "open-mograph": {
      "command": "npx",
      "args": [
        "-y",
        "@open-mograph/mcp"
      ]
    }
  }
}
```

Or clone and build: `npm install && npm run build`, then run `node packages/mcp/dist/server.js` (stdio, no auth). HTTP mode: `node packages/mcp/dist/server.js --http --port 3333` with a bearer `MCP_TOKEN`.

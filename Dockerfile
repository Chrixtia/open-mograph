FROM node:22-bookworm-slim
LABEL io.modelcontextprotocol.server.name="io.github.Chrixtia/open-mograph"
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
RUN npm ci --ignore-scripts && npm run build
CMD ["node","packages/mcp/dist/server.js"]

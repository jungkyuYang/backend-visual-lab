# Multi-stage production build for Backend Visual Lab (Node 22 + built-in SQLite)
FROM node:22-slim AS builder
WORKDIR /app

# Copy workspace manifests first for deterministic dependency layer caching
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/package.json
COPY server/package.json ./server/package.json
COPY web/package.json ./web/package.json

RUN npm ci --ignore-scripts

# Copy source and build shared -> server -> web in strict DAG order
COPY shared ./shared
COPY server ./server
COPY web ./web

RUN npm run build

# Slim production runtime image (non-root user + built-in healthcheck)
FROM node:22-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV DB_PATH=/app/data/lab.db
ENV STATIC_WEB_DIR=/app/web/dist

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/package.json
COPY server/package.json ./server/package.json
COPY web/package.json ./web/package.json

RUN npm ci --omit=dev --ignore-scripts

COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/web/dist ./web/dist

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/dist/index.js"]

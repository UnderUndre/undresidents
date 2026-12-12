# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base

ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable

WORKDIR /app

FROM base AS deps

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY resident-portal-demo/package.json resident-portal-demo/pnpm-lock.yaml resident-portal-demo/pnpm-workspace.yaml ./resident-portal-demo/

RUN npm ci \
  && corepack prepare pnpm@12.28.0 --activate \
  && pnpm --dir resident-portal-demo install --frozen-lockfile --allow-build=sharp,@swc/core,esbuild,@parcel/watcher

FROM base AS builder

RUN corepack prepare pnpm@12.28.0 --activate

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/resident-portal-demo/node_modules ./resident-portal-demo/node_modules
COPY . .

ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV PAYLOAD_SECRET=build-placeholder-not-used-at-runtime
ENV SANDBOX_COOKIE_SECRET=build-placeholder-not-used-at-runtime

RUN npm run build \
  && pnpm --dir resident-portal-demo build --no-lint

FROM node:22-bookworm-slim AS runner

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000

WORKDIR /app

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nodejs \
  && chown -R nodejs:nodejs /app

COPY --from=builder --chown=nodejs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/server.ts ./server.ts
COPY --from=builder --chown=nodejs:nodejs /app/server ./server
COPY --from=builder --chown=nodejs:nodejs /app/src ./src
COPY --from=builder --chown=nodejs:nodejs /app/resident-portal-demo/package.json ./resident-portal-demo/package.json
COPY --from=builder --chown=nodejs:nodejs /app/resident-portal-demo/next.config.ts ./resident-portal-demo/next.config.ts
COPY --from=builder --chown=nodejs:nodejs /app/resident-portal-demo/tsconfig.json ./resident-portal-demo/tsconfig.json
COPY --from=builder --chown=nodejs:nodejs /app/resident-portal-demo/node_modules ./resident-portal-demo/node_modules
COPY --from=builder --chown=nodejs:nodejs /app/resident-portal-demo/.next ./resident-portal-demo/.next
COPY --from=builder --chown=nodejs:nodejs /app/resident-portal-demo/public ./resident-portal-demo/public
COPY --from=builder --chown=nodejs:nodejs /app/resident-portal-demo/src ./resident-portal-demo/src

USER nodejs

EXPOSE 3000

CMD ["sh", "-c", "set -e; cd resident-portal-demo && ./node_modules/.bin/payload migrate && cd .. && npm run start -- --prod"]
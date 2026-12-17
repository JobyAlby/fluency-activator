FROM node:24-bookworm-slim AS base

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@10.13.1 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY packages/learning ./packages/learning
COPY curriculum ./curriculum

RUN pnpm install --frozen-lockfile --prod=false

COPY apps/api ./apps/api

RUN pnpm --filter @fluency/api db:generate \
  && pnpm --filter @fluency/api build \
  && groupadd --system fluency \
  && useradd --system --gid fluency --home-dir /app fluency \
  && chown -R fluency:fluency /app

USER fluency

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "apps/api/scripts/healthcheck.mjs"]

CMD ["pnpm", "--filter", "@fluency/api", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]

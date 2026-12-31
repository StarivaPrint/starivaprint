# syntax=docker/dockerfile:1

FROM oven/bun:1.5.0@sha256:01967713f1169462f5d7a800801b3371a1061262bb44b9425a9049cee5d8eed8 AS base
WORKDIR /repo

FROM base AS pruner
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
      ca-certificates \
      curl \
      mawk \
    && rm -rf /var/lib/apt/lists/*

COPY package.json scripts/install-turbo.sh /tmp/
ARG TURBO_VERSION
RUN sh /tmp/install-turbo.sh "${TURBO_VERSION}"

COPY . .
RUN turbo prune @starivaprint/app --docker

FROM base AS builder
COPY --from=pruner /repo/out/json/ .
RUN --mount=type=cache,sharing=locked,target=/cache/bun \
    bun install --frozen-lockfile --ignore-scripts --cache-dir /cache/bun

COPY --from=pruner /repo/out/full/ .
COPY .env.example .env

ARG WEB_ORIGIN=https://starivaprint.ru
ARG APP_ORIGIN=https://app.starivaprint.ru
ARG ADMIN_ORIGIN=https://admin.starivaprint.ru
ENV CI=true \
    NODE_ENV=production \
    APP_URL=${APP_ORIGIN} \
    NEXT_PUBLIC_APP_URL=${APP_ORIGIN} \
    NEXT_PUBLIC_STORE_URL=${WEB_ORIGIN} \
    WORKSHOP_URL=${ADMIN_ORIGIN} \
    WEB_API_ALLOWED_ORIGINS=${WEB_ORIGIN} \
    YOOKASSA_RETURN_URL=${WEB_ORIGIN}/

RUN --mount=type=cache,sharing=locked,target=/repo/.turbo \
    bun turbo run build -F @starivaprint/app \
    && mkdir -p /repo/migrate /repo/worker \
    && bun build packages/db/src/scripts/migrate.ts --target node --outfile /repo/migrate/migrate.mjs \
    && bun build packages/jobs/src/worker.ts --target node --outfile /repo/worker/worker.mjs

FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe AS runtime
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /repo

COPY --from=builder --chown=65532:65532 /repo/apps/app/.next/standalone /repo/apps/app/.next/standalone
COPY --from=builder --chown=65532:65532 /repo/apps/app/.next/static /repo/apps/app/.next/standalone/apps/app/.next/static
COPY --from=builder --chown=65532:65532 /repo/apps/app/public /repo/apps/app/.next/standalone/apps/app/public
COPY --from=builder --chown=65532:65532 /repo/migrate /repo/migrate
COPY --from=builder --chown=65532:65532 /repo/worker /repo/worker
COPY --from=builder --chown=65532:65532 /repo/packages/db/migrations /repo/migrations

USER 65532
EXPOSE 3000
CMD ["/repo/apps/app/.next/standalone/apps/app/server.js"]

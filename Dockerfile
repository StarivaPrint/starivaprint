# syntax=docker/dockerfile:1.7

FROM oven/bun:1.5.0 AS build
WORKDIR /repo

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json bun.lock bunfig.toml turbo.json ./
COPY apps/admin/package.json apps/admin/package.json
COPY apps/app/package.json apps/app/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/api/package.json packages/api/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/catalog/package.json packages/catalog/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/emails/package.json packages/emails/package.json
COPY packages/jobs/package.json packages/jobs/package.json
COPY packages/storage/package.json packages/storage/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/validators/package.json packages/validators/package.json
COPY packages/web-api/package.json packages/web-api/package.json
COPY tooling/github/package.json tooling/github/package.json
COPY tooling/tailwind/package.json tooling/tailwind/package.json
COPY tooling/typescript/package.json tooling/typescript/package.json

RUN bun install --frozen-lockfile

COPY . .

ARG WEB_ORIGIN=https://starivaprint.ru
ARG APP_ORIGIN=https://app.starivaprint.ru
ARG ADMIN_ORIGIN=https://admin.starivaprint.ru
ENV CI=true \
    NODE_ENV=production \
    APP_URL=${APP_ORIGIN} \
    NEXT_PUBLIC_APP_URL=${APP_ORIGIN} \
    WORKSHOP_URL=${ADMIN_ORIGIN} \
    WEB_API_ALLOWED_ORIGINS=${WEB_ORIGIN} \
    YOOKASSA_RETURN_URL=${WEB_ORIGIN}/

RUN cp .env.example .env \
    && bun turbo run build -F @acme/app -F @acme/web -F @acme/admin \
    && mkdir -p /repo/migrate /repo/worker \
    && bun build packages/db/src/scripts/migrate.ts --target node --outfile /repo/migrate/migrate.mjs \
    && bun build packages/jobs/src/worker.ts --target node --outfile /repo/worker/worker.mjs

FROM node:24-trixie-slim AS runtime
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /repo

COPY --from=build --chown=node:node /repo/apps/app/.next/standalone /repo/apps/app/.next/standalone
COPY --from=build --chown=node:node /repo/apps/app/.next/static /repo/apps/app/.next/standalone/apps/app/.next/static
COPY --from=build --chown=node:node /repo/apps/app/public /repo/apps/app/.next/standalone/apps/app/public

COPY --from=build --chown=node:node /repo/apps/web/.next/standalone /repo/apps/web/.next/standalone
COPY --from=build --chown=node:node /repo/apps/web/.next/static /repo/apps/web/.next/standalone/apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public /repo/apps/web/.next/standalone/apps/web/public

COPY --from=build --chown=node:node /repo/apps/admin/.next/standalone /repo/apps/admin/.next/standalone
COPY --from=build --chown=node:node /repo/apps/admin/.next/static /repo/apps/admin/.next/standalone/apps/admin/.next/static

COPY --from=build --chown=node:node /repo/migrate /repo/migrate
COPY --from=build --chown=node:node /repo/worker /repo/worker
COPY --from=build --chown=node:node /repo/packages/db/migrations /repo/migrations

USER node
EXPOSE 3000
CMD ["node", "/repo/apps/web/.next/standalone/apps/web/server.js"]

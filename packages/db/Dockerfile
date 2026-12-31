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
RUN turbo prune @starivaprint/db --docker

FROM base AS builder
COPY --from=pruner /repo/out/json/ .
RUN --mount=type=cache,sharing=locked,target=/cache/bun \
    bun install --frozen-lockfile --ignore-scripts --cache-dir /cache/bun

COPY --from=pruner /repo/out/full/ .
RUN mkdir -p /repo/migrate \
    && bun build packages/db/src/scripts/migrate.ts --target node --outfile /repo/migrate/migrate.mjs

FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe AS runtime
WORKDIR /repo

COPY --from=builder --chown=65532:65532 /repo/migrate /repo/migrate
COPY --from=builder --chown=65532:65532 /repo/packages/db/migrations /repo/migrations

USER 65532
CMD ["/repo/migrate/migrate.mjs"]

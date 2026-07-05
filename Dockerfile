# syntax=docker/dockerfile:1.7
#
# Cross-platform Next.js image.
#
# Why this works on an Apple Silicon Mac even though the deploy target is
# linux/amd64:
#   * The `builder` stage uses --platform=$BUILDPLATFORM, i.e. the host's
#     NATIVE arch. On a Mac that's arm64, so `npm run build` runs on real
#     Node/V8 (fast, no QEMU, no SIGSEGV).
#   * The `runner` stage is pinned to --platform=linux/amd64. BuildKit
#     pulls the amd64 base image and COPYs the build output into it — the
#     output is plain JavaScript, architecture-independent, so the copy is
#     just bytes. No x86_64 code runs during the build.
#   * Final image is linux/amd64, node server.js executes natively on the
#     deploy server.
#
# On a native linux/amd64 host (GHA runner, deploy server), $BUILDPLATFORM
# is already linux/amd64 and the Dockerfile behaves as a normal single-arch
# build.

ARG NODE_VERSION=20.19-alpine3.20

# ─── Build stage — runs on the host's native arch ────────────
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION} AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ─── Runtime stage — always linux/amd64 ──────────────────────
FROM --platform=linux/amd64 node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

ARG BUILD_VERSION=dev
ARG BUILD_COMMIT=unknown
LABEL org.opencontainers.image.title="flowelect-nextjs" \
      org.opencontainers.image.description="FlowElect Next.js frontend for HCTE elections" \
      org.opencontainers.image.source="https://github.com/SEDANATG/flowelect" \
      org.opencontainers.image.licenses="Proprietary" \
      org.opencontainers.image.version="${BUILD_VERSION}" \
      org.opencontainers.image.revision="${BUILD_COMMIT}"

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -q -O - --tries=1 --timeout=4 http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]

# ghcr.io/trybun/server: the API and the Worker, started with different commands (§14.6, §15.4).
# Build context: the repository root. Base image pinned to a digest in the `FROM` lines,
# where Dependabot updates it (§2.10).
FROM node:24.22.3-trixie-slim@sha256:af02d57b57719b9657a45199a79264a9437940cd55b3c7b3fc99615654f124a0 AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo
# With package.json, Corepack runs the pnpm of `packageManager` for the fetch too; without it,
# the fetch ran the latest pnpm, which the offline install could not follow (#566).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm fetch
COPY . .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
  pnpm install --offline --frozen-lockfile --filter @trybun/server...
RUN pnpm --filter @trybun/server build \
  && pnpm --filter @trybun/server deploy --prod --legacy /out

FROM node:24.22.3-trixie-slim@sha256:af02d57b57719b9657a45199a79264a9437940cd55b3c7b3fc99615654f124a0
# The API listens on every interface of its container (`::`: no address is passed to `listen`, so
# IPv4 too, and IPv4 alone on a kernel without IPv6): the web application and the proxy call it over
# the internal network (§14.4). Outside a container its default is the loopback.
ENV NODE_ENV=production TRYBUN_API_HOST=::
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/server/dist ./dist
# Migrations of the one-off `migrate` service (§15.7).
COPY --from=build /repo/apps/server/prisma.config.ts ./
COPY --from=build /repo/apps/server/prisma ./prisma
USER node
EXPOSE 3001
# The API; the Worker runs `node dist/worker.js`, the command line `node dist/cli.js` (§15.5),
# the migrations `prisma migrate deploy`.
CMD ["node", "dist/main.js"]

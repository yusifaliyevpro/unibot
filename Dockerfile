# syntax=docker/dockerfile:1

# dist is platform independent, so it's compiled once on the runner's own arch
FROM --platform=$BUILDPLATFORM ghcr.io/pnpm/pnpm:12 AS build
RUN pnpm runtime set node 26 -g
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Store lives outside /pnpm/store so the mount doesn't hide the Node runtime
RUN --mount=type=cache,id=pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --frozen-lockfile
COPY . .
RUN pnpm build

FROM ghcr.io/pnpm/pnpm:12
RUN pnpm runtime set node 26 -g
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --frozen-lockfile --prod
COPY --from=build /app/dist ./dist
COPY 3sual.json ./
ENV NODE_ENV=production
# Shown by /status; last, so a new version doesn't invalidate the cached layers
ARG VERSION COMMIT BUILT_AT
ENV UNIBOT_VERSION=$VERSION UNIBOT_COMMIT=$COMMIT UNIBOT_BUILT_AT=$BUILT_AT
CMD ["node", "dist/main"]

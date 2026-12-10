FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/package.json
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci --include=dev --no-audit --no-fund

COPY shared ./shared
COPY server ./server
COPY client ./client
RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4321 \
    WORLDLOOM_DATA_DIR=/app/data \
    TINI_KILL_PROCESS_GROUP=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl tini \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 worldloom \
    && useradd --uid 10001 --gid worldloom --create-home --shell /usr/sbin/nologin worldloom \
    && install -d -m 0750 -o worldloom -g worldloom /app/data

COPY --from=build --chown=worldloom:worldloom /app/package.json /app/package-lock.json ./
COPY --from=build --chown=worldloom:worldloom /app/node_modules ./node_modules
COPY --from=build --chown=worldloom:worldloom /app/shared/package.json ./shared/package.json
COPY --from=build --chown=worldloom:worldloom /app/shared/dist ./shared/dist
COPY --from=build --chown=worldloom:worldloom /app/server/package.json ./server/package.json
COPY --from=build --chown=worldloom:worldloom /app/server/dist ./server/dist
COPY --from=build --chown=worldloom:worldloom /app/client/package.json ./client/package.json
COPY --from=build --chown=worldloom:worldloom /app/client/dist ./client/dist

USER worldloom
VOLUME ["/app/data"]
EXPOSE 4321
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD curl --disable --fail --silent --show-error --max-time 4 http://127.0.0.1:4321/api/health || exit 1

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server/dist/index.js"]

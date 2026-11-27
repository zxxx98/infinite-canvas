# 构建 Vite 前端产物。
FROM node:24-bookworm-slim AS web-build

RUN npm install --global pnpm@12.6.0

WORKDIR /app
COPY . .
RUN --mount=type=cache,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts --store-dir=/pnpm/store
RUN pnpm --filter @infinite-canvas/web build

FROM node:24-bookworm-slim

WORKDIR /app
COPY --from=web-build /app/apps/web/dist /app/apps/web/dist
COPY apps/web/server /app/apps/web/server

ENV PORT=3000
ENV DB_PATH=/data/app.db
EXPOSE 3000
CMD ["node", "/app/apps/web/server/index.mjs"]

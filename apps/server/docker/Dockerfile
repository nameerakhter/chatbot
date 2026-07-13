FROM oven/bun:1-alpine AS base

WORKDIR /app

ENV PORT=4000

COPY . .

ARG DATABASE_URL
ENV DATABASE_URL=$DATABASE_URL

RUN bun install --frozen-lockfile
RUN bun run build:server

FROM oven/bun:1-alpine AS production

WORKDIR /app

COPY --from=base /app/apps/server/dist ./dist
COPY --from=base /app/apps/server/src/generated apps/server/src/generated

EXPOSE 4000
CMD ["bun", "run", "dist/index.js"]

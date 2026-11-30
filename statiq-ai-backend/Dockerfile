FROM node:22.23.5-bookworm-slim AS build
WORKDIR /repo
RUN npm install --global npm@10.9.9

COPY statiq-ai-backend/package.json statiq-ai-backend/package-lock.json ./statiq-ai-backend/
WORKDIR /repo/statiq-ai-backend
RUN npm ci

WORKDIR /repo
COPY . .
WORKDIR /repo/statiq-ai-backend
RUN npm run build
RUN mkdir -p dist && ./node_modules/.bin/esbuild ../scripts/database/cli.ts \
    --bundle --platform=node --packages=external --format=esm \
    --outfile=dist/database-cli.mjs
RUN npm prune --omit=dev

FROM node:22.23.5-bookworm-slim AS runtime
WORKDIR /app/statiq-ai-backend
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-requests ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /repo/statiq-ai-backend/package.json ./package.json
COPY --from=build /repo/statiq-ai-backend/package-lock.json ./package-lock.json
COPY --from=build /repo/statiq-ai-backend/node_modules ./node_modules
COPY --from=build /repo/statiq-ai-backend/.next ./.next
COPY --from=build /repo/statiq-ai-backend/next.config.js ./next.config.js
COPY --from=build /repo/statiq-ai-backend/mospi ./mospi
COPY --from=build /repo/statiq-ai-backend/dist/database-cli.mjs ./dist/database-cli.mjs
COPY --from=build /repo/drizzle/mysql ./drizzle/mysql
RUN test -s /app/statiq-ai-backend/mospi/unitdata_client.py && python3 -c 'import requests; print("UnitData Python runtime ready")'
EXPOSE 4000
CMD ["sh", "-c", "npm run start -- --hostname 0.0.0.0 --port ${PORT:-4000}"]

FROM node:24.22.3-bookworm-slim AS build
WORKDIR /app
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip
COPY package.json package-lock.json ./
RUN npm install --global npm@12.0.2 && npm ci
COPY . .
ARG BACKEND_URL
ARG RAILWAY_ENVIRONMENT
RUN node --input-type=commonjs -e 'if (process.env.RAILWAY_ENVIRONMENT === "production") { if (!process.env.BACKEND_URL) throw new Error("Production BACKEND_URL is required"); const backend = new URL(process.env.BACKEND_URL); if (backend.protocol !== "http:" || !backend.hostname.endsWith(".railway.internal")) { throw new Error("Production BACKEND_URL must point to the private Railway backend"); } }'
ENV BACKEND_URL=$BACKEND_URL
RUN npm run build
RUN node --input-type=commonjs -e 'const fs = require("node:fs"); const registry = "/app/Api/DATA_SOURCE_REGISTRY.csv"; const header = fs.readFileSync(registry, "utf8").split(/\r?\n/, 1)[0].split(","); for (const name of ["source", "official_url", "purpose", "access", "integration", "notes"]) { if (!header.includes(name)) throw new Error(`Registry is missing required column: ${name}`); }'

FROM node:24.22.3-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN npm install --global npm@12.0.2
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/package-lock.json ./package-lock.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/Api/DATA_SOURCE_REGISTRY.csv ./Api/DATA_SOURCE_REGISTRY.csv
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/scripts/reset-user-password.mjs ./scripts/reset-user-password.mjs
COPY --from=build /app/src/db/mysql-tls.ts ./src/db/mysql-tls.ts
RUN test -s /app/Api/DATA_SOURCE_REGISTRY.csv
EXPOSE 3000
CMD ["sh", "-c", "npm run start -- --hostname 0.0.0.0 --port ${PORT:-3000}"]

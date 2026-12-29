# ============================================================
#  VINO Vœux — image Docker de production
#  Ministère VINO-ESVI · auteur : Guy Landry Toukpo-Berger
#
#  Construction :  docker build -t vino-voeux .
#  Démarrage    :  docker run -d --name vino-voeux -p 3000:3000 \
#                    --env-file .env \
#                    -v vino_uploads:/app/uploads \
#                    -v vino_branding:/app/public/branding \
#                    vino-voeux
# ============================================================
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NODE_OPTIONS="--max-old-space-size=2048"

# ---------- dépendances ----------
FROM base AS deps
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# ---------- construction ----------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- image finale ----------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000
COPY --from=build /app ./
RUN mkdir -p uploads logs backups && chown -R node:node /app
COPY deploy/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]

# BENEX ATHLETIC — image de préproduction / production.
# Multi-étapes : dépendances, compilation Next.js autonome, outils de migration, serveur d'exécution.
# Aucun secret n'est copié : les variables RUNAX_* se posent à l'exécution.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV RUNAX_DOCKER_BUILD=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Outils : migrations additives et scripts d'exploitation, sans le serveur web.
FROM node:22-bookworm-slim AS outils
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN groupadd --system --gid 1001 runax && useradd --system --uid 1001 --gid runax runax
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY scripts ./scripts
COPY db ./db
COPY lib ./lib
COPY tsconfig.json ./
USER runax
CMD ["npm", "run", "db:migrer"]

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 runax && useradd --system --uid 1001 --gid runax runax
COPY --from=builder --chown=runax:runax /app/.next/standalone ./
COPY --from=builder --chown=runax:runax /app/.next/static ./.next/static
COPY --from=builder --chown=runax:runax /app/public ./public
COPY --from=builder --chown=runax:runax /app/db ./db
COPY --from=builder --chown=runax:runax /app/scripts ./scripts
USER runax
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=25s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/sante').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]

# Recette privée Railway uniquement. Contexte = racine du dépôt, SHA épinglé.
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG RAILWAY_GIT_COMMIT_SHA
RUN echo "$RAILWAY_GIT_COMMIT_SHA" | grep -Eq '^[0-9a-f]{40}$' \
 && RUNAX_COMMIT="$RAILWAY_GIT_COMMIT_SHA" NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_INDEXABLE=false npm run build \
 && test "$(cat .next/BUILD_ID)" = "$RAILWAY_GIT_COMMIT_SHA" \
 && mkdir -p .next/cache \
 && chown -R node:node .next
USER node
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "infra/preproduction/railway/recette.mjs"]

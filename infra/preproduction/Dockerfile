# Image reproductible de préproduction. Aucun secret n’est copié dans l’image.
FROM node:22-bookworm-slim

# Client PostgreSQL 16 : même version majeure que postgres:16, pour pg_dump et pg_restore.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl gnupg \
 && install -d /usr/share/postgresql-common/pgdg \
 && curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc | gpg --dearmor -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.gpg \
 && echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.gpg] https://apt.postgresql.org/pub/repos/apt bookworm-pgdg main" > /etc/apt/sources.list.d/pgdg.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client-16 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Commit construit, lisible ensuite dans chaque page : docker build --build-arg RUNAX_COMMIT=$(git rev-parse HEAD)
ARG RUNAX_COMMIT
RUN npm run build

ENV NODE_ENV=production
ENV RUNAX_ENVIRONNEMENT=essai
ENV RUNAX_PREPRODUCTION=true
ENV NEXT_PUBLIC_INDEXABLE=false
ENV STRIPE_PAYMENTS_ENABLED=false
ENV SHOPIFY_CHECKOUT_ENABLED=false
ENV SHOPIFY_PRODUIT_PUBLIE=false
ENV SHOPIFY_PLAN_MENSUEL_VERIFIE=false

EXPOSE 3000
CMD ["npm", "start"]

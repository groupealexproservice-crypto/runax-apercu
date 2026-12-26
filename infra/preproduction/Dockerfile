# Image reproductible de préproduction. Aucun secret n’est copié dans l’image.
FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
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

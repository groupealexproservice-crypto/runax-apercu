FROM node:24-bookworm-slim AS build
WORKDIR /site
ENV ASTRO_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
ARG SITE_URL
RUN test -n "$SITE_URL" && npm run lint && npm test && npm run build && node scripts/verif-liens.mjs && npm run verif:marque && npm run verif:seo

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site/dist/ /srv/site/
EXPOSE 8080

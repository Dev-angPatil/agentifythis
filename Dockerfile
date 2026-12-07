# One image, two services. APP=store or APP=agentify picks which Next.js app runs.
# Playwright's image ships Chromium (for the scanner) and a recent Node (for node:sqlite).
FROM mcr.microsoft.com/playwright:v1.65.2-noble
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
COPY apps/store/package.json apps/store/
COPY apps/agentify/package.json apps/agentify/
COPY packages/core/package.json packages/core/
RUN npm ci

COPY . .
# The store's /agents rewrite points at the dashboard's public URL.
ARG AGENTIFY_URL=http://localhost:3000
ENV AGENTIFY_URL=$AGENTIFY_URL
RUN npm run build

ENV APP=agentify PORT=3000
CMD ["sh", "-c", "cd apps/$APP && exec npx next start -H 0.0.0.0 -p $PORT"]

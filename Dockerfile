FROM node:22-alpine

WORKDIR /app

# Install runtime production dependencies with transient registry retry resilience
COPY package*.json ./
COPY web_studio/package*.json ./web_studio/
RUN npm install --omit=dev --no-audit --no-fund --legacy-peer-deps --fetch-retries=5 --fetch-retry-mintimeout=2000 --fetch-retry-maxtimeout=20000 || (sleep 5 && npm install --omit=dev --no-audit --no-fund --legacy-peer-deps --fetch-retries=5)

# Copy all application assets and pre-built bundles
COPY . .

# Set environment variables
ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "server.cjs"]

# Shared container image for Render Backend API (launchforge-api)
# and Render Persistent Video Worker (launchforge-worker).
FROM node:22-bookworm-slim AS base

ENV NEXT_TELEMETRY_DISABLED=1
ENV PLAYWRIGHT_CHROME_PATH=/usr/bin/chromium
ENV REMOTION_CHROME_EXECUTABLE=/usr/bin/chromium
ENV FFMPEG_PATH=ffmpeg

# Install FFmpeg, Chromium, and required headless browser + typography fonts
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    chromium \
    ffmpeg \
    fonts-liberation \
    fonts-noto-color-emoji \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxkbcommon0 \
    libxrandr2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install all dependencies before setting NODE_ENV=production so Tailwind/PostCSS,
# TypeScript, and tsx (worker runtime) are guaranteed available for build & worker execution
COPY package.json package-lock.json* ./
RUN npm ci --include=dev

# Copy application source
COPY . .

# Build Next.js server artifacts for API routes
ENV DEPLOY_ROLE=api
RUN npm run build

ENV NODE_ENV=production
EXPOSE 10000

# Default command runs the Render Web Service API; render.yaml overrides for worker
CMD ["npm", "run", "start:api"]

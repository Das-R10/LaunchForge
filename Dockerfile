FROM node:22-bookworm-slim AS base

# Install FFmpeg and Chromium dependencies for Remotion rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
  ffmpeg \
  chromium \
  libnss3 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libcups2 \
  libdrm2 \
  libxkbcommon0 \
  libxcomposite1 \
  libxdamage1 \
  libxfixes3 \
  libxrandr2 \
  libgbm1 \
  libasound2 \
  ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV REMOTION_CHROME_EXECUTABLE=/usr/bin/chromium

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm install

COPY . .
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]

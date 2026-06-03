# ---- Stage 1: Build ----
FROM node:20 AS builder

WORKDIR /app

# Memory fix
ENV NODE_OPTIONS=--max-old-space-size=6144

# Build-time env vars (NEXT_PUBLIC_* bundle mein bake hote hain)
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_NAME=NMC Portal
ARG NEXT_PUBLIC_PY_API_URL=http://localhost:8001
ARG NEXT_PUBLIC_BASE_PATH=/nmc
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME
ENV NEXT_PUBLIC_PY_API_URL=$NEXT_PUBLIC_PY_API_URL
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH

# Sirf package.json copy karo — lockfile nahi (Windows lockfile Linux mein next install tod deta hai)
COPY package.json ./
# Retry settings: network drop pe retry karega
RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 60000 && \
    npm config set fetch-retry-maxtimeout 300000 && \
    npm config set fetch-timeout 900000 && \
    npm install --legacy-peer-deps --no-audit --no-fund

# Source copy aur build
COPY . .
RUN npm run build

# ---- Stage 2: Production ----
FROM node:20-alpine AS production

WORKDIR /app

ARG NEXT_PUBLIC_BASE_PATH=/nmc
ENV NODE_ENV=production
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH

# Sirf production dependencies
COPY package.json ./
RUN npm install --omit=dev --legacy-peer-deps

# Next.js build output copy
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/messages ./messages
COPY --from=builder /app/next.config.ts ./

EXPOSE 3000

CMD ["npm", "run", "start"]
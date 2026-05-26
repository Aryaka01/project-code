# ---- Stage 1: Build ----
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache ca-certificates openssl && update-ca-certificates

# Dependencies install
COPY package*.json ./
RUN npm install

# Prisma generate
COPY prisma ./prisma/
RUN NODE_TLS_REJECT_UNAUTHORIZED=0 npx prisma generate

# Source copy aur build
COPY . .
RUN npm run build

# ---- Stage 2: Production ----
FROM node:20-alpine AS production

WORKDIR /app

RUN apk add --no-cache ca-certificates openssl && update-ca-certificates

# Sirf production dependencies
COPY package*.json ./
RUN npm install --omit=dev

# Prisma client copy (generated)
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

# Compiled code copy
COPY --from=builder /app/dist ./dist

# Prisma schema (migrations ke liye)
COPY --from=builder /app/prisma ./prisma

# Runtime license cache required by initSystem()
COPY --from=builder /app/.sys.cache ./.sys.cache

# Uploads folder
RUN mkdir -p uploads

EXPOSE 3001

CMD ["node", "dist/main.js"]
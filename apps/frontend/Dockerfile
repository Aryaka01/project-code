# ---- Stage 1: Build ----
FROM node:20 AS builder

WORKDIR /app

# Memory fix: local .npmrc ka --max-old-space-size Docker mein nahi tha
ENV NODE_OPTIONS=--max-old-space-size=4096

# Sirf package.json copy karo — lockfile nahi (Windows lockfile Linux mein next install tod deta hai)
COPY package.json ./
RUN npm install --legacy-peer-deps

# Verify: agar next install nahi hua toh early fail karo
RUN ls node_modules/next/package.json > /dev/null 2>&1 && echo "next: OK" || (echo "FATAL: next not installed" && exit 1)

# Source copy aur build
COPY . .
RUN npm run build

# ---- Stage 2: Production ----
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

# Sirf production dependencies
COPY package.json ./
RUN npm install --omit=dev --legacy-peer-deps

# Next.js build output copy
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/messages ./messages

EXPOSE 3000

CMD ["npm", "run", "start"]

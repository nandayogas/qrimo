FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
COPY prisma ./prisma
# Termasuk devDependencies: dibutuhkan untuk build, prisma CLI, dan seed (tsx).
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

# Sinkronkan skema lalu seed paket (idempotan), baru jalankan server.
CMD ["sh", "-c", "npx prisma db push --skip-generate && npx prisma db seed && npm start"]

FROM node:20-bookworm-slim
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
RUN npx prisma generate && npm run typecheck && npm test && npm run build
ENV NODE_ENV=production
EXPOSE 3000
# Private product files live in /app/private-files: mount a persistent volume there.
CMD ["sh", "-c", "node scripts/deploy-migrations.mjs && npx tsx prisma/bootstrap.ts && npm start"]

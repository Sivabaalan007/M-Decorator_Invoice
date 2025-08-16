# Backend Dockerfile (Node + Express + PDFKit)
FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies
COPY package.json ./root-package.json
COPY backend/package.json ./package.json
RUN npm install --production=false

# Copy source
COPY backend/ ./

# Build TypeScript
RUN npm run build

# Runtime image
FROM node:20-alpine
WORKDIR /app

# Copy only what's needed to run
COPY --from=base /app/package.json ./package.json
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/dist ./dist
COPY --from=base /app/assets ./assets

ENV NODE_ENV=production
ENV PORT=5000
EXPOSE 5000

CMD ["node", "dist/index.js"]

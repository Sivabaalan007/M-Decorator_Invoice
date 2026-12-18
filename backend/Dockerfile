# Backend Dockerfile (build context: repo root)
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/package.json
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm install --workspace=shared --workspace=backend --include-workspace-root

COPY shared ./shared
COPY backend ./backend
RUN npm run build -w backend

# Runtime image
FROM node:20-alpine
WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/shared ./shared
COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/assets ./backend/assets

WORKDIR /app/backend
EXPOSE 5000

CMD ["node", "dist/index.js"]

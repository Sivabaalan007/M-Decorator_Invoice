# Backend Dockerfile (build context: backend/)
FROM node:20-alpine AS build
WORKDIR /app

# Install deps
COPY package.json package-lock.json* ./
RUN npm install --production=false

# Copy source
COPY tsconfig.json ./tsconfig.json
COPY src ./src
COPY assets ./assets
COPY .env.example ./

# Build TypeScript
RUN npm run build

# Runtime image
FROM node:20-alpine
WORKDIR /app

ENV NODE_ENV=production

# Copy only what's needed to run
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/assets ./assets

# Render will set PORT; app already reads process.env.PORT
EXPOSE 5000

CMD ["node", "dist/index.js"]

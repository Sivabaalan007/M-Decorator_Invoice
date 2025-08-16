# Frontend Dockerfile (build context: frontend/)
FROM node:20-alpine AS build
WORKDIR /app

# Install deps
COPY package.json package-lock.json* ./
RUN npm install --production=false

# Copy source and build
COPY . .
RUN npm run build

# Runtime (Nginx)
FROM nginx:1.27-alpine
WORKDIR /usr/share/nginx/html

# Copy built assets
COPY --from=build /app/dist ./

# Nginx config with templated backend URL for /api proxy
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template

# Default backend target (can override at runtime with BACKEND_URL env var)
# Point to your live backend on Render by default
ENV BACKEND_URL=https://m-decorator-invoice.onrender.com

# Copy lightweight health page
RUN echo "ok" > /usr/share/nginx/html/healthz

EXPOSE 80
CMD ["/docker-entrypoint.sh", "nginx", "-g", "daemon off;"]

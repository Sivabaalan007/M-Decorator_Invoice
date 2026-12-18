# Frontend Dockerfile (build context: repo root)
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/package.json
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm install --workspace=shared --workspace=frontend --include-workspace-root

COPY shared ./shared
COPY frontend ./frontend
RUN npm run build -w frontend

# Runtime (Nginx)
FROM nginx:1.27-alpine
WORKDIR /usr/share/nginx/html

COPY --from=build /app/frontend/dist ./
COPY frontend/deploy/nginx.conf.template /etc/nginx/templates/default.conf.template

ENV BACKEND_URL=https://m-decorator-invoice.onrender.com

RUN echo "ok" > /usr/share/nginx/html/healthz

EXPOSE 80
CMD ["/docker-entrypoint.sh", "nginx", "-g", "daemon off;"]

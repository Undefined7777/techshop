# Contexte de build : racine du monorepo
#   docker build -f frontend/Dockerfile -t techshop-web \
#     --build-arg VITE_STRIPE_PUBLISHABLE_KEY=pk_test_xxx .
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci -w frontend --ignore-scripts
COPY frontend frontend

# Les variables VITE_* sont figées dans le bundle au moment du build.
ARG VITE_API_URL=/api
ARG VITE_STRIPE_PUBLISHABLE_KEY=
ENV VITE_API_URL=$VITE_API_URL \
    VITE_STRIPE_PUBLISHABLE_KEY=$VITE_STRIPE_PUBLISHABLE_KEY
RUN npm run build -w frontend

FROM nginx:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80

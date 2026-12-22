FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

FROM dependencies AS builder
ENV VITE_API_URL=/api/v1
RUN npm run build
RUN apk add --no-cache libwebp-tools \
    && node scripts/optimize-images.mjs dist/img

FROM nginx:stable-alpine AS production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80

FROM dependencies AS development
EXPOSE 5173
CMD ["npm", "run", "dev"]

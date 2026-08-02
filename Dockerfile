# Build stage
FROM node:22-alpine AS build
WORKDIR /app

ENV TZ=Asia/Phnom_Penh

RUN apk add --no-cache tzdata \
  && ln -snf /usr/share/zoneinfo/$TZ /etc/localtime \
  && echo $TZ > /etc/timezone

COPY package*.json ./
RUN npm ci --prefer-offline --no-audit --no-fund
RUN npm dedupe


COPY . .

RUN npm run build

# Serve stage
FROM nginx:1.27-alpine AS serve

ENV TZ=Asia/Phnom_Penh

RUN apk add --no-cache tzdata \
  && ln -snf /usr/share/zoneinfo/$TZ /etc/localtime \
  && echo $TZ > /etc/timezone

COPY --from=build /app/dist /usr/share/nginx/html
COPY .docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY .docker/docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh
EXPOSE 18081
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]

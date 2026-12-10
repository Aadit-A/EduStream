FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY server/package.json server/package-lock.json ./server/
RUN npm ci --omit=dev --prefix server

COPY . .

ARG VITE_API_BASE
ENV VITE_API_BASE=$VITE_API_BASE

RUN npm run build

FROM node:24-bookworm-slim

WORKDIR /app

COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
RUN mkdir -p server/logs

EXPOSE 80 3001

CMD ["node", "server/server.js"]
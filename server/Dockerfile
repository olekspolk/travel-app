# Built from the repository root: docker compose up mock-api
FROM node:24.24-alpine
WORKDIR /repo

COPY package.json package-lock.json ./
COPY contract/package.json contract/
COPY server/package.json server/
RUN npm ci -w @travel-app/server -w @travel-app/contract

COPY contract contract
COPY server server

EXPOSE 3000
CMD ["npm", "start", "-w", "@travel-app/server"]

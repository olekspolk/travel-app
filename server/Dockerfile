# Built from the repository root: docker compose up mock-api
FROM node:24-alpine
WORKDIR /repo

COPY package.json package-lock.json ./
COPY contract/package.json contract/
COPY server/package.json server/
RUN npm ci -w @contrail/server -w @contrail/contract

COPY contract contract
COPY server server

ENV PORT=3000
EXPOSE 3000
CMD ["npm", "start", "-w", "@contrail/server"]

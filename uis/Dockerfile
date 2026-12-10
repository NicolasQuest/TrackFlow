FROM node:22-alpine

WORKDIR /uis/website
COPY website/package.json website/package-lock.json ./
RUN npm ci

WORKDIR /uis/backoffice
COPY backoffice/package.json backoffice/package-lock.json ./
RUN npm ci

WORKDIR /uis
COPY . .
RUN chmod +x /uis/start.sh

CMD ["/uis/start.sh"]


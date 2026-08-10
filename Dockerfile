FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json yarn.lock ./

RUN yarn install --frozen-lockfile

COPY tsconfig*.json nest-cli.json ./
COPY src ./src

RUN yarn build \
 && yarn install --production --frozen-lockfile --ignore-scripts \
 && yarn cache clean

FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

USER node

COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./package.json

EXPOSE 3000

CMD ["node", "dist/main"]
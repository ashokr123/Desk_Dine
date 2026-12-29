FROM node:26-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY --chown=node:node server.js receipt-validation.js ./
COPY --chown=node:node public ./public
COPY --chown=node:node logos ./logos

USER node

EXPOSE 8080

CMD ["npm", "start"]

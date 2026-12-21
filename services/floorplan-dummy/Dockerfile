# Builds for amd64 and arm64:
#   docker buildx build --platform linux/amd64,linux/arm64 -t floorplan-dummy ./services/floorplan-dummy
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY server.js ./

EXPOSE 8001
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:8001/health || exit 1

USER node
CMD ["node", "server.js"]

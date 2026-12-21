# Builds for amd64 and arm64 (Oracle Ampere A1):
#   docker buildx build --platform linux/amd64,linux/arm64 -t designverse-api ./backend
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY src ./src

# Floor-plan images (mounted as a volume in docker compose)
ENV UPLOAD_DIR=/data/uploads
RUN mkdir -p /data/uploads && chown -R node:node /data

EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:8000/health || exit 1

USER node
CMD ["node", "src/server.js"]

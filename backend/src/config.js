import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 8000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/designverse',
  floorplanServiceUrl: process.env.FLOORPLAN_SERVICE_URL || 'http://localhost:8001',
  suggestionsServiceUrl: process.env.SUGGESTIONS_SERVICE_URL || 'http://localhost:8002',
  nodeEnv: process.env.NODE_ENV || 'development',

  // Authentication
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // Image storage (SCRUM-131). "local" = files on disk / a Docker volume.
  // Another driver (S3, Oracle Object Storage, ...) can be added in src/storage/.
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  // Public base URL used to build image links, e.g. http://192.168.1.10:8000.
  // Empty = build it from the incoming request (works on the local Wi-Fi).
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 15,
  floorplanTimeoutMs: Number(process.env.FLOORPLAN_TIMEOUT_MS) || 120000,

  // Temporary until auth (SCRUM-130) is merged: when true, requests without a
  // logged-in user run as a shared "dev" user (or the user in the X-User-Id header).
  devAuth: (process.env.DEV_AUTH || 'false').toLowerCase() === 'true',
};

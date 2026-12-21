import { config } from '../config.js';
import { createLocalStorage } from './local.js';

// Every storage driver exposes the same functions:
//   init(), save(key, buffer), exists(key), createReadStream(key), remove(key)
// To move images to object storage later, add a driver here and set STORAGE_DRIVER;
// the routes do not change.
function createStorage() {
  switch (config.storageDriver) {
    case 'local':
      return createLocalStorage({ rootDir: config.uploadDir });
    default:
      throw new Error(`Unknown STORAGE_DRIVER "${config.storageDriver}"`);
  }
}

export const storage = createStorage();

// Public link for a stored file, served by GET /files/<key>
export function fileUrl(req, key) {
  const base = config.publicBaseUrl || `${req.protocol}://${req.get('host')}`;
  return `${base}/files/${key}`;
}

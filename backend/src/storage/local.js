import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

// Stores files on the local disk (in Docker: a named volume mounted at UPLOAD_DIR).
// Keys look like "floorplans/2026/12/<uuid>.jpg" and are always relative to the root.
export function createLocalStorage({ rootDir }) {
  const root = path.resolve(rootDir);

  function resolveKey(key) {
    const full = path.resolve(root, key);
    if (full !== root && !full.startsWith(root + path.sep)) {
      throw new Error('Invalid storage key');
    }
    return full;
  }

  return {
    name: 'local',
    root,

    async init() {
      await fsp.mkdir(root, { recursive: true });
    },

    async save(key, buffer) {
      const full = resolveKey(key);
      await fsp.mkdir(path.dirname(full), { recursive: true });
      await fsp.writeFile(full, buffer, { flag: 'wx' }); // never overwrite
      return { key, sizeBytes: buffer.length };
    },

    async exists(key) {
      try {
        return (await fsp.stat(resolveKey(key))).isFile();
      } catch {
        return false;
      }
    },

    createReadStream(key) {
      return fs.createReadStream(resolveKey(key));
    },

    async remove(key) {
      await fsp.rm(resolveKey(key), { force: true });
    },
  };
}

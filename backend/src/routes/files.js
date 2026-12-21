import { Router } from 'express';
import path from 'node:path';
import { storage } from '../storage/index.js';

const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif' };

// GET /files/<storageKey> -> the stored image.
// Keys contain a random UUID, so links are not guessable. When auth lands this
// can switch to signed / owner-only links without changing the stored keys.
const router = Router();

router.get(/^\/(.+)$/, async (req, res, next) => {
  const key = req.params[0];
  if (key.split('/').some((part) => part === '..' || part === '')) {
    return res.status(400).json({ detail: { code: 'invalid_key', message: 'Invalid file path', errors: [] } });
  }
  try {
    if (!(await storage.exists(key))) {
      return res.status(404).json({ detail: { code: 'not_found', message: 'File not found', errors: [] } });
    }
    res.type(TYPES[path.extname(key).toLowerCase()] || 'application/octet-stream');
    res.set('Cache-Control', 'private, max-age=86400, immutable');
    storage.createReadStream(key).on('error', next).pipe(res);
  } catch (err) {
    next(err);
  }
});

export default router;

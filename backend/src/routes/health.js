import { Router } from 'express';
import { dbState } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const db = dbState();
  res.status(db === 'connected' ? 200 : 503).json({
    status: db === 'connected' ? 'ok' : 'degraded',
    service: 'designverse-api',
    db,
    time: new Date().toISOString(),
  });
});

export default router;

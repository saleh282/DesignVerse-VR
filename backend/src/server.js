import { createApp } from './app.js';
import { connectDb } from './db.js';
import { config } from './config.js';

const app = createApp();

app.listen(config.port, '0.0.0.0', () => {
  console.log(`[api] listening on http://0.0.0.0:${config.port}`);
});

connectDb();

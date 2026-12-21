import { createApp } from './app.js';
import { connectDb } from './db.js';
import { config } from './config.js';
import { storage } from './storage/index.js';

await storage.init();
console.log(`[storage] ${storage.name}${storage.root ? ` at ${storage.root}` : ''}`);
if (config.devAuth) console.warn('[auth] DEV_AUTH is on: requests without a token use a dev user. Turn it off on the public server.');

const app = createApp();

app.listen(config.port, '0.0.0.0', () => {
  console.log(`[api] listening on http://0.0.0.0:${config.port}`);
});

connectDb();

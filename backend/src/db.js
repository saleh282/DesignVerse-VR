import mongoose from 'mongoose';
import { config } from './config.js';

// Connects in the background and keeps retrying, so the API can start
// before MongoDB is ready (useful with docker compose).
export async function connectDb() {
  mongoose.connection.on('connected', () => console.log('[db] connected'));
  mongoose.connection.on('disconnected', () => console.log('[db] disconnected'));

  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
      return;
    } catch (err) {
      console.error(`[db] connection attempt ${attempt} failed: ${err.message}`);
      await new Promise((r) => setTimeout(r, Math.min(attempt * 2000, 10000)));
    }
  }
}

export function dbState() {
  // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState];
}

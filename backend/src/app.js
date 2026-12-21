import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import healthRouter from './routes/health.js';
import uploadsRouter from './routes/uploads.js';
import filesRouter from './routes/files.js';
import { notFound, errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', true); // correct image links behind a reverse proxy
  app.use(cors());
  app.use(express.json({ limit: '5mb' })); // Room Model JSON can be large
  app.use(morgan('dev'));

  app.use('/health', healthRouter);

  // Auth (SCRUM-130): mount the auth router and the token middleware that sets
  // req.user here. Upload routes already call requireUser (src/middleware/auth.js).
  // app.use('/auth', authRouter);          // SCRUM-130
  // app.use('/projects', projectsRouter);  // SCRUM-130
  app.use('/uploads', uploadsRouter); // SCRUM-131
  app.use('/files', filesRouter); // SCRUM-131: stored images

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

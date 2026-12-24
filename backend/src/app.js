import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import healthRouter from './routes/health.js';
import uploadsRouter from './routes/uploads.js';
import filesRouter from './routes/files.js';
import authRouter from './routes/auth.js';
import projectsRouter from './routes/projects.js';
import { notFound, errorHandler } from './middleware/error.js';
import { authenticateToken } from './middleware/auth.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', true); // correct image links behind a reverse proxy
  app.use(cors());
  app.use(express.json({ limit: '5mb' })); // Room Model JSON can be large
  app.use(morgan('dev'));

  app.use('/health', healthRouter);
  app.use('/auth', authRouter);

  // Public endpoints are mounted above; authenticated routes get req.user here.
  app.use(authenticateToken);

  app.use('/projects', projectsRouter);
  app.use('/uploads', uploadsRouter); 
  app.use('/files', filesRouter); // SCRUM-131: stored images

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import healthRouter from './routes/health.js';
import { notFound, errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '5mb' })); // Room Model JSON can be large
  app.use(morgan('dev'));

  app.use('/health', healthRouter);

  // Feature routes go here as they are built:
  // app.use('/auth', authRouter);          // SCRUM-130
  // app.use('/projects', projectsRouter);  // SCRUM-130
  // app.use('/uploads', uploadsRouter);    // SCRUM-131

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

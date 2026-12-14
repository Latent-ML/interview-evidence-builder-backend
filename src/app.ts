import express, { Request, Response } from 'express';
import cors from 'cors';
import {
  notesRouter,
  labsRouter,
  medicationsRouter,
  evidenceDocsRouter,
} from './controllers';
import { requireAuth } from './middleware/auth';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use(requireAuth);
  app.use('/notes', notesRouter);
  app.use('/labs', labsRouter);
  app.use('/medications', medicationsRouter);
  app.use('/evidence-docs', evidenceDocsRouter);

  return app;
}

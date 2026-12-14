import { Router, Request, Response } from 'express';
import { NotesModel } from '../models';
import { getPrincipal } from '../middleware/auth';

const router = Router();

// GET /notes - Get all notes
router.get('/', (req: Request, res: Response) => {
  const notes = NotesModel.getAll(getPrincipal(req));
  res.json(notes);
});

// GET /notes/:id - Get a single note
router.get('/:id', (req: Request, res: Response) => {
  const note = NotesModel.getById(getPrincipal(req), req.params.id);
  if (!note) {
    res.status(404).json({ error: 'Note not found' });
    return;
  }
  res.json(note);
});

export default router;

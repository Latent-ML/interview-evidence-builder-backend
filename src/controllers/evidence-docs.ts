import { Router, Request, Response } from 'express';
import { EvidenceDocsModel } from '../models';
import { CreateEvidenceDocRequest, UpdateEvidenceDocRequest } from '../types';
import { getPrincipal } from '../middleware/auth';

const router = Router();

// GET /evidence-docs - Get all evidence documents
router.get('/', (req: Request, res: Response) => {
  const docs = EvidenceDocsModel.getAll(getPrincipal(req));
  res.json(docs);
});

// GET /evidence-docs/:id - Get a single evidence document
router.get('/:id', (req: Request, res: Response) => {
  const doc = EvidenceDocsModel.getById(getPrincipal(req), req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'Evidence document not found' });
    return;
  }
  res.json(doc);
});

// POST /evidence-docs - Create a new evidence document
router.post('/', (req: Request, res: Response) => {
  const body = req.body as CreateEvidenceDocRequest;

  // Basic validation
  if (!body.title || !body.sections || !body.patientId) {
    res.status(400).json({
      error: 'Missing required fields: title, sections, and patientId are required',
    });
    return;
  }

  const principal = getPrincipal(req);
  if (!principal.patientIds.includes(body.patientId)) {
    res.status(403).json({ error: 'Not authorized for this patient' });
    return;
  }

  const newDoc = EvidenceDocsModel.create(principal, body);
  res.status(201).json(newDoc);
});

// PUT /evidence-docs/:id - Update an evidence document
router.put('/:id', (req: Request, res: Response) => {
  const body = req.body as UpdateEvidenceDocRequest;
  const updatedDoc = EvidenceDocsModel.update(getPrincipal(req), req.params.id, body);
  
  if (!updatedDoc) {
    res.status(404).json({ error: 'Evidence document not found' });
    return;
  }
  
  res.json(updatedDoc);
});

// DELETE /evidence-docs/:id - Delete an evidence document
router.delete('/:id', (req: Request, res: Response) => {
  const deleted = EvidenceDocsModel.remove(getPrincipal(req), req.params.id);
  
  if (!deleted) {
    res.status(404).json({ error: 'Evidence document not found' });
    return;
  }
  
  res.json({ message: 'Evidence document deleted', doc: deleted });
});

export default router;

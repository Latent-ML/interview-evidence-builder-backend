import { v4 as uuidv4 } from 'uuid';
import { EvidenceDoc, CreateEvidenceDocRequest, UpdateEvidenceDocRequest, Principal } from '../types';
import * as evidenceDocsDb from '../db/evidence-docs';

export function getAll(principal: Principal): EvidenceDoc[] {
  return evidenceDocsDb.getAllEvidenceDocs(principal.patientIds);
}

export function getById(principal: Principal, id: string): EvidenceDoc | null {
  return evidenceDocsDb.getEvidenceDocById(id, principal.patientIds);
}

export function create(principal: Principal, request: CreateEvidenceDocRequest): EvidenceDoc {
  const now = new Date().toISOString();
  const doc: EvidenceDoc = {
    id: uuidv4(),
    title: request.title,
    description: request.description,
    sections: request.sections,
    patientId: request.patientId,
    createdAt: now,
    updatedAt: now,
    createdBy: principal.userId,
    status: request.status || 'draft',
  };
  
  evidenceDocsDb.insertEvidenceDoc(doc);
  return doc;
}

export function update(principal: Principal, id: string, request: UpdateEvidenceDocRequest): EvidenceDoc | null {
  return evidenceDocsDb.updateEvidenceDoc(id, principal.patientIds, {
    title: request.title,
    description: request.description,
    sections: request.sections,
    status: request.status,
  });
}

export function remove(principal: Principal, id: string): EvidenceDoc | null {
  return evidenceDocsDb.deleteEvidenceDoc(id, principal.patientIds);
}

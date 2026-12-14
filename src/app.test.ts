import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import type { EvidenceDoc, Lab, Medication, Note } from './types';

let database: typeof import('./db');
let server: Server;
let baseUrl: string;
let tempDir: string;

const noteA: Note = {
  id: 'note-A',
  author: { name: 'Dr. A', role: 'Physician' },
  type: 'progress_note',
  title: 'Patient A note',
  content: 'Patient A clinical note.',
  createdAt: '2025-01-01T09:00:00.000Z',
  updatedAt: '2025-01-01T09:30:00.000Z',
  patientId: 'patient-A',
  encounterId: 'encounter-A',
};

const noteB: Note = {
  id: 'note-B',
  author: { name: 'Dr. B', role: 'Nurse' },
  type: 'consultation',
  title: 'Patient B note',
  content: 'Patient B clinical note.',
  createdAt: '2025-01-02T09:00:00.000Z',
  updatedAt: '2025-01-02T09:30:00.000Z',
  patientId: 'patient-B',
  encounterId: 'encounter-B',
};

const labA: Lab = {
  id: 'lab-A',
  type: 'Patient A test',
  code: 'A-1',
  value: 7.2,
  unit: '%',
  referenceRange: { low: 4, high: 6 },
  date: '2025-01-01T08:00:00.000Z',
  status: 'final',
  patientId: 'patient-A',
};

const labB: Lab = {
  id: 'lab-B',
  type: 'Patient B test',
  code: 'B-1',
  value: 9.1,
  unit: 'mg/dL',
  referenceRange: { low: 1, high: 5 },
  date: '2025-01-02T08:00:00.000Z',
  status: 'corrected',
  patientId: 'patient-B',
};

const medicationA: Medication = {
  id: 'medication-A',
  prescriber: { name: 'Dr. A', npi: '111' },
  drug: { name: 'Medication A', strength: '10mg', form: 'tablet' },
  dosingInstructions: 'Take once daily',
  quantity: 30,
  quantityUnit: 'tablets',
  daysSupply: 30,
  startDate: '2025-01-01',
  diagnoses: [{ code: 'A01', description: 'Patient A diagnosis' }],
  status: 'active',
  patientId: 'patient-A',
  writtenDate: '2025-01-01T10:00:00.000Z',
};

const medicationB: Medication = {
  id: 'medication-B',
  prescriber: { name: 'Dr. B', deaNumber: 'B-DEA' },
  drug: { name: 'Medication B', rxcui: '200' },
  dosingInstructions: 'Take twice daily',
  quantity: 60,
  quantityUnit: 'capsules',
  daysSupply: 30,
  startDate: '2025-01-02',
  endDate: '2025-02-01',
  diagnoses: [{ code: 'B02', description: 'Patient B diagnosis' }],
  status: 'completed',
  patientId: 'patient-B',
  writtenDate: '2025-01-02T10:00:00.000Z',
};

const docA: EvidenceDoc = {
  id: 'doc-A',
  title: 'Patient A document',
  description: 'A document',
  sections: [{ type: 'header', level: 1, text: 'Patient A' }],
  patientId: 'patient-A',
  createdAt: '2025-01-01T11:00:00.000Z',
  updatedAt: '2025-01-01T11:30:00.000Z',
  createdBy: 'creator-A',
  status: 'draft',
};

const docB: EvidenceDoc = {
  id: 'doc-B',
  title: 'Patient B document',
  description: 'B document',
  sections: [{ type: 'paragraph', text: 'Patient B evidence.' }],
  patientId: 'patient-B',
  createdAt: '2025-01-02T11:00:00.000Z',
  updatedAt: '2025-01-02T11:30:00.000Z',
  createdBy: 'creator-B',
  status: 'final',
};

const fullUpdate = {
  title: 'Updated document',
  description: 'Updated description',
  sections: [{ type: 'paragraph', text: 'Updated evidence.' }],
  status: 'final',
};

async function request(path: string, token?: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${baseUrl}${path}`, { ...init, headers });
}

async function responseBody(response: Response): Promise<any> {
  return response.json();
}

before(async () => {
  tempDir = await mkdtemp(join(tmpdir(), 'evidence-builder-test-'));
  process.env.DATABASE_PATH = join(tempDir, 'test.db');
  database = await import('./db');
  database.initializeDatabase();
  const { createApp } = await import('./app');
  server = createApp().listen(0);
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

beforeEach(() => {
  database.db.exec('DELETE FROM evidence_docs');
  database.db.exec('DELETE FROM medications');
  database.db.exec('DELETE FROM labs');
  database.db.exec('DELETE FROM notes');
  database.db.exec('DELETE FROM api_tokens');
  database.db.exec('DELETE FROM patient_access');

  database.insertNote(noteA);
  database.insertNote(noteB);
  database.insertLab(labA);
  database.insertLab(labB);
  database.insertMedication(medicationA);
  database.insertMedication(medicationB);
  database.insertEvidenceDoc(docA);
  database.insertEvidenceDoc(docB);

  database.grantPatientAccess('owner', 'patient-A');
  database.grantPatientAccess('stranger', 'patient-B');
  database.grantPatientAccess('grant-holder', 'patient-A');
  database.insertApiToken('owner-token', 'owner');
  database.insertApiToken('stranger-token', 'stranger');
  database.insertApiToken('grant-holder-token', 'grant-holder');
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  database.closeDatabase();
  await rm(tempDir, { recursive: true, force: true });
});

test('health check is public', async () => {
  const response = await request('/health');
  assert.equal(response.status, 200);
  const body = await responseBody(response);
  assert.equal(body.status, 'ok');
  assert.equal(typeof body.timestamp, 'string');
});

const dataRoutes = ['/notes', '/labs', '/medications', '/evidence-docs'];
const unauthorizedRequests = [
  { description: 'without credentials', token: undefined, init: {} },
  { description: 'with Basic authentication', token: undefined, init: { headers: { Authorization: 'Basic x' } } },
  { description: 'with an unknown bearer token', token: 'unknown-token', init: {} },
];

for (const route of dataRoutes) {
  for (const invalidRequest of unauthorizedRequests) {
    test(`${route} rejects requests ${invalidRequest.description}`, async () => {
      const response = await request(route, invalidRequest.token, invalidRequest.init);
      assert.equal(response.status, 401);
      assert.equal(response.headers.get('www-authenticate'), 'Bearer');
      assert.deepStrictEqual(await responseBody(response), { error: 'Unauthorized' });
    });
  }
}

test('bearer authentication scheme is case-insensitive', async () => {
  const response = await request('/notes', undefined, { headers: { Authorization: 'bearer owner-token' } });
  assert.deepStrictEqual(await responseBody(response), [{
    id: 'note-A',
    author: { name: 'Dr. A', role: 'Physician' },
    type: 'progress_note',
    title: 'Patient A note',
    content: 'Patient A clinical note.',
    createdAt: '2025-01-01T09:00:00.000Z',
    updatedAt: '2025-01-01T09:30:00.000Z',
    patientId: 'patient-A',
    encounterId: 'encounter-A',
  }]);
});

test('empty bearer credentials are rejected', async () => {
  const response = await request('/notes', undefined, { headers: { Authorization: 'Bearer ' } });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('www-authenticate'), 'Bearer');
  assert.deepStrictEqual(await responseBody(response), { error: 'Unauthorized' });
});

test('owner list of notes contains only patient A notes', async () => {
  const response = await request('/notes', 'owner-token');
  assert.deepStrictEqual(await responseBody(response), [{
    id: 'note-A',
    author: { name: 'Dr. A', role: 'Physician' },
    type: 'progress_note',
    title: 'Patient A note',
    content: 'Patient A clinical note.',
    createdAt: '2025-01-01T09:00:00.000Z',
    updatedAt: '2025-01-01T09:30:00.000Z',
    patientId: 'patient-A',
    encounterId: 'encounter-A',
  }]);
});

test('owner list of labs contains only patient A labs', async () => {
  const response = await request('/labs', 'owner-token');
  assert.deepStrictEqual(await responseBody(response), [{
    id: 'lab-A',
    type: 'Patient A test',
    code: 'A-1',
    value: 7.2,
    unit: '%',
    referenceRange: { low: 4, high: 6 },
    date: '2025-01-01T08:00:00.000Z',
    status: 'final',
    patientId: 'patient-A',
  }]);
});

test('owner list of medications contains only patient A medications', async () => {
  const response = await request('/medications', 'owner-token');
  assert.deepStrictEqual(await responseBody(response), [{
    id: 'medication-A',
    prescriber: { name: 'Dr. A', npi: '111' },
    drug: { name: 'Medication A', strength: '10mg', form: 'tablet' },
    dosingInstructions: 'Take once daily',
    quantity: 30,
    quantityUnit: 'tablets',
    daysSupply: 30,
    startDate: '2025-01-01',
    diagnoses: [{ code: 'A01', description: 'Patient A diagnosis' }],
    status: 'active',
    patientId: 'patient-A',
    writtenDate: '2025-01-01T10:00:00.000Z',
  }]);
});

test('owner list of evidence documents contains only patient A documents', async () => {
  const response = await request('/evidence-docs', 'owner-token');
  assert.deepStrictEqual(await responseBody(response), [{
    id: 'doc-A',
    title: 'Patient A document',
    description: 'A document',
    sections: [{ type: 'header', level: 1, text: 'Patient A' }],
    patientId: 'patient-A',
    createdAt: '2025-01-01T11:00:00.000Z',
    updatedAt: '2025-01-01T11:30:00.000Z',
    createdBy: 'creator-A',
    status: 'draft',
  }]);
});

const outOfScopeRecords = [
  { route: '/notes/note-B', type: 'note' },
  { route: '/labs/lab-B', type: 'lab' },
  { route: '/medications/medication-B', type: 'medication' },
  { route: '/evidence-docs/doc-B', type: 'evidence document' },
];

for (const record of outOfScopeRecords) {
  test(`owner cannot get an out-of-scope ${record.type} by id`, async () => {
    const response = await request(record.route, 'owner-token');
    assert.equal(response.status, 404);
  });
}

test('owner cannot update an out-of-scope evidence document', async () => {
  const response = await request('/evidence-docs/doc-B', 'owner-token', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fullUpdate),
  });
  assert.equal(response.status, 404);

  const strangerResponse = await request('/evidence-docs/doc-B', 'stranger-token');
  assert.deepStrictEqual(await responseBody(strangerResponse), {
    id: 'doc-B',
    title: 'Patient B document',
    description: 'B document',
    sections: [{ type: 'paragraph', text: 'Patient B evidence.' }],
    patientId: 'patient-B',
    createdAt: '2025-01-02T11:00:00.000Z',
    updatedAt: '2025-01-02T11:30:00.000Z',
    createdBy: 'creator-B',
    status: 'final',
  });
});

test('owner cannot delete an out-of-scope evidence document', async () => {
  const response = await request('/evidence-docs/doc-B', 'owner-token', { method: 'DELETE' });
  assert.equal(response.status, 404);

  const strangerResponse = await request('/evidence-docs/doc-B', 'stranger-token');
  assert.deepStrictEqual(await responseBody(strangerResponse), {
    id: 'doc-B',
    title: 'Patient B document',
    description: 'B document',
    sections: [{ type: 'paragraph', text: 'Patient B evidence.' }],
    patientId: 'patient-B',
    createdAt: '2025-01-02T11:00:00.000Z',
    updatedAt: '2025-01-02T11:30:00.000Z',
    createdBy: 'creator-B',
    status: 'final',
  });
});

test('a patient access grant allows document reads regardless of creator', async () => {
  const response = await request('/evidence-docs/doc-A', 'grant-holder-token');
  assert.deepStrictEqual(await responseBody(response), {
    id: 'doc-A',
    title: 'Patient A document',
    description: 'A document',
    sections: [{ type: 'header', level: 1, text: 'Patient A' }],
    patientId: 'patient-A',
    createdAt: '2025-01-01T11:00:00.000Z',
    updatedAt: '2025-01-01T11:30:00.000Z',
    createdBy: 'creator-A',
    status: 'draft',
  });
});

test('a patient access grant allows full document updates regardless of creator', async () => {
  const response = await request('/evidence-docs/doc-A', 'grant-holder-token', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fullUpdate),
  });
  assert.equal(response.status, 200);
  const updated = await responseBody(response);
  assert.deepStrictEqual({
    title: updated.title,
    description: updated.description,
    sections: updated.sections,
    patientId: updated.patientId,
    createdBy: updated.createdBy,
    status: updated.status,
  }, {
    title: 'Updated document',
    description: 'Updated description',
    sections: [{ type: 'paragraph', text: 'Updated evidence.' }],
    patientId: 'patient-A',
    createdBy: 'creator-A',
    status: 'final',
  });
});

test('createdBy comes from the authenticated principal, not the request body', async () => {
  const response = await request('/evidence-docs', 'owner-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'New document',
      description: 'Created in the test',
      sections: [{ type: 'paragraph', text: 'New evidence.' }],
      patientId: 'patient-A',
      createdBy: 'forged-user',
    }),
  });
  assert.equal(response.status, 201);
  const created = await responseBody(response);
  assert.equal(created.createdBy, 'owner');

  const saved = await responseBody(await request(`/evidence-docs/${created.id}`, 'owner-token'));
  assert.equal(saved.createdBy, 'owner');
});

test('creating a document for an unassigned patient is forbidden and inserts nothing', async () => {
  const response = await request('/evidence-docs', 'owner-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Unauthorized document',
      sections: [{ type: 'paragraph', text: 'Not allowed.' }],
      patientId: 'patient-B',
    }),
  });
  assert.equal(response.status, 403);
  assert.deepStrictEqual(await responseBody(response), { error: 'Not authorized for this patient' });

  const strangerResponse = await request('/evidence-docs', 'stranger-token');
  assert.deepStrictEqual(await responseBody(strangerResponse), [{
    id: 'doc-B',
    title: 'Patient B document',
    description: 'B document',
    sections: [{ type: 'paragraph', text: 'Patient B evidence.' }],
    patientId: 'patient-B',
    createdAt: '2025-01-02T11:00:00.000Z',
    updatedAt: '2025-01-02T11:30:00.000Z',
    createdBy: 'creator-B',
    status: 'final',
  }]);
});

import { createHash } from 'crypto';
import { db } from './connection';
import { Principal } from '../types';

interface ApiTokenRow {
  userId: string;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function findPrincipalByToken(token: string): Principal | null {
  const tokenRow = db.prepare('SELECT userId FROM api_tokens WHERE tokenHash = ?').get(hashToken(token)) as ApiTokenRow | undefined;
  if (!tokenRow) return null;

  const rows = db.prepare('SELECT patientId FROM patient_access WHERE userId = ? ORDER BY patientId').all(tokenRow.userId) as { patientId: string }[];
  return { userId: tokenRow.userId, patientIds: rows.map((row) => row.patientId) };
}

export function insertApiToken(token: string, userId: string): void {
  db.prepare('INSERT INTO api_tokens (tokenHash, userId, createdAt) VALUES (?, ?, ?)').run(
    hashToken(token),
    userId,
    new Date().toISOString()
  );
}

export function grantPatientAccess(userId: string, patientId: string): void {
  db.prepare('INSERT OR IGNORE INTO patient_access (userId, patientId) VALUES (?, ?)').run(userId, patientId);
}

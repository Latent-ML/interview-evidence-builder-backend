import { db } from './connection';
import { Note } from '../types';

interface NoteRow {
  id: string;
  author: string;
  type: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  patientId: string;
  encounterId: string | null;
}

function rowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    author: JSON.parse(row.author),
    type: row.type as Note['type'],
    title: row.title,
    content: row.content,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    patientId: row.patientId,
    encounterId: row.encounterId ?? undefined,
  };
}

export function getAllNotes(patientIds: string[]): Note[] {
  const stmt = db.prepare('SELECT * FROM notes WHERE patientId IN (SELECT value FROM json_each(?)) ORDER BY createdAt DESC');
  const rows = stmt.all(JSON.stringify(patientIds)) as NoteRow[];
  return rows.map(rowToNote);
}

export function getNoteById(id: string, patientIds: string[]): Note | null {
  const stmt = db.prepare('SELECT * FROM notes WHERE id = ? AND patientId IN (SELECT value FROM json_each(?))');
  const row = stmt.get(id, JSON.stringify(patientIds)) as NoteRow | undefined;
  return row ? rowToNote(row) : null;
}

export function insertNote(note: Note): void {
  const stmt = db.prepare(`
    INSERT INTO notes (id, author, type, title, content, createdAt, updatedAt, patientId, encounterId)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    note.id,
    JSON.stringify(note.author),
    note.type,
    note.title,
    note.content,
    note.createdAt,
    note.updatedAt,
    note.patientId,
    note.encounterId ?? null
  );
}

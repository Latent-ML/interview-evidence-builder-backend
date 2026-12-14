import { Note } from '../types';
import * as notesDb from '../db/notes';
import { Principal } from '../types';

export function getAll(principal: Principal): Note[] {
  return notesDb.getAllNotes(principal.patientIds);
}

export function getById(principal: Principal, id: string): Note | null {
  return notesDb.getNoteById(id, principal.patientIds);
}

import { Medication } from '../types';
import * as medicationsDb from '../db/medications';
import { Principal } from '../types';

export function getAll(principal: Principal): Medication[] {
  return medicationsDb.getAllMedications(principal.patientIds);
}

export function getById(principal: Principal, id: string): Medication | null {
  return medicationsDb.getMedicationById(id, principal.patientIds);
}

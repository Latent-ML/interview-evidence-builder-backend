import { Lab } from '../types';
import * as labsDb from '../db/labs';
import { Principal } from '../types';

export function getAll(principal: Principal): Lab[] {
  return labsDb.getAllLabs(principal.patientIds);
}

export function getById(principal: Principal, id: string): Lab | null {
  return labsDb.getLabById(id, principal.patientIds);
}

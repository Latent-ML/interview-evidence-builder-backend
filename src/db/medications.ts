import { db } from './connection';
import { Medication } from '../types';

interface MedicationRow {
  id: string;
  prescriber: string;
  drug: string;
  dosingInstructions: string;
  quantity: number;
  quantityUnit: string;
  daysSupply: number;
  startDate: string;
  endDate: string | null;
  diagnoses: string;
  status: string;
  patientId: string;
  writtenDate: string;
}

function rowToMedication(row: MedicationRow): Medication {
  return {
    id: row.id,
    prescriber: JSON.parse(row.prescriber),
    drug: JSON.parse(row.drug),
    dosingInstructions: row.dosingInstructions,
    quantity: row.quantity,
    quantityUnit: row.quantityUnit,
    daysSupply: row.daysSupply,
    startDate: row.startDate,
    endDate: row.endDate ?? undefined,
    diagnoses: JSON.parse(row.diagnoses),
    status: row.status as Medication['status'],
    patientId: row.patientId,
    writtenDate: row.writtenDate,
  };
}

export function getAllMedications(patientIds: string[]): Medication[] {
  const stmt = db.prepare('SELECT * FROM medications WHERE patientId IN (SELECT value FROM json_each(?)) ORDER BY writtenDate DESC');
  const rows = stmt.all(JSON.stringify(patientIds)) as MedicationRow[];
  return rows.map(rowToMedication);
}

export function getMedicationById(id: string, patientIds: string[]): Medication | null {
  const stmt = db.prepare('SELECT * FROM medications WHERE id = ? AND patientId IN (SELECT value FROM json_each(?))');
  const row = stmt.get(id, JSON.stringify(patientIds)) as MedicationRow | undefined;
  return row ? rowToMedication(row) : null;
}

export function insertMedication(medication: Medication): void {
  const stmt = db.prepare(`
    INSERT INTO medications (id, prescriber, drug, dosingInstructions, quantity, quantityUnit, daysSupply, startDate, endDate, diagnoses, status, patientId, writtenDate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    medication.id,
    JSON.stringify(medication.prescriber),
    JSON.stringify(medication.drug),
    medication.dosingInstructions,
    medication.quantity,
    medication.quantityUnit,
    medication.daysSupply,
    medication.startDate,
    medication.endDate ?? null,
    JSON.stringify(medication.diagnoses),
    medication.status,
    medication.patientId,
    medication.writtenDate
  );
}

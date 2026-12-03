import type { PrescriptionStatus } from '../entities/prescription.entity.js';

export class CreatePrescriptionDto {
  readonly customerEmail: string;
  readonly medicineId?: string;
}

export class UpdatePrescriptionStatusDto {
  readonly status: PrescriptionStatus;
  readonly customerEmail?: string;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { MedicineEntity } from '../../medicines/entities/medicine.entity.js';

export const PRESCRIPTION_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
] as const;
export type PrescriptionStatus = (typeof PRESCRIPTION_STATUSES)[number];

/** Рецепт (варіант 5): кімната WebSocket — prescription_<rxId>. */
@Entity('prescriptions')
export class PrescriptionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  customerEmail: string;

  @Column({ type: 'varchar', length: 20, default: 'PENDING' })
  status: PrescriptionStatus;

  @ManyToOne('MedicineEntity', { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'medicine_id' })
  medicine: MedicineEntity | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

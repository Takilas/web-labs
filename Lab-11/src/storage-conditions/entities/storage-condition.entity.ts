import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { MedicineEntity } from '../../medicines/entities/medicine.entity.js';

/**
 * Умови зберігання (сторона 1:1). Власник зв'язку: тут зберігається зовнішній ключ medicine_id.
 * onDelete: 'CASCADE' — видалення ліків автоматично видаляє їх умови зберігання.
 */
@Entity('storage_conditions')
export class StorageConditionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  temperatureMinC: number;

  @Column({ type: 'int' })
  temperatureMaxC: number;

  @Column({ type: 'boolean', default: false })
  lightProtected: boolean;

  @OneToOne('MedicineEntity', 'storageCondition', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'medicine_id' })
  medicine: MedicineEntity;
}

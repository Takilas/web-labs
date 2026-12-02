import { Column, Entity, ManyToMany, PrimaryGeneratedColumn } from 'typeorm';
import type { MedicineEntity } from '../../medicines/entities/medicine.entity.js';

/** Діюча речовина (сторона M:N; зв'язок описано в MedicineEntity через @JoinTable). */
@Entity('active_substances')
export class ActiveSubstanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  name: string;

  @ManyToMany('MedicineEntity', 'activeSubstances')
  medicines: MedicineEntity[];
}

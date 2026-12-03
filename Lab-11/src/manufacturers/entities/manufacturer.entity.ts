import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import type { MedicineEntity } from '../../medicines/entities/medicine.entity.js';

/** Фарм-компанія (сторона «один» у зв'язку 1:M). */
@Entity('manufacturers')
export class ManufacturerEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  country: string;

  @OneToMany('MedicineEntity', 'manufacturer')
  medicines: MedicineEntity[];
}

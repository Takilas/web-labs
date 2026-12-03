import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { ActiveSubstanceEntity } from '../../active-substances/entities/active-substance.entity.js';
import type { ManufacturerEntity } from '../../manufacturers/entities/manufacturer.entity.js';
import type { StorageConditionEntity } from '../../storage-conditions/entities/storage-condition.entity.js';

/** Базова сутність варіанта 5 — лікарський засіб (сторона «багато» у зв'язку M:1). */
@Entity('medicines')
export class MedicineEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Column({ type: 'int' })
  dosageMg: number;

  @Column({ type: 'boolean', default: false })
  isPrescriptionRequired: boolean;

  @Column({ type: 'date' })
  expirationDate: string;

  @ManyToOne('ManufacturerEntity', 'medicines', {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'manufacturer_id' })
  manufacturer: ManufacturerEntity | null;

  @ManyToMany('ActiveSubstanceEntity', 'medicines', { cascade: true })
  @JoinTable({
    name: 'medicine_active_substances',
    joinColumn: { name: 'medicine_id', referencedColumnName: 'id' },
    inverseJoinColumn: {
      name: 'active_substance_id',
      referencedColumnName: 'id',
    },
  })
  activeSubstances: ActiveSubstanceEntity[];

  @OneToOne('StorageConditionEntity', 'medicine')
  storageCondition: StorageConditionEntity | null;
}

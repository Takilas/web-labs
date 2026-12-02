import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('medicines')
export class MedicineEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'varchar', length: 200 })
  slug: string;

  // PostgreSQL повертає decimal як рядок ("85.00"), тому перетворюємо на number
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number): number => value,
      from: (value: string | null): number | null =>
        value === null ? null : parseFloat(value),
    },
  })
  price: number;

  @Column({ type: 'integer' })
  dosageMg: number;

  @Column({ type: 'boolean', default: false })
  isPrescriptionRequired: boolean;

  @Column({ type: 'date' })
  expirationDate: string; // 'YYYY-MM-DD'

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamp with time zone', nullable: true })
  deletedAt: Date | null;
}

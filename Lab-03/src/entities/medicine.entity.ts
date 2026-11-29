import { FrozenEntity } from "../decorators/index.js";
import { EntityStatus } from "../types/index.js";
import type { BaseEntity, CreateDto } from "../types/index.js";
import { generateId } from "../utils/index.js";

/** Сутність варіанта 5 — лікарський засіб. Клас заморожено декоратором. */
@FrozenEntity()
export class MedicineEntity implements BaseEntity {
  id: string;
  title: string;
  price: number;
  dosageMg: number;
  isPrescriptionRequired: boolean;
  expirationDate: string;
  status: EntityStatus;
  createdAt: Date;
  updatedAt: Date;

  constructor(dto: CreateDto<MedicineEntity>) {
    const now = new Date();
    this.id = generateId();
    this.title = dto.title;
    this.price = dto.price;
    this.dosageMg = dto.dosageMg;
    this.isPrescriptionRequired = dto.isPrescriptionRequired;
    this.expirationDate = dto.expirationDate;
    this.status = dto.status;
    this.createdAt = now;
    this.updatedAt = now;
  }
}

export type CreateMedicineDto = CreateDto<MedicineEntity>;

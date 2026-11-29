import { LogExecutionTime } from "../decorators/index.js";
import { MedicineEntity } from "../entities/index.js";
import type { CreateMedicineDto } from "../entities/index.js";
import type { IRepository } from "../repositories/index.js";
import { EntityStatus } from "../types/index.js";
import type { EntityAnalytics, EntitySummary, UpdateDto } from "../types/index.js";

/** Валідація полів (повних або часткових) перед записом у репозиторій. */
function validateFields(fields: UpdateDto<MedicineEntity>): void {
  if (fields.title !== undefined && fields.title.trim() === "") {
    throw new Error("Назва не може бути порожньою");
  }
  if (fields.price !== undefined && (!Number.isFinite(fields.price) || fields.price < 0)) {
    throw new Error("Ціна не може бути від'ємною");
  }
  if (fields.dosageMg !== undefined && (!Number.isFinite(fields.dosageMg) || fields.dosageMg <= 0)) {
    throw new Error("Дозування (dosageMg) має бути додатним числом");
  }
  if (
    fields.expirationDate !== undefined &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(fields.expirationDate) || Number.isNaN(Date.parse(fields.expirationDate)))
  ) {
    throw new Error("expirationDate має бути датою у форматі YYYY-MM-DD");
  }
}

/** Сервісний шар для лікарських засобів. Залежить від абстракції IRepository. */
export class MedicineService {
  constructor(private readonly repository: IRepository<MedicineEntity>) {}

  @LogExecutionTime()
  create(dto: CreateMedicineDto): MedicineEntity {
    validateFields(dto);
    return this.repository.create(new MedicineEntity(dto));
  }

  @LogExecutionTime()
  update(id: string, patch: UpdateDto<MedicineEntity>): MedicineEntity | null {
    validateFields(patch);
    return this.repository.update(id, patch);
  }

  @LogExecutionTime()
  findAll(): MedicineEntity[] {
    return this.repository.findAll();
  }

  findById(id: string): MedicineEntity | null {
    return this.repository.findById(id);
  }

  /** Підрахунок кількості сутностей за статусами (Record<EntityStatus, number>). */
  getStatusStatistics(): EntityAnalytics<MedicineEntity> {
    const counters: EntityAnalytics<MedicineEntity> = {
      [EntityStatus.Active]: 0,
      [EntityStatus.Archived]: 0,
      [EntityStatus.Draft]: 0,
    };
    for (const item of this.repository.findAll()) {
      counters[item.status] += 1;
    }
    return counters;
  }

  /** Легковаговий витяг: id, title, price. */
  getSummaries(): EntitySummary<MedicineEntity>[] {
    return this.repository.findAll().map(({ id, title, price }) => ({ id, title, price }));
  }
}

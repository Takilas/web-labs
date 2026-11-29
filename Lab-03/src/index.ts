import { MedicineEntity } from "./entities/index.js";
import type { CreateMedicineDto } from "./entities/index.js";
import { InMemoryRepository } from "./repositories/index.js";
import { MedicineService } from "./services/index.js";
import { EntityStatus } from "./types/index.js";
import type { UpdateDto } from "./types/index.js";
import { createApiResponse } from "./utils/index.js";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

console.log("=== ІНІЦІАЛІЗАЦІЯ GENERIC SERVICE LAYER (ОНЛАЙН-АПТЕКА) ===");

const repository = new InMemoryRepository<MedicineEntity>();
const service = new MedicineService(repository);

// ---------- Створення через DTO ----------
const dtos: CreateMedicineDto[] = [
  {
    title: "Парацетамол",
    price: 85,
    dosageMg: 500,
    isPrescriptionRequired: false,
    expirationDate: "2028-05-31",
    status: EntityStatus.Active,
  },
  {
    title: "Амоксицилін",
    price: 190,
    dosageMg: 250,
    isPrescriptionRequired: true,
    expirationDate: "2027-11-30",
    status: EntityStatus.Active,
  },
  {
    title: "Аспірин (знято з продажу)",
    price: 60,
    dosageMg: 100,
    isPrescriptionRequired: false,
    expirationDate: "2026-12-31",
    status: EntityStatus.Archived,
  },
];

const created: MedicineEntity[] = [];
for (const dto of dtos) {
  const entity = service.create(dto);
  created.push(entity);
  console.log(`- Створено сутність ID: ${entity.id} | Статус: ${entity.status} | Назва: [${entity.title}]`);
}

// ---------- Часткове оновлення через UpdateDto ----------
const first = created[0];
if (first === undefined) {
  throw new Error("Не вдалося створити сутності");
}
await sleep(20); // щоб відрізнити updatedAt від createdAt

const patch: UpdateDto<MedicineEntity> = { price: 95 };
const updated = service.update(first.id, patch);
if (updated === null) {
  throw new Error("Сутність для оновлення не знайдено");
}
console.log(`- Оновлено сутність ID: ${updated.id} | Актуалізовано ціну та updatedAt.`);
console.log(`  Ціна: ${first.price} -> ${updated.price} | id незмінний: ${updated.id === first.id}`);
console.log(`  updatedAt змінився: ${updated.updatedAt.getTime() > updated.createdAt.getTime()}`);

// Оновлення неіснуючої сутності
console.log(`- Оновлення неіснуючого id: ${String(service.update("no-such-id", { price: 1 }))}`);

// ---------- Перевірка типобезпеки DTO (час компіляції) ----------
// @ts-expect-error id не входить до UpdateDto, тому змінити його через патч неможливо
const forbiddenPatch: UpdateDto<MedicineEntity> = { id: "hacked" };
void forbiddenPatch;

// ---------- Захист @FrozenEntity ----------
try {
  (MedicineEntity.prototype as unknown as Record<string, unknown>)["hack"] = () => "tampered";
  console.log("- Захист @FrozenEntity: прототип змінено (!)");
} catch (error) {
  console.log(`- Захист @FrozenEntity: ${(error as Error).name}: ${(error as Error).message}`);
}

// ---------- Вибірка та статистика ----------
const all = service.findAll();
console.log(`Отримано сутностей у репозиторії: ${all.length}`);

console.log("=== ЛЕГКОВАГОВИЙ ВИТЯГ (PICK) ===");
console.log(service.getSummaries());

console.log("=== СТАТИСТИКА СТАТУСІВ (RECORD) ===");
console.log(JSON.stringify(service.getStatusStatistics(), null, 2));

// ---------- Стандартизована відповідь ----------
console.log("=== СТАНДАРТИЗОВАНА ВІДПОВІДЬ API (GENERIC API RESPONSE) ===");
const response = createApiResponse<MedicineEntity>(updated, {
  totalCount: all.length,
  version: "1.0.0",
});
console.log(JSON.stringify(response, null, 2));

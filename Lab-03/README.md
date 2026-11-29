# Практична робота № 3

**Тема:** Узагальнення, декоратори та утиліти типів TypeScript
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека (сутність `MedicineEntity`)

---

## 1. Мета роботи

- Опанувати розширені засоби TypeScript, потрібні для промислової розробки на NestJS: узагальнення (`generics`), утилітарні типи (`utility types`) та декоратори (`decorators`).
- Навчитися проєктувати типізовані архітектурні патерни: Generic Repository та універсальну обгортку `ApiResponse<T>`.
- Опанувати трансформацію типів для створення DTO за допомогою `Partial`, `Required`, `Pick`, `Omit`, `Record`.
- Навчитися створювати власні декоратори класів і методів із використанням `PropertyDescriptor`, налаштувати компілятор для підтримки декораторів і організувати модульну структуру через barrel files.

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:**

- ОС: Windows 10/11
- Середовище розробки: Visual Studio Code
- Платформа виконання: Node.js 18+ (LTS), пакетний менеджер npm
- Компілятор і запускач: TypeScript (`tsc`), `tsx`
- Система контролю версій: Git, GitHub

**Предметна область (варіант 5 — онлайн-аптека):**

| Параметр | Значення |
|---|---|
| Модельована сутність | `MedicineEntity` |
| Ключові поля | `title`, `price`, `dosageMg`, `isPrescriptionRequired`, `expirationDate` (+ `status`) |

**Структура каталогу практичної роботи:**

```
Lab-03/
├── src/
│   ├── types/
│   │   ├── entity-status.ts     # enum EntityStatus
│   │   ├── base.types.ts        # BaseEntity, PricedEntity, ApiResponse<TData>
│   │   ├── dto.types.ts         # CreateDto, UpdateDto, EntitySummary, EntityAnalytics
│   │   └── index.ts             # barrel file
│   ├── repositories/
│   │   ├── repository.interface.ts   # IRepository<T>
│   │   ├── in-memory.repository.ts   # InMemoryRepository<T>
│   │   └── index.ts             # barrel file
│   ├── decorators/
│   │   ├── log-execution-time.decorator.ts   # @LogExecutionTime()
│   │   ├── frozen-entity.decorator.ts        # @FrozenEntity()
│   │   └── index.ts             # barrel file
│   ├── entities/
│   │   ├── medicine.entity.ts   # MedicineEntity (@FrozenEntity)
│   │   └── index.ts
│   ├── services/
│   │   ├── medicine.service.ts  # MedicineService (@LogExecutionTime)
│   │   └── index.ts
│   ├── utils/
│   │   ├── id.ts                # generateId
│   │   ├── api-response.ts      # createApiResponse<T>
│   │   └── index.ts
│   └── index.ts                 # точка входу, демонстрація
├── screenshots/
│   ├── typecheck.png
│   ├── start-1.png
│   └── start-2.png
├── package.json
├── package-lock.json
├── tsconfig.json
├── .gitignore
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Базовий: generic-інтерфейси та Generic In-Memory Repository

#### 1.1. Ініціалізація проєкту

```bash
npm init -y
npm i -D typescript tsx @types/node
npx tsc --init
```

Ключові параметри `tsconfig.json` (разом із прапорцями метапрограмування):

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noImplicitAny": true,
    "noUncheckedIndexedAccess": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true
  }
}
```

У `package.json` додано `"type": "module"`, а також скрипти `"start": "tsx src/index.ts"` та `"typecheck": "tsc --noEmit"`. Через `module: NodeNext` у шляхах імпорту та реекспорту вказується розширення `.js`.

#### 1.2. Базові generic-типи

```typescript
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiResponse<TData> {
  success: boolean;
  data: TData;
  timestamp: Date;
  meta?: Record<string, unknown>;
}

export interface IRepository<T extends BaseEntity> {
  create(item: T): T;
  findById(id: string): T | null;
  findAll(): T[];
  update(id: string, patch: UpdateDto<T>): T | null;   // додано на рівні 2
  deleteById(id: string): boolean;
}
```

Обмеження `T extends BaseEntity` гарантує наявність поля `id` усередині репозиторію.

#### 1.3. Generic In-Memory Repository

Для зберігання використано `Map<string, T>`: пошук, додавання та видалення за `id` виконуються за сталий час. При створенні сутності з уже існуючим `id` кидається помилка.

```typescript
export class InMemoryRepository<T extends BaseEntity> implements IRepository<T> {
  protected items: Map<string, T> = new Map();

  create(item: T): T {
    if (this.items.has(item.id)) {
      throw new Error(`Сутність з id '${item.id}' вже існує`);
    }
    this.items.set(item.id, item);
    return item;
  }

  findById(id: string): T | null { return this.items.get(id) ?? null; }
  findAll(): T[] { return [...this.items.values()]; }
  deleteById(id: string): boolean { return this.items.delete(id); }
  // update — див. рівень 2
}
```

---

### Рівень 2. Трансформація типів (Utility Types) та DTO

#### 2.1. Enum статусів та поле `status`

```typescript
export enum EntityStatus {
  Active = "ACTIVE",
  Archived = "ARCHIVED",
  Draft = "DRAFT",
}
```

Поле `status: EntityStatus` додано до моделі `MedicineEntity`.

#### 2.2. Типи DTO на основі Utility Types

```typescript
export type CreateDto<T extends BaseEntity> = Omit<T, "id" | "createdAt" | "updatedAt">;
export type UpdateDto<T extends BaseEntity> = Partial<CreateDto<T>>;
export type EntitySummary<T extends PricedEntity> = Pick<T, "id" | "title" | "price">;
export type EntityAnalytics<T extends { status: EntityStatus }> = Record<T["status"], number>;
```

- `Omit` виключає системні поля, які формує сервер.
- `Partial<CreateDto<T>>` дозволяє передати будь-яку підмножину змінюваних полів (PATCH).
- `Pick` формує легковаговий витяг.
- `Record<EntityStatus, number>` суворо типізує словник-лічильник. Компілятор вимагає наявності всіх трьох ключів.

#### 2.3. Метод `update` у репозиторії

```typescript
update(id: string, patch: UpdateDto<T>): T | null {
  const existing = this.items.get(id);
  if (existing === undefined) return null;

  const prototype: object | null = Object.getPrototypeOf(existing);
  const updated = Object.assign(
    Object.create(prototype) as T,
    existing,
    patch,
    { id: existing.id, updatedAt: new Date() },   // id незмінний, updatedAt актуалізується
  );
  this.items.set(id, updated);
  return updated;
}
```

Оновлення створює новий об'єкт того ж класу (зберігається прототип). Поля `id` та `updatedAt` записуються останніми, тому навіть при спробі передати інший `id` він не змінюється. Типово це неможливо на рівні `UpdateDto`, адже `id` у ньому відсутній.

---

### Рівень 3. Просунутий: метапрограмування та архітектурна модульність

#### 3.1. Декоратор методу `@LogExecutionTime()`

```typescript
export function LogExecutionTime() {
  return function (
    _target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ): PropertyDescriptor {
    const originalMethod = descriptor.value as (...args: unknown[]) => unknown;

    descriptor.value = function (this: unknown, ...args: unknown[]): unknown {
      const start = performance.now();
      const result = originalMethod.apply(this, args);   // збережено this та аргументи
      const duration = (performance.now() - start).toFixed(2);
      console.log(`[BENCHMARK] Метод ${String(propertyKey)} виконано за ${duration} ms.`);
      return result;
    };

    return descriptor;
  };
}
```

#### 3.2. Декоратор класу `@FrozenEntity()`

```typescript
export function FrozenEntity() {
  return function <TClass extends abstract new (...args: never[]) => object>(
    constructor: TClass,
  ): void {
    Object.freeze(constructor);
    Object.freeze(constructor.prototype);
  };
}
```

#### 3.3. Предметна сутність і сервіс

```typescript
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

  constructor(dto: CreateDto<MedicineEntity>) { /* id та дати генеруються тут */ }
}

export class MedicineService {
  constructor(private readonly repository: IRepository<MedicineEntity>) {}

  @LogExecutionTime() create(dto: CreateMedicineDto): MedicineEntity { /* ... */ }
  @LogExecutionTime() update(id: string, patch: UpdateDto<MedicineEntity>): MedicineEntity | null { /* ... */ }
  @LogExecutionTime() findAll(): MedicineEntity[] { /* ... */ }

  getStatusStatistics(): EntityAnalytics<MedicineEntity> { /* Record<EntityStatus, number> */ }
}
```

Сервіс залежить від абстракції `IRepository<MedicineEntity>`, а не від конкретної реалізації, як і в NestJS (впровадження залежностей). Перед записом у репозиторій сервіс валідує ціну, дозування та формат дати.

> **Примітка щодо `emitDecoratorMetadata`.** Прапорець увімкнено за завданням. Метадані типів (`design:paramtypes`) генерує лише `tsc`, а `tsx` (на базі esbuild) їх не емітує. У цій роботі метадані не використовуються, вони потрібні NestJS для впровадження залежностей разом із `reflect-metadata`.

#### 3.4. Barrel files

Кожен підкаталог має `index.ts`, що реекспортує його публічне API:

```typescript
// src/repositories/index.ts
export * from "./repository.interface.js";
export * from "./in-memory.repository.js";
```

Це дозволяє імпортувати через `"./repositories/index.js"` замість шляхів до окремих файлів.

---

### 3.5. Демонстрація роботи (точка входу `src/index.ts`)

У `index.ts` створюється репозиторій і сервіс, виконується створення трьох сутностей через DTO, часткове оновлення через `UpdateDto`, підрахунок статистики статусів та обгортання результату в `ApiResponse<T>`. Додатково показано:

- директиву `// @ts-expect-error`: спроба передати `id` в `UpdateDto` не компілюється, компілятор підтверджує захист на етапі збірки;
- захист `@FrozenEntity`: спроба додати метод до прототипа під час виконання викликає `TypeError`.

#### Перевірка типів без помилок

Команда `npm run typecheck` (`tsc --noEmit`) завершується без виведення помилок:

![Перевірка типів](screenshots/typecheck.png)

#### Запуск програми

Команда `npm start` (вивід розбито на дві частини, бо не вміщується в одне вікно):

![Вивід програми, частина 1](screenshots/start-1.png)

![Вивід програми, частина 2](screenshots/start-2.png)

Текстовий вивід програми:

```text
=== ІНІЦІАЛІЗАЦІЯ GENERIC SERVICE LAYER (ОНЛАЙН-АПТЕКА) ===
[BENCHMARK] Метод create виконано за 0.38 ms.
- Створено сутність ID: 17f190fa-1281 | Статус: ACTIVE | Назва: [Парацетамол]
[BENCHMARK] Метод create виконано за 0.05 ms.
- Створено сутність ID: 05d7a9c8-1850 | Статус: ACTIVE | Назва: [Амоксицилін]
[BENCHMARK] Метод create виконано за 0.01 ms.
- Створено сутність ID: 1194e101-a63f | Статус: ARCHIVED | Назва: [Аспірин (знято з продажу)]
[BENCHMARK] Метод update виконано за 0.09 ms.
- Оновлено сутність ID: 17f190fa-1281 | Актуалізовано ціну та updatedAt.
  Ціна: 85 -> 95 | id незмінний: true
  updatedAt змінився: true
[BENCHMARK] Метод update виконано за 0.00 ms.
- Оновлення неіснуючого id: null
- Захист @FrozenEntity: TypeError: Cannot add property hack, object is not extensible
[BENCHMARK] Метод findAll виконано за 0.03 ms.
Отримано сутностей у репозиторії: 3
=== ЛЕГКОВАГОВИЙ ВИТЯГ (PICK) ===
[
  { id: '17f190fa-1281', title: 'Парацетамол', price: 95 },
  { id: '05d7a9c8-1850', title: 'Амоксицилін', price: 190 },
  {
    id: '1194e101-a63f',
    title: 'Аспірин (знято з продажу)',
    price: 60
  }
]
=== СТАТИСТИКА СТАТУСІВ (RECORD) ===
{
  "ACTIVE": 2,
  "ARCHIVED": 1,
  "DRAFT": 0
}
=== СТАНДАРТИЗОВАНА ВІДПОВІДЬ API (GENERIC API RESPONSE) ===
{
  "success": true,
  "data": {
    "id": "17f190fa-1281",
    "title": "Парацетамол",
    "price": 95,
    "dosageMg": 500,
    "isPrescriptionRequired": false,
    "expirationDate": "2028-05-31",
    "status": "ACTIVE",
    "createdAt": "2026-11-29T21:41:08.104Z",
    "updatedAt": "2026-11-29T21:41:08.125Z"
  },
  "timestamp": "2026-11-29T21:41:08.127Z",
  "meta": {
    "totalCount": 3,
    "version": "1.0.0"
  }
}
```

---

## 4. Відповіді на контрольні питання

**1. Що таке параметри типу (generics)? Яку проблему вони вирішують порівняно з `any` або `unknown`?**
Generics — параметри типу (`<T>`), що дозволяють писати функції, інтерфейси та класи, які працюють з різними типами й зберігають зв'язок між типом входу та виходу. З `any` компілятор втрачає інформацію про тип взагалі, а з `unknown` результат доводиться кожного разу звужувати вручну. Generic-функція `findEntityById<T extends Identifiable>(items: T[], id: string): T | undefined` повертає саме той тип, який їй передали, без приведень типів і втрати перевірок.

**2. Як працює обмеження узагальнень (type constraints) через `extends`? Приклад.**
Конструкція `T extends Constraint` обмежує множину типів, які можна підставити замість `T`, і дозволяє всередині коду безпечно використовувати члени обмеження. У роботі: `InMemoryRepository<T extends BaseEntity>`. Завдяки цьому в методах гарантовано існують `item.id` та `updatedAt`. Спроба створити `InMemoryRepository<string>` не скомпілюється.

**3. Різниця між `Omit<T, K>` та `Pick<T, K>`? Сценарії застосування.**
`Pick<T, K>` залишає **лише** вказані ключі, а `Omit<T, K>` видаляє вказані та залишає решту. `Pick` зручний, коли потрібен невеликий зріз (`EntitySummary` з `id`, `title`, `price` для списків), а `Omit` — коли потрібно прибрати кілька системних полів зі складної сутності (`CreateDto` без `id`, `createdAt`, `updatedAt`). Якщо в сутності з'являться нові поля, `Omit`-тип отримає їх автоматично, а `Pick`-тип не зміниться.

**4. Для чого `Partial<T>`? Чому він фундаментальний для DTO оновлення (PATCH)?**
`Partial<T>` робить усі властивості типу опціональними. PATCH-запит передає лише змінені поля, тому тип `UpdateDto<T> = Partial<CreateDto<T>>` дозволяє надіслати будь-яку підмножину (наприклад, лише `{ price: 95 }`), але все одно забороняє невідомі поля та поля неправильного типу. Без `Partial` довелося б вручну дублювати тип з усіма опціональними полями.

**5. Як працює `Record<K, V>`? Які типи дозволено як `K`?**
`Record<K, V>` будує тип об'єкта, де ключі належать типу `K`, а значення — типу `V`. Як `K` дозволено типи, що є підтипами `string | number | symbol` (тобто `keyof any`): `string`, `number`, `symbol`, літеральні типи та їхні об'єднання, а також enum. У роботі `Record<EntityStatus, number>` вимагає наявності всіх трьох ключів (`ACTIVE`, `ARCHIVED`, `DRAFT`), тому пропустити статус не можна.

**6. Що таке декоратор? Які параметри `tsconfig.json` потрібні для експериментальних декораторів?**
Декоратор — функція, яка застосовується до класу, методу, властивості чи параметра через синтаксис `@Name` і може додавати метадані або змінювати поведінку цілі. Обов'язковий параметр — `"experimentalDecorators": true`. Для генерації метаданих типів (потрібні NestJS для впровадження залежностей) додатково вмикається `"emitDecoratorMetadata": true` разом із пакетом `reflect-metadata`.

**7. Що таке `PropertyDescriptor`? Як через `descriptor.value` підмінити метод?**
`PropertyDescriptor` — об'єкт, що описує властивість: `value`, `writable`, `enumerable`, `configurable`, `get`, `set`. Для методу в `descriptor.value` лежить оригінальна функція. Декоратор зберігає її в змінну (`const originalMethod = descriptor.value`), записує в `descriptor.value` нову функцію-обгортку, яка виконує додаткову логіку (заміри часу) і викликає оригінал через `originalMethod.apply(this, args)`, зберігаючи контекст і повертаючи результат. Потім повертає змінений `descriptor`.

**8. Що таке Barrel File? Які переваги при масштабуванні?**
Barrel file — це `index.ts` у каталозі, який реекспортує публічні елементи модуля (`export * from "./..."`). Переваги: короткі й стабільні імпорти (`from "./repositories"` замість шляхів до окремих файлів), приховування внутрішньої структури модуля, зручне рефакторингове переміщення файлів без змін у клієнтському коді, чіткіша межа публічного API модуля. Недолік: при неакуратному використанні можливі циклічні залежності.

## 5. Інструкція із запуску та перевірки

```bash
cd Lab-03
npm install
npm run typecheck     # перевірка типів, без помилок
npm start             # запуск програми
```

Вимоги: Node.js 18+.

## 6. Висновок

У роботі реалізовано Generic In-Memory Repository із типізованим контрактом `IRepository<T extends BaseEntity>` та універсальну обгортку `ApiResponse<TData>`. За допомогою утилітарних типів `Omit`, `Partial`, `Pick` та `Record` створено DTO, а також словник аналітики за статусами. Розроблено власні декоратори `@LogExecutionTime()` (метод) та `@FrozenEntity()` (клас), налаштовано компілятор для підтримки декораторів, а код організовано за допомогою barrel files. Увесь код компілюється в режимі `strict` без використання `any`.

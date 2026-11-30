# Практична робота № 7

**Тема:** Реалізація операцій CRUD засобами TypeORM та PostgreSQL
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека (`MedicineEntity`)
**Рівень виконання:** Рівень 3 (Просунутий)

---

## 1. Мета роботи

- Інтегрувати PostgreSQL у NestJS-застосунок за допомогою Docker Compose.
- Опанувати ORM TypeORM: опис сутностей, типи колонок PostgreSQL, UUID, колонки аудиту.
- Застосувати патерн Repository (`@InjectRepository`) і замінити in-memory сховище на персистентне.
- Реалізувати offset-пагінацію (`skip`/`take`), фільтрацію, сортування та м'яке видалення (soft delete).

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:** Windows 10/11, Visual Studio Code (REST Client), Node.js 18+, npm, NestJS 11, `@nestjs/typeorm`, `typeorm`, `pg`, Docker Compose, PostgreSQL 16, Git, GitHub.

**Сутність `MedicineEntity` (таблиця `medicines`):**

| Колонка | Тип PostgreSQL | Примітка |
|---|---|---|
| `id` | `uuid` | `@PrimaryGeneratedColumn('uuid')` |
| `title` | `varchar(150)` | |
| `slug` | `varchar(200)` | генерується `SlugService` (Lab-05) |
| `price` | `decimal(10,2)` | transformer: рядок → `number` |
| `dosageMg` | `integer` | |
| `isPrescriptionRequired` | `boolean` | |
| `expirationDate` | `date` | |
| `createdAt` | `timestamp with time zone` | `@CreateDateColumn` |
| `updatedAt` | `timestamp with time zone` | `@UpdateDateColumn` |
| `deletedAt` | `timestamp with time zone` (nullable) | `@DeleteDateColumn`, soft delete |

**Структура каталогу (нове відносно Lab-06 позначено ★):**

```text
Lab-07/
├── docker-compose.yml                              ★ PostgreSQL 16
├── src/
│   ├── medicines/
│   │   ├── entities/medicine.entity.ts             ★ TypeORM-сутність
│   │   ├── dto/
│   │   │   ├── create-medicine.dto.ts              # типи узгоджено з колонками БД
│   │   │   ├── update-medicine.dto.ts
│   │   │   └── pagination-query.dto.ts             ★ page, limit, search, sortBy, order
│   │   ├── medicines.controller.ts                 # + PATCH :id/restore, ParseUUIDPipe
│   │   ├── medicines.service.ts                    # Repository<MedicineEntity>
│   │   └── medicines.module.ts                     # TypeOrmModule.forFeature
│   ├── orders/ ...                                 # замовлення беруть товар із БД
│   ├── common/ shared/ ...                         # без змін (Lab-05/06)
│   ├── app.module.ts                               # TypeOrmModule.forRoot
│   └── main.ts
├── screenshots/
│   └── start.png                                   # docker compose ps + запуск застосунку
├── requests.http
├── package.json
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Docker Compose, TypeORM, сутність

**1.1. `docker-compose.yml`** (без застарілого поля `version`):

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: nest_store_db
    restart: unless-stopped
    environment:
      POSTGRES_USER: nest_user
      POSTGRES_PASSWORD: nest_password
      POSTGRES_DB: store_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

```bash
docker compose up -d
docker compose ps
```

**1.2. Підключення TypeORM**

```bash
npm i @nestjs/typeorm typeorm pg
```

```ts
TypeOrmModule.forRoot({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'nest_user',
  password: process.env.DB_PASSWORD ?? 'nest_password',
  database: process.env.DB_NAME ?? 'store_db',
  autoLoadEntities: true,
  synchronize: true,                    // тільки для розробки!
  logging: ['schema', 'error', 'warn'], // DDL видно в консолі
}),
```

Параметри за замовчуванням збігаються з `docker-compose.yml`; змінні середовища `DB_*` дозволяють їх перевизначити без зміни коду.

**1.3. Сутність** (`medicines/entities/medicine.entity.ts`) містить усі колонки з таблиці вище. Особливість: PostgreSQL повертає `decimal` як рядок (`"85.00"`), тому для `price` додано `transformer`, який перетворює значення на `number`. Це потрібно, щоб `OrdersService` коректно рахував суму замовлення. Сутність зареєстровано в `MedicinesModule` через `TypeOrmModule.forFeature([MedicineEntity])`.

### Рівень 2. Персистентний CRUD через Repository

Сервіс отримує типізований репозиторій через DI:

```ts
constructor(
  @InjectRepository(MedicineEntity)
  private readonly medicineRepo: Repository<MedicineEntity>,
  private readonly slugService: SlugService,
) {}
```

```ts
async create(dto: CreateMedicineDto) {
  const medicine = this.medicineRepo.create({ ...dto, slug: this.slugService.generateSlug(dto.title) });
  return this.medicineRepo.save(medicine);
}

async findOne(id: string) {
  const medicine = await this.medicineRepo.findOneBy({ id });
  if (!medicine) throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
  return medicine;
}

async update(id: string, dto: UpdateMedicineDto) {
  const medicine = await this.findOne(id);                // перевірка існування
  Object.assign(medicine, changes);                       // лише передані поля
  return this.medicineRepo.save(medicine);
}
```

Початкові дані в `onModuleInit` тепер додаються **лише в порожню таблицю**, інакше вони дублювались би при кожному перезапуску. Каталог переведено на БД, а замовлення (`OrdersService`) зберігаються в пам'яті, бо завдання стосується лише каталогу; `createOrder` став асинхронним і бере товар із PostgreSQL.

**Перевірка збереження стану:** після зупинки й повторного запуску NestJS у лозі `У БД вже є записів: 7`, а `GET /medicines` повертає `total: 7`. Дані збереглися.

### Рівень 3. Пагінація, фільтрація, сортування, Soft Delete

**3.1. `PaginationQueryDto`**: `page` (за замовчуванням 1, ≥ 1), `limit` (за замовчуванням 10, 1–100), `search`, а також `sortBy` (`createdAt` | `price` | `title`) та `order` (`ASC` | `DESC`) для сортування. Усі параметри перевіряються `ValidationPipe`, а рядки з URL перетворюються на числа через `@Type(() => Number)`.

```ts
const [data, total] = await this.medicineRepo.findAndCount({
  where: needle ? { title: ILike(`%${needle}%`) } : {},
  order: { [sortBy]: order, id: 'ASC' }, // id робить порядок сторінок стабільним
  skip: (page - 1) * limit,
  take: limit,
});
return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
```

Спецсимволи `%`, `_`, `\` у пошуковому рядку екрануються, тому `?search=%` шукає буквальний знак `%`, а не «все».

**3.2. Soft Delete.** `@DeleteDateColumn()` у сутності, `DELETE` викликає `softDelete(id)`, а `PATCH /medicines/:id/restore` (з `withDeleted: true` для пошуку видаленого запису) викликає `restore(id)`. Якщо запис не був видалений, повертається `409 Conflict`.

**3.3. Додаткові захисні перевірки.** `ParseUUIDPipe` на всіх `:id`: інакше `GET /medicines/123` дістався б до PostgreSQL, і помилка `invalid input syntax for type uuid` перетворилась би на `500`. Так само `productId` у `CreateOrderDto` перевіряється через `@IsUUID()`. Типи в DTO узгоджено з колонками: `dosageMg` перевіряється як `@IsInt()`, `title` обмежено `@MaxLength(150)`, `price` ≤ `99999999.99`.

## 4. Результати

**Перший запуск** на порожній базі: TypeORM створює таблицю, помилок немає:

```text
[Nest] LOG [NestFactory] Starting Nest application...
[Nest] LOG [InstanceLoader] AppModule dependencies initialized +20ms
[Nest] LOG [InstanceLoader] TypeOrmModule dependencies initialized +0ms
creating a new table: public.medicines
[Nest] LOG [InstanceLoader] TypeOrmCoreModule dependencies initialized +27ms
[Nest] LOG [InstanceLoader] MedicinesModule dependencies initialized +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines, GET} route +2ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, GET} route +1ms
[Nest] LOG [RouterExplorer] Mapped {/medicines, POST} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, PATCH} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, DELETE} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id/restore, PATCH} route +1ms
[Nest] LOG [MedicinesService] Ініціалізація модуля завершена. Завантажено початкові тестові дані.
[Nest] LOG [OrdersService] Сервіс замовлень успішно підключено до білінгу та каталогу.
[Nest] LOG [NestApplication] Nest application successfully started +6ms
```

![Docker Compose і запуск застосунку](screenshots/start.png)

**Структура таблиці в PostgreSQL** (`\d medicines`):

```text
         Column         |           Type           | Nullable |      Default
------------------------+--------------------------+----------+--------------------
 id                     | uuid                     | not null | uuid_generate_v4()
 title                  | character varying(150)   | not null |
 slug                   | character varying(200)   | not null |
 price                  | numeric(10,2)            | not null |
 dosageMg               | integer                  | not null |
 isPrescriptionRequired | boolean                  | not null | false
 expirationDate         | date                     | not null |
 createdAt              | timestamp with time zone | not null | now()
 updatedAt              | timestamp with time zone | not null | now()
 deletedAt              | timestamp with time zone |          |
```

**Результати тестів** (у базі 7 записів: 2 початкові + 5 створених):

| Сценарій | Результат |
|---|---|
| `GET /medicines?page=1&limit=3` | 3 записи, `meta: { total: 7, page: 1, limit: 3, totalPages: 3 }` |
| `GET /medicines?page=2&limit=3` | 3 записи, `page: 2` |
| `GET /medicines?page=3&limit=3` | 1 запис (остання сторінка) |
| `GET /medicines?search=пара` | `Парацетамол`, `total: 1` (регістр не враховується) |
| `GET /medicines?search=%` | `total: 0` (спецсимвол екранується) |
| `GET /medicines?sortBy=price&order=ASC&limit=4` | Цитрамон П (45), Аспірин (70), Парацетамол (85), Лоратадин (95) |
| `GET /medicines?page=0&limit=500&sortBy=hack` | **400**, `page must not be less than 1`, `limit must not be greater than 100`, `sortBy must be one of ...` |
| `PATCH /medicines/:id` `{"title":"Аспірин Кардіо","price":82.5}` | **200**, `slug` перераховано: `aspiryn-kardio` |
| `DELETE /medicines/:id` | **204 No Content**, `total` 7 → 6 |
| `GET /medicines/:id` (видалений) | **404 Not Found** |
| Рядок у БД після DELETE | лишається, `deletedAt IS NOT NULL` (перевірено через `psql`) |
| `PATCH /medicines/:id/restore` | **200**, `{"message":"Сутність успішно відновлена"}`, `total` знову 7 |
| Повторний `restore` | **409 Conflict** |
| `GET /medicines/123` | **400**, `Validation failed (uuid is expected)` |
| `GET /medicines/<невідомий UUID>` | **404 Not Found** |
| `POST /orders` для Парацетамолу ×2 | **201**: ціна 85 → `subtotal` 170, `taxAmount` 34, `total` 204 |
| `POST /orders` з невідомим UUID | **404 Not Found** |
| Перезапуск застосунку | `У БД вже є записів: 7`, дані збережені |

Приклад відповіді (запис із БД):

```json
{
  "id": "d646b8e5-8225-476d-a0bd-5f2c675e5003",
  "title": "Ібупрофен",
  "slug": "ibuprofen",
  "price": 120,
  "dosageMg": 400,
  "isPrescriptionRequired": false,
  "expirationDate": "2028-01-01",
  "createdAt": "2026-11-30T06:55:01.748Z",
  "updatedAt": "2026-11-30T06:55:01.748Z",
  "deletedAt": null
}
```

## 5. Відповіді на контрольні питання

**1. Що таке ORM? Переваги й недоліки TypeORM порівняно з чистим SQL.**
ORM (Object-Relational Mapping) відображає таблиці реляційної БД на класи, а рядки на об'єкти, тому з даними працюють мовою програмування, а не SQL. Переваги: менше шаблонного коду, типобезпека, автоматична генерація схеми, захист від SQL-ін'єкцій (параметризовані запити), незалежність від конкретної СУБД, зручні зв'язки між сутностями. Недоліки: додатковий шар абстракції та накладні витрати, складні запити важко виразити (інколи потрібен QueryBuilder або сирий SQL), можливі неефективні запити (проблема N+1), ризик не розуміти, який SQL насправді виконується.

**2. Чому `synchronize: true` не можна використовувати в production?**
TypeORM при кожному старті порівнює сутності зі схемою БД і сам змінює таблиці. Перейменування поля чи зміна типу може призвести до видалення колонки разом із даними, а зміни ніхто не контролює й не перевіряє. У production схему змінюють через **міграції**: версіоновані, переглянуті, відтворювані скрипти, які можна відкотити.

**3. Автоінкремент проти UUID.**
Автоінкремент: компактний (4 або 8 байт), впорядкований, швидкий для індексів, але передбачуваний (можна перебирати `/items/1`, `/items/2` і дізнатись кількість записів) і генерується лише самою БД. UUID: 128-бітний, глобально унікальний, його можна згенерувати де завгодно (на клієнті чи на іншому сервері) без звернення до БД. У розподілених системах це дозволяє зливати дані з кількох баз без конфліктів ключів і не розкриває кількість записів. Мінуси: більший розмір і менш ефективні індекси.

**4. Базові методи `Repository<T>`.**
Вибірка: `find`, `findBy`, `findOne`, `findOneBy`, `findAndCount`, `count`, `exists`. Створення в пам'яті: `create`. Збереження: `save` (INSERT або UPDATE), `insert`. Оновлення: `update(criteria, partial)`. Видалення: `delete`, `remove`, `softDelete`, `softRemove`, `restore`.

**5. `delete()` проти `remove()`.**
`delete(id)` одразу виконує SQL `DELETE` за умовою, не потребує завантаження сутності, не запускає subscribers і не повертає видалену сутність. `remove(entity)` приймає **завантажений об'єкт-сутність**, видаляє його, запускає хуки та subscribers і повертає цю сутність (без `id`). `delete` швидший, `remove` зручний, коли потрібна повна обробка життєвого циклу.

**6. Як влаштований Soft Delete?**
Колонка `@DeleteDateColumn()` зберігає час видалення (або `NULL`). `softDelete(id)` лише записує поточний час у `deletedAt`, рядок лишається. Методи `find*` автоматично додають умову `deletedAt IS NULL`, тому видалені записи зникають із видачі; їх можна отримати з опцією `withDeleted: true`, а повернути через `restore(id)`. Для аудиту це дає збережену історію, можливість відновлення помилково видалених даних, та відомість, **коли** запис видалили. Також не ламаються зв'язки (зовнішні ключі).

**7. Пагінація через `skip` і `take`.**
`take` задає, скільки записів повернути (розмір сторінки, `limit`), `skip` скільки рядків пропустити. Для сторінки `page` розміром `limit`: `skip = (page - 1) * limit`. Приклад: `page = 3`, `limit = 3` → `skip = 6`, `take = 3`, тобто записи 7-9. У PostgreSQL це `OFFSET 6 LIMIT 3`. Для детермінованого результату обов'язково додають `order`.

**8. Що робить `findAndCount()` і чому краще за `find()` + `count()`?**
Повертає кортеж `[записи, загальна_кількість]`. Кількість рахується за тією ж умовою `where`, що й вибірка, але **без** `skip`/`take`, тому `total` дозволяє обчислити `totalPages`. Перевага: один виклик замість двох, обидва запити будуються з тими самими умовами (немає ризику розбіжності), менше коду й помилок. Якщо між двома окремими викликами змінились дані, `find()` і `count()` могли б дати неузгоджені результати.

## 6. Інструкція із запуску та перевірки

Потрібні Node.js 18+ та Docker (Docker Desktop на Windows).

```bash
cd Lab-07
docker compose up -d     # запуск PostgreSQL
docker compose ps        # перевірка: контейнер nest_store_db у стані running
npm install
npm run start:dev        # сервер на http://localhost:3000
```

Для тестування відкрити `requests.http` у VS Code (REST Client) і натискати `Send Request` по черзі зверху вниз. Зупинка бази: `docker compose down` (дані зберігаються у volume `pgdata`; `docker compose down -v` видаляє їх).

## 7. Висновок

У роботі in-memory сховище каталогу замінено на PostgreSQL 16, розгорнутий через Docker Compose, з доступом через TypeORM. Описано сутність `MedicineEntity` зі строгими типами колонок, UUID-ключем та колонками аудиту, сервіс переписано на `Repository<MedicineEntity>`. Реалізовано offset-пагінацію з метаданими, пошук `ILike`, сортування та м'яке видалення з відновленням. Додатково захищено маршрути (`ParseUUIDPipe`, `@IsUUID()`) і узгоджено валідацію DTO з типами колонок. Усі сценарії перевірено на реальній БД, зокрема збереження даних після перезапуску.

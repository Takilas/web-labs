# Практична робота № 8

**Тема:** Моделювання зв'язків між сутностями та керування міграціями
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека

---

## 1. Мета роботи

- Опанувати моделювання реляційних зв'язків (One-to-One, One-to-Many / Many-to-One, Many-to-Many) в ORM TypeORM.
- Навчитися налаштовувати каскадні операції та поведінку при видаленні (`cascade`, `onDelete`).
- Налаштувати TypeORM CLI та `DataSource` для версіонування схеми через міграції.
- Навчитися генерувати, застосовувати та відкочувати міграції (`migration:generate`, `migration:run`, `migration:revert`).
- Побудувати вибірки з об'єднанням зв'язаних таблиць через `QueryBuilder`.
- Забезпечити атомарність збереження взаємопов'язаних сутностей через транзакції (`DataSource.transaction`).

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:**

- ОС: Windows 10/11
- Середовище розробки: Visual Studio Code (розширення REST Client)
- Платформа виконання: Node.js 20+ (вимога NestJS 12), npm
- Фреймворк та бібліотеки: NestJS 12, `@nestjs/typeorm`, `typeorm` 1.x, `pg`, `dotenv`, `ts-node`
- База даних: PostgreSQL (контейнер `postgres:16-alpine` через Docker Compose; тести, наведені нижче, виконано на PostgreSQL 19)
- Система контролю версій: Git, GitHub

**Предметна область (варіант 5 — онлайн-аптека):**

| Роль | Сутність | Таблиця | Тип зв'язку |
|---|---|---|---|
| Базова сутність | `MedicineEntity` (Аптека) | `medicines` | — |
| Довідник (1:M) | `ManufacturerEntity` (Фарм-компанія) | `manufacturers` | Many-to-One з боку ліків |
| Багато-до-багатьох (M:N) | `ActiveSubstanceEntity` (Діючі речовини) | `active_substances` + `medicine_active_substances` | Many-to-Many |
| Один-до-одного (1:1) | `StorageConditionEntity` (Умови зберігання) | `storage_conditions` | One-to-One, власник зв'язку — умови зберігання |

**Структура проєкту:**

```
Lab-08/
├── src/
│   ├── database/
│   │   ├── data-source.ts              # DataSource для TypeORM CLI
│   │   └── migrations/                 # згенеровані міграції (3 файли)
│   ├── manufacturers/                  # 1:M (довідник)
│   ├── active-substances/              # M:N
│   ├── storage-conditions/             # 1:1
│   ├── medicines/                      # базова сутність, сервіс, контролер
│   ├── app.module.ts                   # TypeOrmModule.forRoot, synchronize: false
│   └── main.ts
├── scripts/api-test.mjs                # автоматичний прогін сценаріїв
├── logs/                               # логи міграцій, сервера та тестів
├── requests.http                       # колекція запитів для REST Client
├── docker-compose.yml                  # PostgreSQL 16
├── .env / .env.example
├── package.json
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Базовий

#### 1.1. Конфігурація міграцій та DataSource

Файл `src/database/data-source.ts`:

```typescript
export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'ecommerce_db',
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
});
```

Скрипти у `package.json`:

```json
"typeorm": "typeorm-ts-node-esm -d src/database/data-source.ts",
"migration:generate": "npm run typeorm -- migration:generate",
"migration:run": "npm run typeorm -- migration:run",
"migration:revert": "npm run typeorm -- migration:revert"
```

`synchronize` у `TypeOrmModule.forRoot()` вимкнено (`synchronize: false`), схему змінюємо лише міграціями.

#### 1.2. Зв'язок 1:M / M:1 (ліки — фармкомпанія)

На стороні «багато» (`MedicineEntity`) — `@ManyToOne` з `@JoinColumn` і `onDelete: 'SET NULL'` (видалення фармкомпанії не видаляє ліки, а обнуляє посилання):

```typescript
@ManyToOne('ManufacturerEntity', 'medicines', { nullable: true, onDelete: 'SET NULL' })
@JoinColumn({ name: 'manufacturer_id' })
manufacturer: ManufacturerEntity | null;
```

На стороні «один» (`ManufacturerEntity`) — `@OneToMany`:

```typescript
@OneToMany('MedicineEntity', 'manufacturer')
medicines: MedicineEntity[];
```

Згенеровано міграцію `CreateRelations` (команда `npm run migration:generate -- src/database/migrations/CreateRelations`). Фрагмент SQL:

```sql
CREATE TABLE "manufacturers" (... UNIQUE ("name"), PRIMARY KEY ("id"))
CREATE TABLE "medicines" (..., "manufacturer_id" uuid, PRIMARY KEY ("id"))
ALTER TABLE "medicines" ADD CONSTRAINT "FK_..." FOREIGN KEY ("manufacturer_id")
  REFERENCES "manufacturers"("id") ON DELETE SET NULL
```

#### 1.3. Отримання зв'язаних даних

```typescript
findOne(id: string) {
  return this.medicinesRepo.findOne({
    where: { id },
    relations: { manufacturer: true, activeSubstances: true, storageCondition: true },
  });
}
```

Відповідь `GET /medicines/:id` містить вкладений об'єкт `manufacturer` (див. розділ 4).

---

### Рівень 2. Середній

#### 2.1. Зв'язок Many-to-Many (ліки — діючі речовини)

На базовій сутності — `@ManyToMany` з `cascade: true` та `@JoinTable` (власник зв'язку, створює проміжну таблицю):

```typescript
@ManyToMany('ActiveSubstanceEntity', 'medicines', { cascade: true })
@JoinTable({
  name: 'medicine_active_substances',
  joinColumn: { name: 'medicine_id', referencedColumnName: 'id' },
  inverseJoinColumn: { name: 'active_substance_id', referencedColumnName: 'id' },
})
activeSubstances: ActiveSubstanceEntity[];
```

`cascade: true` дозволяє передати речовини без id (лише з назвою) — вони створюються разом із ліками. Якщо речовина з такою назвою вже є (без урахування регістру), використовується існуюча.

#### 2.2. Життєвий цикл міграцій

Послідовність виконання (фрагмент `logs/`):

1. `migration:run` — застосовано 3 міграції з нуля (див. лог нижче).
2. `migration:revert` — відкочено останню міграцію `AddStorageConditions`; у БД зникла таблиця `storage_conditions`.
3. `migration:run` — міграцію накочено повторно; таблиця з'явилася знову.

#### 2.3. Фільтрація через QueryBuilder

```typescript
findBySubstance(substance: string) {
  const qb = this.medicinesRepo
    .createQueryBuilder('medicine')
    .leftJoinAndSelect('medicine.manufacturer', 'manufacturer')
    .leftJoinAndSelect('medicine.activeSubstances', 'substance')
    .innerJoin('medicine.activeSubstances', 'filter');

  if (UUID_RE.test(substance)) {
    qb.where('filter.id = :substance', { substance });
  } else {
    qb.where('LOWER(filter.name) = LOWER(:substance)', { substance });
  }
  return qb.orderBy('medicine.title', 'ASC').getMany();
}
```

Ендпоінт: `GET /medicines?substance=парацетамол` (за назвою або id речовини).

> **Чому `innerJoin` + `leftJoinAndSelect`, а не `innerJoinAndSelect`.** Під час тестування `innerJoinAndSelect` з умовою в `where()` повертав ліки, але вкладений список `activeSubstances` обрізався до речовини, за якою виконано фільтр (у «Цитрамоні» показувалася лише «Парацетамол», хоча є ще «Кофеїн»). Розділення на `innerJoin` (лише для відбору) та `leftJoinAndSelect` (для повного списку) усуває це.

---

### Рівень 3. Просунутий

#### 3.1. Зв'язок One-to-One (ліки — умови зберігання)

Власник зв'язку — `StorageConditionEntity`, у якому зберігається зовнішній ключ `medicine_id` з `onDelete: 'CASCADE'`:

```typescript
@OneToOne('MedicineEntity', 'storageCondition', { onDelete: 'CASCADE' })
@JoinColumn({ name: 'medicine_id' })
medicine: MedicineEntity;
```

Зворотний бік у `MedicineEntity`: `@OneToOne('StorageConditionEntity', 'medicine') storageCondition`.

Міграція `AddStorageConditions` містить `ON DELETE CASCADE` для зовнішнього ключа, тому видалення ліків автоматично видаляє їх умови зберігання.

#### 3.2. Атомарні операції через транзакції

Створення ліків разом з 1:1 та M:N виконується в одній транзакції. Якщо будь-який крок завершується помилкою, всі записи відкочуються:

```typescript
createTransactional(dto: CreateMedicineDto, simulateFailure: boolean) {
  return this.dataSource.transaction(async (manager) => {
    const saved = await this.persistMedicine(manager, dto);   // ліки, речовини, умови
    if (simulateFailure) {
      throw new BadRequestException('Імітація збою після збереження частини даних. Транзакцію відкочено.');
    }
    return saved;
  });
}
```

Усі операції використовують `manager` (`EntityManager`) транзакції, а не репозиторії застосунку. Це важливо: операції через репозиторій виконувалися б поза транзакцією.

Додатково реалізовано:
- `PUT /medicines/:id/full` — повне оновлення базової сутності разом із зв'язками в одній транзакції;
- перевірка від'ємної ціни всередині транзакції (після збереження частини даних), що викликає відкат.

#### 3.3. Агрегат з трьох типів зв'язків

```typescript
findAggregate(id: string) {
  return this.medicinesRepo
    .createQueryBuilder('medicine')
    .leftJoinAndSelect('medicine.manufacturer', 'manufacturer')   // 1:M
    .leftJoinAndSelect('medicine.activeSubstances', 'substance')  // M:N
    .leftJoinAndSelect('medicine.storageCondition', 'storage')    // 1:1
    .where('medicine.id = :id', { id })
    .getOne();
}
```

Ендпоінт: `GET /medicines/:id/aggregate`.

---

## 4. Результати роботи

### 4.1. Міграції (`npm run migration:run`, `migration:revert`, `migration:run`)

Лог з `logs/01`–`03`:

```text
0 migrations are already loaded in the database.
3 migrations were found in the source code.
3 migrations are new migrations must be executed.
Migration CreateRelations1796021804122 has been executed successfully.
Migration AddActiveSubstances1796021849047 has been executed successfully.
Migration AddStorageConditions1796021945394 has been executed successfully.
```

```text
Migration AddStorageConditions1796021945394 has been reverted successfully.
Таблиці після revert: active_substances, manufacturers, medicine_active_substances, medicines, migrations
```

```text
1 migrations are new migrations must be executed.
Migration AddStorageConditions1796021945394 has been executed successfully.
Таблиці після повторного run: active_substances, manufacturers, medicine_active_substances, medicines, migrations, storage_conditions
Записи в migrations: CreateRelations1796021804122, AddActiveSubstances1796021849047, AddStorageConditions1796021945394
```

### 4.2. Запуск сервера (`npm run start`)

```text
> online-store@0.0.1 start
> nest start
AM     LOG [NestFactory] Starting Nest application...
AM     LOG [InstanceLoader] TypeOrmModule dependencies initialized +28ms
AM     LOG [InstanceLoader] AppModule dependencies initialized +0ms
AM     LOG [InstanceLoader] TypeOrmCoreModule dependencies initialized +55ms
AM     LOG [InstanceLoader] TypeOrmModule dependencies initialized +0ms
AM     LOG [InstanceLoader] TypeOrmModule dependencies initialized +0ms
AM     LOG [InstanceLoader] ManufacturersModule dependencies initialized +0ms
AM     LOG [InstanceLoader] MedicinesModule dependencies initialized +0ms
AM     LOG [RoutesResolver] AppController {/}: +4ms
AM     LOG [RouterExplorer] Mapped {/, GET} route +3ms
AM     LOG [RoutesResolver] ManufacturersController {/manufacturers}: +0ms
AM     LOG [RouterExplorer] Mapped {/manufacturers, GET} route +0ms
AM     LOG [RouterExplorer] Mapped {/manufacturers, POST} route +1ms
AM     LOG [RoutesResolver] MedicinesController {/medicines}: +0ms
AM     LOG [RouterExplorer] Mapped {/medicines, GET} route +0ms
AM     LOG [RouterExplorer] Mapped {/medicines/:id, GET} route +1ms
AM     LOG [RouterExplorer] Mapped {/medicines/:id/aggregate, GET} route +0ms
AM     LOG [RouterExplorer] Mapped {/medicines, POST} route +1ms
AM     LOG [RouterExplorer] Mapped {/medicines/transactional, POST} route +0ms
AM     LOG [RouterExplorer] Mapped {/medicines/:id/full, PUT} route +0ms
AM     LOG [RouterExplorer] Mapped {/medicines/:id, PATCH} route +1ms
AM     LOG [RouterExplorer] Mapped {/medicines/:id, DELETE} route +0ms
AM     LOG [NestApplication] Nest application successfully started +1ms
```

### 4.3. Прогін сценаріїв (`npm run test:api`)

```text
=== ТЕСТУВАННЯ ЗВ'ЯЗКІВ, ТРАНЗАКЦІЙ ТА QUERYBUILDER ===
[1] ✓ Створення фармкомпанії (довідник 1:M)
    POST /manufacturers -> 201 Created
    {"id":"1fba0cd3-25d4-4fcb-bb78-f4842f0815f8","name":"Ромашка Фарм","country":"Україна"}
[2] ✓ Створення ліків із посиланням на фармкомпанію (M:1)
    POST /medicines -> 201 Created
    {"id":"0824193a-f5d1-49c3-809a-dfabe2018576","title":"Ібупрофен","price":"120.00","dosageMg":400,"isPrescriptionRequired":false,"expirationDate":"2028-02-15","m…
[3] ✓ Отримання ліків з вкладеним об'єктом manufacturer (relations)
    GET /medicines/0824193a-f5d1-49c3-809a-dfabe2018576 -> 200 OK
    {"id":"0824193a-f5d1-49c3-809a-dfabe2018576","title":"Ібупрофен","price":"120.00","dosageMg":400,"isPrescriptionRequired":false,"expirationDate":"2028-02-15","m…
[4] ✓ Створення з M:N, cascade зберігає нові речовини
    POST /medicines -> 201 Created
    {"id":"6c5c213a-dd22-48dd-baa3-4c808c6fc031","title":"Цитрамон","price":"45.00","dosageMg":240,"isPrescriptionRequired":false,"expirationDate":"2028-09-01","man…
[5] ✓ Фільтр через QueryBuilder: речовина за назвою (без урахування регістру)
    GET /medicines?substance=парацетамол -> 200 OK
    [{"id":"6c5c213a-dd22-48dd-baa3-4c808c6fc031","title":"Цитрамон","price":"45.00","dosageMg":240,"isPrescriptionRequired":false,"expirationDate":"2028-09-01","ma…
[6] ✓ Фільтр повертає ПОВНИЙ список речовин (не обрізаний фільтром)
    GET /medicines?substance=Парацетамол -> 200 OK
    [{"id":"6c5c213a-dd22-48dd-baa3-4c808c6fc031","title":"Цитрамон","price":"45.00","dosageMg":240,"isPrescriptionRequired":false,"expirationDate":"2028-09-01","ma…
[7] ✓ Фільтр за id речовини (UUID)
    GET /medicines?substance=ab509db7-393d-4429-ad15-1a69b27c2bce -> 200 OK
    [{"id":"6c5c213a-dd22-48dd-baa3-4c808c6fc031","title":"Цитрамон","price":"45.00","dosageMg":240,"isPrescriptionRequired":false,"expirationDate":"2028-09-01","ma…
[8] ✓ Фільтр без параметра -> 400
    GET /medicines -> 400 Bad Request
    {"message":"Вкажіть параметр substance (id або назва діючої речовини)","error":"Bad Request","statusCode":400}
[9] ✓ Створення через транзакцію: ліки + 1:1 + M:N (201)
    POST /medicines/transactional -> 201 Created
    {"id":"48cb477b-aead-4530-a520-cd2840843030","title":"Аспірин","price":"70.00","dosageMg":500,"isPrescriptionRequired":false,"expirationDate":"2027-08-01","manu…
[10] ✓ Імітація збою в транзакції після збереження -> відкат (400)
    POST /medicines/transactional?simulateFailure=true -> 400 Bad Request
    {"message":"Імітація збою після збереження частини даних. Транзакцію відкочено.","error":"Bad Request","statusCode":400}
[11] ✓ Перевірка БД: після відкату рядків не додано
    medicines: 3 -> 3; речовина «ТестоваРечовина» у БД: 0 рядків
[12] ✓ Від'ємна ціна в транзакції -> відкат (400)
    POST /medicines/transactional -> 400 Bad Request
    {"message":"Ціна не може бути від'ємною. Транзакцію відкочено.","error":"Bad Request","statusCode":400}
[13] ✓ Агрегат: 1:1 + 1:M + M:N одним запитом QueryBuilder
    GET /medicines/48cb477b-aead-4530-a520-cd2840843030/aggregate -> 200 OK
    {"id":"48cb477b-aead-4530-a520-cd2840843030","title":"Аспірин","price":"70.00","dosageMg":500,"isPrescriptionRequired":false,"expirationDate":"2027-08-01","manu…
[14] ✓ Повне оновлення з транзакцією (PUT /:id/full, успіх)
    PUT /medicines/6c5c213a-dd22-48dd-baa3-4c808c6fc031/full -> 200 OK
    {"id":"6c5c213a-dd22-48dd-baa3-4c808c6fc031","title":"Цитрамон Форте","price":"55.00","dosageMg":500,"isPrescriptionRequired":false,"expirationDate":"2028-09-01…
[15] ✓ Повне оновлення з імітацією збою -> відкат, дані не змінено
    PUT /medicines/6c5c213a-dd22-48dd-baa3-4c808c6fc031/full?simulateFailure=true -> 400 Bad Request
    {"message":"Імітація збою. Оновлення відкочено.","error":"Bad Request","statusCode":400}
[16] ✓ Перевірка, що після відкату збережено попередні дані
    GET /medicines/6c5c213a-dd22-48dd-baa3-4c808c6fc031 -> 200 OK
    {"id":"6c5c213a-dd22-48dd-baa3-4c808c6fc031","title":"Цитрамон Форте","price":"55.00","dosageMg":500,"isPrescriptionRequired":false,"expirationDate":"2028-09-01…
[17] ✓ Часткове оновлення (PATCH лише price)
    PATCH /medicines/6c5c213a-dd22-48dd-baa3-4c808c6fc031 -> 200 OK
    {"id":"6c5c213a-dd22-48dd-baa3-4c808c6fc031","title":"Цитрамон Форте","price":60,"dosageMg":500,"isPrescriptionRequired":false,"expirationDate":"2028-09-01","ma…
[18] ✓ Видалення ліків (204 No Content)
    DELETE /medicines/48cb477b-aead-4530-a520-cd2840843030 -> 204 No Content
[19] ✓ Каскад: умови зберігання 1->0, записи M:N 1->0
[20] ✓ Видалення неіснуючого запису -> 404
    DELETE /medicines/00000000-0000-0000-0000-000000000000 -> 404 Not Found
    {"message":"Лікарський засіб з ID 00000000-0000-0000-0000-000000000000 не знайдено","error":"Not Found","statusCode":404}

=== ПІДСУМОК: пройдено 20 з 20 перевірок ===
```

Перевірка стану БД (вибірка зі стану після прогону, фрагмент):

- після імітації збою (`simulateFailure=true`) кількість рядків у `medicines` не змінилася, речовина `ТестоваРечовина` не збереглася;
- після видалення ліків рядки з `storage_conditions` та `medicine_active_substances` для них зникли (каскад).

---

## 5. Відповіді на контрольні питання

**1. Чим відрізняються зв'язки One-to-Many, Many-to-One, Many-to-Many та One-to-One?**
One-to-Many і Many-to-One — це один і той самий зв'язок, розглянутий з двох боків: один запис батьківської таблиці пов'язаний з багатьма записами дочірньої. Зовнішній ключ завжди лежить на стороні «багато» (у роботі — `medicines.manufacturer_id`). Many-to-Many: кожен запис першої таблиці може бути пов'язаний з багатьма записами другої і навпаки; реалізується через проміжну таблицю з двома зовнішніми ключами (`medicine_active_substances`). One-to-One: кожен запис пов'язаний рівно з одним записом іншої таблиці; зовнішній ключ має бути унікальним (TypeORM робить його `UNIQUE`).

**2. Для чого `@JoinColumn()` і на якому боці зв'язку він розташовується?**
`@JoinColumn()` задає назву стовпця зовнішнього ключа і вказує, що саме ця сторона є власником зв'язку, тобто в її таблиці фізично зберігається ключ. Для Many-to-One це сторона «багато» (`@ManyToOne` + `@JoinColumn` у `MedicineEntity`). Для One-to-One власник довільний, але один з боків має мати `@JoinColumn`; у роботі це `StorageConditionEntity`. Сторона з `@OneToMany` або `@OneToOne` без `@JoinColumn` є оберненою і лише читає дані.

**3. Чому для Many-to-Many потрібен `@JoinTable()` і які стовпці формуються в проміжній таблиці?**
Реляційна СКБД не може виразити M:N без третьої таблиці. `@JoinTable()` вказує назву такої таблиці та імена її стовпців. У `medicine_active_substances` створюються два стовпці: `medicine_id` (зовнішній ключ на `medicines`) і `active_substance_id` (зовнішній ключ на `active_substances`). Їхня комбінація утворює складений первинний ключ, тож одна пара «ліки–речовина» не дублюється. Обидва стовпці мають індекси.

**4. Призначення `cascade: true` і які ризики він спричиняє?**
`cascade: true` дозволяє зберігати зв'язані сутності разом з основною: TypeORM сам виконує `INSERT` для нових речовин, переданих без id. Ризики: випадкове створення зайвих записів через помилку у вхідних даних, каскадне оновлення чи видалення пов'язаних даних, якщо задано `cascade: ['remove']`, а також складніший контроль цілісності. Тому в роботі каскад увімкнено лише для M:N, де дочірні речовини є довідником, і використано пошук існуючих записів за назвою, щоб не дублювати їх.

**5. Чим `onDelete: 'CASCADE'` відрізняється від `onDelete: 'SET NULL'`?**
`CASCADE` видаляє дочірні записи разом з батьківським (умови зберігання видаляються з ліками). `SET NULL` залишає дочірній запис, але обнуляє зовнішній ключ (ліки залишаються після видалення фармкомпанії, поле `manufacturer_id` стає `NULL`). Вибір залежить від змісту зв'язку: умови зберігання без ліків втрачають сенс, тому `CASCADE`; ліки без виробника лишаються валідними, тому `SET NULL`.

**6. Чому `synchronize: true` заборонено на production і які задачі вирішують міграції?**
`synchronize: true` порівнює класи сутностей зі схемою і змінює таблиці автоматично під час старту. При перейменуванні поля або зміні типу воно може видалити стовпець разом з даними, а результат не можна перевірити заздалегідь і не можна відкотити. Міграції фіксують кожну зміну схеми як окремий файл з `up` та `down`: вони версіонують схему разом з кодом, однаково застосовуються на всіх середовищах, можна переглянути SQL перед застосуванням і відкотити зміну.

**7. Як влаштований механізм відкату міграції `migration:revert`?**
TypeORM зберігає в таблиці `migrations` імена застосованих міграцій. `migration:revert` знаходить останню застосовану, виконує її метод `down()` і видаляє її запис з таблиці `migrations`. У роботі `down()` кожної міграції містить зворотні SQL-команди (`DROP CONSTRAINT`, `DROP INDEX`, `DROP TABLE`) у порядку, оберненому до `up()`. Це видно в `logs/02-migration-revert.log`.

**8. У яких ситуаціях `QueryBuilder` доцільніший за `find()`?**
Якщо потрібно з'єднати кілька таблиць з умовою на зв'язану сутність (фільтр ліків за діючою речовиною), виконати агрегацію, складну динамічну фільтрацію або вибрати лише частину полів. `find()` з `relations` підвантажує зв'язки, але не вміє фільтрувати головну сутність за полями зв'язаної (для цього потрібні `where` з вкладеними умовами, які обмежені), і не дає контролю над типом `JOIN`. `QueryBuilder` дає явний контроль: `innerJoin` для відбору, `leftJoinAndSelect` для повного вкладеного списку, параметризовані умови.

**9. Що таке ACID і як `DataSource.transaction()` гарантує неподільність?**
ACID: **Atomicity** (атомарність: усе або нічого), **Consistency** (узгодженість: після транзакції виконуються обмеження схеми), **Isolation** (ізоляція: паралельні транзакції не бачать проміжних результатів), **Durability** (довговічність: зафіксовані дані зберігаються після збою). `DataSource.transaction(callback)` відкриває транзакцію (`BEGIN`), передає callback `EntityManager`, прив'язаний до цього з'єднання, і завершує її `COMMIT`, якщо callback успішний. Якщо callback кидає виняток, виконується `ROLLBACK`, і жодна зміна не зберігається. Імітацію цього в роботі перевірено прогоном: після відкату кількість рядків не змінилася.

---

## 6. Інструкція із запуску та перевірки

```bash
cd Lab-08
npm install

# 1. База даних (Docker Compose, PostgreSQL 16)
docker compose up -d

# 2. Міграції
npm run migration:run

# 3. Запуск сервера
npm run start

# 4. У другому терміналі: прогін сценаріїв
npm run test:api
```

Відкат і повторне накочування:

```bash
npm run migration:revert
npm run migration:run
```

Для інтерактивного тестування відкрийте `requests.http` у VS Code (розширення REST Client) і натискайте «Send Request».

**Примітки:**
- Проєкт є ESM, тому CLI запускається через `typeorm-ts-node-esm` (з `ts-node`), а не через `typeorm-ts-node-commonjs`.
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` читаються з `.env` (шаблон у `.env.example`).

## 7. Висновок

У роботі реалізовано предметну модель варіанта 5 з трьома типами зв'язків: Many-to-One з фармкомпанією (з `SET NULL`), Many-to-Many з діючими речовинами (проміжна таблиця, `cascade: true`) та One-to-One з умовами зберігання (`CASCADE`). Схему переведено на міграції: `synchronize` вимкнено, три міграції згенеровано CLI, застосовано, відкочено та накочено повторно з перевіркою стану БД. Вибірки реалізовано через `QueryBuilder`, а складні операції створення і повного оновлення виконуються в транзакціях з відкатом. Усі 20 сценаріїв автоматичного прогону пройдено.

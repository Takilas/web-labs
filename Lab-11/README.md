# Практична робота № 11

**Тема:** Автоматизоване тестування та документування API
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека

---

## 1. Мета роботи

- Опанувати автоматизоване тестування NestJS-застосунку засобами Jest і Supertest.
- Створювати модульні тести сервісів і контролерів з мокуванням залежностей (`jest.fn()`, `Test.createTestingModule()`).
- Створювати наскрізні (E2E) тести з емуляцією HTTP-запитів через Supertest.
- Збирати метрики покриття коду (`jest --coverage`) та аналізувати звіти.
- Засвоїти OpenAPI 3.0 і налаштувати інтерактивну документацію Swagger UI (`@nestjs/swagger`).
- Налаштувати авторизацію Bearer JWT у Swagger та тестувати захищені маршрути через кнопку «Authorize».
- Підготувати контейнеризацію застосунку через багатоетапний Dockerfile.

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:**

- ОС: Windows 10/11
- Середовище розробки: Visual Studio Code, браузер
- Платформа виконання: Node.js 22 LTS, npm
- Тестування: Jest 30, ts-jest, Supertest, `@nestjs/testing`, `@jest/globals`
- Документування: `@nestjs/swagger`, `swagger-ui-express`
- Валідація та авторизація: `class-validator`, `class-transformer`, `@nestjs/jwt`
- База даних: PostgreSQL 16 (Docker Compose); тестова БД `ecommerce_test` створюється автоматично
- Система контролю версій: Git, GitHub

**Предметна область (варіант 5 — онлайн-аптека):**

| Параметр | Значення |
|---|---|
| Розділ Swagger (`@ApiTags`) | Фармацевтичний каталог |
| Ключові сутності для тестів | `MedicinesService`, `MedicinesController`, `CreateMedicineDto` |
| Граничний випадок валідації | прострочена дата придатності та невалідний формат дозування |

**Структура проєкту:**

```
Lab-11/
├── src/
│   ├── auth/                         # JWT: AuthService, JwtAuthGuard, /auth/login
│   ├── common/validators/            # IsFutureDate (прострочена дата)
│   ├── medicines/
│   │   ├── dto/                      # CreateMedicineDto, UpdateMedicineDto (+ dto.spec.ts)
│   │   ├── medicines.service.ts
│   │   ├── medicines.service.spec.ts     # unit: мок репозиторію та DataSource
│   │   ├── medicines.controller.ts       # Swagger-розмітка, JwtAuthGuard
│   │   └── medicines.controller.spec.ts  # unit: мок сервісу
│   ├── app.setup.ts                  # ValidationPipe та Swagger (спільне для main.ts і E2E)
│   └── main.ts
├── test/
│   ├── global-setup.mjs              # створення ecommerce_test і міграції
│   └── medicines.e2e-spec.ts         # наскрізні тести (Supertest)
├── coverage/                         # HTML-звіт покриття (lcov-report/index.html)
├── logs/                             # логи тестів, сервера, живих перевірок
├── Dockerfile                        # багатоетапна збірка
├── .dockerignore
├── jest.config.mjs
├── requests.http
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Базовий

#### 1.1. Модульний тест сервісу з мокуванням репозиторію

Тестовий модуль збирається через `Test.createTestingModule()`. Репозиторій TypeORM підміняється об'єктом із функціями `jest.fn()` за токеном `getRepositoryToken(MedicineEntity)`:

```typescript
const module = await Test.createTestingModule({
  providers: [
    MedicinesService,
    { provide: getRepositoryToken(MedicineEntity), useValue: repo },
    { provide: DataSource, useValue: dataSource },
  ],
}).compile();
```

Тест успішного створення перевіряє повернений об'єкт і факт збереження:

```typescript
it('повинен успішно створити лікарський засіб і викликати збереження', async () => {
  const result = await service.create(dto);
  expect(manager.save).toHaveBeenCalledTimes(1);
  expect(result.id).toBe('uuid-1');
});
```

#### 1.2. Позитивний і негативний сценарії пошуку за ID

```typescript
it('повинен повернути запис за ID (позитивний сценарій)', async () => {
  repo.findOne.mockResolvedValue({ id: 'abc', ...dto });
  await expect(service.findOne('abc')).resolves.toEqual({ id: 'abc', ...dto });
});

it('повинен викинути NotFoundException, якщо запису немає (негативний сценарій)', async () => {
  repo.findOne.mockResolvedValue(null);
  await expect(service.findOne('missing-id')).rejects.toThrow(NotFoundException);
});
```

#### 1.3. Базова інтеграція Swagger

Налаштування в `src/app.setup.ts`, документація доступна на `http://localhost:3000/api/docs`:

```typescript
const config = new DocumentBuilder()
  .setTitle('Онлайн-аптека · E-Commerce Platform API')
  .setDescription('Технічна документація REST API онлайн-магазину (варіант 5 — фармацевтичний каталог)')
  .setVersion('1.0')
  .addBearerAuth()
  .build();
SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
```

---

### Рівень 2. Середній

#### 2.1. Модульний тест контролера

Сервіс замінено на об'єкт із підставними відповідями. Перевіряється, що контролер передає правильні аргументи:

```typescript
it('findAll передає обрізаний параметр substance до сервісу', async () => {
  await controller.findAll('  Парацетамол ');
  expect(service.findBySubstance).toHaveBeenCalledWith('Парацетамол');
});

it('createTransactional передає simulateFailure=true лише для рядка "true"', async () => {
  await controller.createTransactional(dto, 'true');
  expect(service.createTransactional).toHaveBeenNthCalledWith(1, dto, true);
});
```

#### 2.2. Документування DTO та маршрутів

Кожне поле DTO має `@ApiProperty` з описом, прикладом і типом. Наприклад:

```typescript
@ApiProperty({ description: 'Ціна в грн (не може бути від\'ємною)', example: 85, minimum: 0 })
@IsNumber({ maxDecimalPlaces: 2 })
@Min(0, { message: 'price не може бути від\'ємною' })
readonly price: number;
```

Маршрути контролера мають `@ApiTags`, `@ApiOperation` і `@ApiResponse` з кодами 201, 400, 401, 404:

```typescript
@Post()
@HttpCode(HttpStatus.CREATED)
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiOperation({ summary: 'Створити лікарський засіб (лише адміністратор)' })
@ApiResponse({ status: 201, description: 'Лікарський засіб успішно створено' })
@ApiBadRequestResponse({ description: 'Некоректні дані: від\'ємна ціна, порожня назва, прострочена дата тощо' })
@ApiUnauthorizedResponse({ description: 'Відсутній або недійсний Bearer-токен' })
create(@Body() dto: CreateMedicineDto) { ... }
```

#### 2.3. Bearer JWT та кнопка «Authorize»

`.addBearerAuth()` додає у специфікацію схему `bearer` (тип `http`, формат `JWT`). Захист маршрутів реалізовано `JwtAuthGuard`, який читає заголовок `Authorization: Bearer <token>`.

Перевірка у Swagger UI:

1. Відкрийте `http://localhost:3000/api/docs`.
2. У розділі «Автентифікація» виконайте `POST /auth/login` з `{"email":"admin@store.local","password":"admin12345"}` і скопіюйте `accessToken`.
3. Натисніть кнопку **Authorize** угорі сторінки, вставте токен у поле та натисніть **Authorize**, потім **Close**.
4. Тепер `POST /medicines` виконується з токеном і повертає 201. Без авторизації той самий запит дає 401.

#### 2.4. Звіт покриття коду

Запуск: `npm run test:cov`. Консольний звіт:

```text
PASS test/medicines.e2e-spec.ts
PASS src/medicines/medicines.controller.spec.ts
PASS src/medicines/medicines.service.spec.ts
PASS src/medicines/dto/create-medicine.dto.spec.ts
------------------------------------|---------|----------|---------|---------|--------------------------------------------------------------
File                                | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s                                            
------------------------------------|---------|----------|---------|---------|--------------------------------------------------------------
All files                           |    59.5 |    58.22 |    52.7 |   57.73 |                                                              
 src                                |      75 |       75 |   33.33 |   66.66 |                                                              
  app.controller.ts                 |      80 |       75 |      50 |      75 | 10                                                           
  app.service.ts                    |   66.66 |      100 |       0 |      50 | 6                                                            
 src/auth                           |     100 |     87.5 |     100 |     100 |                                                              
  auth.controller.ts                |     100 |       75 |     100 |     100 | 9-23                                                         
  auth.service.ts                   |     100 |    92.85 |     100 |     100 | 13                                                           
  jwt-auth.guard.ts                 |     100 |       90 |     100 |     100 | 12                                                           
 src/auth/dto                       |     100 |      100 |     100 |     100 |                                                              
  login.dto.ts                      |     100 |      100 |     100 |     100 |                                                              
 src/common/validators              |    90.9 |    83.33 |     100 |     100 |                                                              
  is-future-date.decorator.ts       |    90.9 |    83.33 |     100 |     100 | 16                                                           
 src/manufacturers                  |   66.66 |       75 |   33.33 |      60 |                                                              
  manufacturers.controller.ts       |   71.42 |       75 |   33.33 |   66.66 | 10,15                                                        
  manufacturers.service.ts          |      60 |       75 |   33.33 |      50 | 14-18                                                        
 src/medicines                      |   60.74 |    51.68 |   76.92 |   60.39 |                                                              
  medicines.controller.ts           |   90.47 |    79.16 |   77.77 |      90 | 78,147                                                       
  medicines.service.ts              |   53.48 |    41.53 |   76.47 |   53.08 | 51-61,77,106-126,147,149,151,157,200,217-228,237-243,253-271 
 src/medicines/dto                  |   88.23 |      100 |      50 |   88.23 |                                                              
  create-medicine.dto.ts            |   88.23 |      100 |      50 |   88.23 | 138,147                                                      
 src/notifications                  |   46.15 |    61.11 |    8.33 |   41.66 |                                                              
  events.gateway.ts                 |      36 |       50 |       0 |   33.33 | 24-28,33,38,49-57,65-77                                      
  mail.service.ts                   |   57.14 |      100 |       0 |      50 | 19-28                                                        
  notifications.controller.ts       |   71.42 |       75 |   33.33 |   66.66 | 14-15                                                        
 src/notifications/templates        |   16.66 |        0 |       0 |   16.66 |                                                              
  prescription-approved.template.ts |   16.66 |        0 |       0 |   16.66 | 9-21                                                         
 src/prescriptions                  |   26.92 |    43.75 |   22.22 |      24 |                                                              
  prescriptions.controller.ts       |   66.66 |       75 |      25 |    62.5 | 14,19,28                                                     
  prescriptions.service.ts          |    18.6 |    33.33 |      20 |   16.66 | 38-127                                                       
------------------------------------|---------|----------|---------|---------|--------------------------------------------------------------

Test Suites: 4 passed, 4 total
Tests:       31 passed, 31 total
Snapshots:   0 total
Time:        2.789 s, estimated 4 s
Ran all test suites.
```

HTML-звіт: відкрийте `coverage/lcov-report/index.html` у браузері.

**Аналіз.** Загальне покриття 59.5% за рядками. Найменше покрито `medicines.service.ts` (53%): методи `createTransactional` з реальним збереженням зв'язків, `updateFull`, `resolveSubstances` та `resolveManufacturer` перевіряються лише частково, тому непокриті рядки 106–126 та 217–271. Контролер покрито на 90%. Найповніше покрито DTO-валідацію (граничні випадки варіанта 5). Для підвищення покриття наступним кроком варто додати юніт-тести на гілки з `manufacturerId` та `activeSubstances` у сервісі.

---

### Рівень 3. Просунутий

#### 3.1. Наскрізні тести (E2E) через Supertest

Тест створює повноцінний `INestApplication` з тим самим `ValidationPipe`, що й у `main.ts`:

```typescript
app = moduleFixture.createNestApplication();
configureApp(app);          // ValidationPipe з whitelist і transform
setupSwagger(app);
await app.init();
```

Сценарії (усі 8 пройдено):

- `POST /medicines` з валідними даними та токеном → **201 Created** зі структурою відповіді;
- від'ємна ціна та порожня назва → **400 Bad Request** з масивом повідомлень `message: [...]`;
- прострочена дата → **400**;
- `POST /medicines` без токена → **401 Unauthorized**; з недійсним токеном → **401**;
- `DELETE` без токена → **401**;
- невірний пароль при вході → **401**;
- `GET /api/docs-json` → **200** і специфікація з `openapi: 3.0.0`.

Фрагмент:

```typescript
it('POST /medicines без токена -> 401 Unauthorized', async () => {
  await request(app.getHttpServer()).post('/medicines').send(validBody).expect(401);
});
```

#### 3.2. Експорт специфікації OpenAPI

`SwaggerModule.setup('api/docs', ...)` автоматично публікує JSON-специфікацію за адресою `http://localhost:3000/api/docs-json`. Її можна імпортувати в Postman або генератори клієнтів.

#### 3.3. Бонус: контейнеризація (Dockerfile)

Багатоетапна збірка: етап `builder` компілює TypeScript, етап `runner` містить лише production-залежності, зібраний `dist` і `public`, працює від непривілейованого користувача `node`:

```dockerfile
FROM node:22-alpine AS builder
...
RUN npm run build

FROM node:22-alpine AS runner
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]
```

`.dockerignore` виключає `node_modules`, `dist`, `coverage`, `.git`, `.env` та логи.

**Примітка.** Образ не збирався в цьому середовищі (немає Docker Engine). Збірка перевіряється командою `docker build -t store-api .` на вашому комп'ютері. Публічне розгортання (Render/Railway) не виконувалось.

---

## 4. Результати роботи

### 4.1. Живі перевірки через HTTP (Swagger, JWT, валідація)

```text
### GET /api/docs (Swagger UI)
HTTP 200 text/html; charset=utf-8
### GET /api/docs-json (OpenAPI)
openapi: 3.0.0
title: Онлайн-аптека · E-Commerce Platform API
security scheme: {"scheme":"bearer","bearerFormat":"JWT","type":"http"}
paths: /, /manufacturers, /medicines, /medicines/{id}, /medicines/{id}/aggregate, /medicines/transactional, /medicines/{id}/full, /auth/login, /notifications/events/stream, /prescriptions, /prescriptions/{id}, /prescriptions/{id}/status
### POST /medicines без токена
{"message":"Відсутній токен авторизації","error":"Unauthorized","statusCode":401}
HTTP 401
### POST /auth/login
token received: 183 chars
### POST /medicines з токеном, валідні дані
{"id":"a6ff9711-e3ad-4fd5-a0c6-b8d0e61504f2","title":"Цитрамон","price":"45.00","dosageMg":240,"isPrescriptionRequired":false,"expirationDate":"2028-09-01","manufacturer":null,"activeSubstances":[],"storageCondition":null}
HTTP 201
### POST /medicines з токеном, некоректні дані
{"message":["title не може бути порожнім","price не може бути від'ємною","dosageMg має бути додатним","expirationDate має бути датою у форматі YYYY-MM-DD, яка ще не минула"],"error":"Bad Request","statusCode":400}
HTTP 400
### DELETE без токена
HTTP 401
### DELETE з токеном
HTTP 204
```

### 4.2. Старт сервера

```text
[Nest] 1370  - 12/02/2026, 3:29:43 AM     LOG [NestFactory] Starting Nest application...
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [InstanceLoader] MedicinesModule dependencies initialized +0ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines, GET} route +0ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines/:id, GET} route +1ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines/:id/aggregate, GET} route +0ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines, POST} route +1ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines/transactional, POST} route +0ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines/:id/full, PUT} route +1ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines/:id, PATCH} route +0ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/medicines/:id, DELETE} route +0ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [RouterExplorer] Mapped {/auth/login, POST} route +1ms
[Nest] 1370  - 12/02/2026, 3:29:44 AM     LOG [NestApplication] Nest application successfully started +2ms
```

---

## 5. Відповіді на контрольні питання

**1. Відмінності між модульними, інтеграційними та E2E-тестами.**
Модульний тест перевіряє один клас або метод ізольовано, усі залежності замінено моками. Він найшвидший і показує, де саме зламалася логіка. Інтеграційний тест перевіряє взаємодію кількох компонентів, наприклад сервісу з реальним репозиторієм і базою. E2E-тест проганяє повний шлях запиту: маршрутизація, пайпи, гарди, контролер, сервіс, БД і формування відповіді. Він найповільніший, але найближчий до реальної роботи користувача.

**2. Мета мокування під час тестування сервісів.**
Мок ізолює сервіс від БД, мережі та зовнішніх систем. Тест стає детермінованим (не залежить від стану БД), швидким і не змінює дані. Мок дозволяє також змоделювати сценарії, які важко відтворити в реальності: наприклад, `findOne` повертає `null` або `save` кидає помилку. У роботі це `repo.findOne.mockResolvedValue(null)` для перевірки `NotFoundException`.

**3. Що робить `Test.createTestingModule()` і роль `getRepositoryToken()`.**
`Test.createTestingModule()` створює окремий DI-контейнер Nest з лише потрібними провайдерами, без запуску HTTP-сервера. `compile()` збирає його, `module.get()` дає доступ до екземплярів. `getRepositoryToken(MedicineEntity)` повертає внутрішній токен, під яким `@InjectRepository(MedicineEntity)` впроваджує репозиторій. Знаючи цей токен, тест може підставити свій `useValue` замість реального репозиторію.

**4. Три фази шаблону AAA.**
**Arrange** (підготовка): створення моків і вхідних даних. **Act** (дія): виклик тестованого методу. **Assert** (перевірка): `expect(...)` щодо результату або викликів моків. У роботі, наприклад, у тесті на NotFound спочатку `repo.findOne.mockResolvedValue(null)`, потім `service.findOne('missing-id')`, потім `rejects.toThrow(NotFoundException)`.

**5. Як Supertest тестує ендпоінти без реального порту.**
`app.getHttpServer()` повертає внутрішній Node HTTP-сервер застосунку. Supertest передає його в `request(server)` і формує запити напряму до нього. Сервер не слухає мережевий порт (або слухає тимчасовий), запит не проходить через TCP-стек ОС, тому тести запускаються швидко і не конфліктують з портами.

**6. Метрика покриття коду та її показники.**
Покриття показує, яка частина коду виконується тестами. **Statements** — частка виконаних інструкцій. **Branches** — частка перевірених гілок (`if`, `??`, тернарний оператор). **Functions** — частка викликаних функцій. **Lines** — частка рядків з хоча б однією виконаною інструкцією. Високе покриття не гарантує відсутність помилок, але непокриті гілки показують, які сценарії не перевірено.

**7. Що таке OpenAPI і переваги Swagger UI.**
OpenAPI — стандартний опис REST API у форматі JSON або YAML: маршрути, параметри, схеми даних, коди відповідей, методи авторизації. Swagger UI візуалізує цю специфікацію у вигляді інтерактивної сторінки, де можна тестувати запити без окремого клієнта. Переваги: документація завжди відповідає коду (генерується з декораторів), зручна для фронтенд-розробників і партнерів, підтримує автогенерацію клієнтів і контрактне тестування.

**8. Декоратори `@nestjs/swagger` для DTO та маршрутів.**
Для DTO: `@ApiProperty()` (обов'язкове поле) і `@ApiPropertyOptional()` (необов'язкове) з описом, прикладом і типом; `@ApiProperty({ type: () => ... })` для вкладених об'єктів; `PartialType()` для DTO оновлення. Для контролера: `@ApiTags()` (розділ), `@ApiOperation()` (короткий опис дії), `@ApiResponse()` і спеціалізовані `@ApiBadRequestResponse()`, `@ApiNotFoundResponse()`, `@ApiUnauthorizedResponse()`, `@ApiBearerAuth()` (вимога токена), `@ApiQuery()` для параметрів рядка запиту.

**9. Навіщо multi-stage build у Docker.**
Етап збірки містить компілятор, dev-залежності та вихідний код, які потрібні лише для створення `dist`. Фінальний образ копіює тільки результат, тому він менший (немає TypeScript, тестових фреймворків, кешу npm), має меншу поверхню атаки і швидше розгортається. Додатково можна запускати від непривілейованого користувача, що підвищує безпеку.

---

## 6. Інструкція із запуску та перевірки

```bash
cd Lab-11
npm install
docker compose up -d              # PostgreSQL (і Mailpit для листів)
npm run migration:run             # міграції основної БД
npm run start                     # сервер: http://localhost:3000
```

Документація: `http://localhost:3000/api/docs` (Swagger UI), `http://localhost:3000/api/docs-json` (OpenAPI JSON).

Тестування:

```bash
npm test          # усі тести (unit + E2E), тестова БД ecommerce_test створюється автоматично
npm run test:cov  # те саме + покриття та HTML-звіт у coverage/
npm run test:e2e  # лише наскрізні тести
```

Вимоги: Node.js 22 LTS, Docker Desktop.

## 7. Висновок

У роботі покрито сервіс і контролер предметної області варіанта 5 модульними тестами з мокуванням репозиторію та залежностей, написано E2E-тести через Supertest, які перевіряють статуси 201, 400, 401 та валідаційний конвеєр. Налаштовано OpenAPI-документацію з розділом «Фармацевтичний каталог», схемою Bearer JWT та кнопкою «Authorize». Звіт покриття та HTML-звіт зібрано. Загалом пройдено 31 тест, лінтер і перевірка типів без помилок. Підготовлено багатоетапний Dockerfile.

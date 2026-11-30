# Практична робота № 4

**Тема:** Розроблення REST-ендпоінтів засобами NestJS
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека (`/medicines`)
**Рівень виконання:** Рівень 3 (Просунутий)

---

## 1. Мета роботи

- Опанувати архітектурні засади NestJS: модульну організацію, інверсію керування (IoC) та Dependency Injection.
- Навчитися створювати проєкт за допомогою `@nestjs/cli`, дослідити призначення `main.ts` та кореневого модуля `AppModule`.
- Опанувати REST-контролери та маршрутизацію через декоратори `@Get`, `@Post`, `@Patch`, `@Delete`.
- Навчитися витягувати дані із запитів за допомогою `@Param`, `@Query`, `@Body` та формувати типізовані DTO.
- Реалізувати бізнес-логіку в сервісному провайдері з in-memory сховищем, налаштувати HTTP-статуси та виключення (`NotFoundException`).

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:**

- ОС: Windows 10/11
- Середовище розробки: Visual Studio Code (розширення REST Client)
- Платформа виконання: Node.js 18+ (LTS), npm
- Фреймворк: NestJS 11 (`@nestjs/cli`)
- Система контролю версій: Git, GitHub

**Предметна область (варіант 5 — онлайн-аптека):**

| Параметр | Значення |
|---|---|
| Базовий префікс маршруту | `/medicines` |
| Поля CreateDto | `title`, `price`, `dosageMg`, `isPrescriptionRequired`, `expirationDate` |

**Структура каталогу:**

```text
Lab-04/
├── src/
│   ├── medicines/
│   │   ├── dto/
│   │   │   ├── create-medicine.dto.ts   # контракт створення (усі поля обов'язкові)
│   │   │   └── update-medicine.dto.ts   # контракт оновлення (усі поля опціональні)
│   │   ├── medicine.entity.ts           # модель сутності
│   │   ├── medicines.controller.ts      # маршрути /medicines
│   │   └── medicines.service.ts         # in-memory сховище та бізнес-логіка
│   ├── app.module.ts                    # кореневий модуль
│   └── main.ts                          # точка входу
├── screenshots/
│   ├── start.png                        # запуск сервера (мапінг маршрутів)
│   └── requests.png                     # результати requests.http
├── requests.http                        # тестові запити для REST Client
├── package.json
├── tsconfig.json
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Базовий: створення проєкту та оголошення ендпоінтів

**1.1. Ініціалізація проєкту та генерація контролера**

```bash
npx @nestjs/cli@11 new Lab-04 --strict --package-manager npm
cd Lab-04
npx @nestjs/cli g co medicines --no-spec
npm run start:dev
```

CLI автоматично зареєстрував `MedicinesController` у масиві `controllers` модуля `AppModule`. Сервер запускається на `http://localhost:3000`.

**1.2. DTO**

```ts
// dto/create-medicine.dto.ts
export class CreateMedicineDto {
  readonly title: string;
  readonly price: number;
  readonly dosageMg: number;
  readonly isPrescriptionRequired: boolean;
  readonly expirationDate: string; // формат YYYY-MM-DD
}

// dto/update-medicine.dto.ts — усі поля опціональні
export class UpdateMedicineDto {
  readonly title?: string;
  readonly price?: number;
  readonly dosageMg?: number;
  readonly isPrescriptionRequired?: boolean;
  readonly expirationDate?: string;
}
```

DTO оголошено **класами**, а не інтерфейсами: класи зберігаються в JavaScript після компіляції (інтерфейси стираються), тому NestJS може використовувати їхні метадані, зокрема для рантайм-валідації.

### Рівень 2. Повний REST CRUD, HTTP-статуси та in-memory сервіс

**2.1. Сервіс і сховище**

```bash
npx @nestjs/cli g s medicines --no-spec
```

Сервіс позначено `@Injectable()`, у ньому приватне сховище з трьома початковими записами:

```ts
private items: Medicine[] = [
  { id: '1', title: 'Парацетамол', price: 85,  dosageMg: 500, isPrescriptionRequired: false, expirationDate: '2028-05-31' },
  { id: '2', title: 'Амоксицилін', price: 190, dosageMg: 250, isPrescriptionRequired: true,  expirationDate: '2027-11-30' },
  { id: '3', title: 'Ібупрофен',   price: 120, dosageMg: 400, isPrescriptionRequired: false, expirationDate: '2028-02-15' },
];
```

**2.2. Методи сервісу**

```ts
findOne(id: string): Medicine {
  const medicine = this.items.find((m) => m.id === id);
  if (!medicine) {
    throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
  }
  return medicine;
}

create(dto: CreateMedicineDto): Medicine {
  const medicine: Medicine = { id: randomUUID(), ...dto };
  this.items.push(medicine);
  return medicine;
}

update(id: string, dto: UpdateMedicineDto): Medicine {
  const medicine = this.findOne(id); // 404, якщо не знайдено
  const changes = Object.fromEntries(
    Object.entries(dto).filter(([, value]) => value !== undefined),
  );
  Object.assign(medicine, changes); // оновлюються лише передані поля
  return medicine;
}

remove(id: string): void {
  const index = this.items.findIndex((m) => m.id === id);
  if (index === -1) {
    throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
  }
  this.items.splice(index, 1);
}
```

**2.3. Підключення сервісу до контролера (Dependency Injection)**

```ts
@Controller('medicines')
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  @Get(':id')
  findOne(@Param('id') id: string): Medicine {
    return this.medicinesService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)            // 201 Created
  create(@Body() createDto: CreateMedicineDto): Medicine {
    return this.medicinesService.create(createDto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDto: UpdateMedicineDto): Medicine {
    return this.medicinesService.update(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)         // 204 No Content
  remove(@Param('id') id: string): void {
    this.medicinesService.remove(id);
  }
}
```

Контролер не містить бізнес-логіки: він лише приймає запит і делегує виконання сервісу. Екземпляр сервісу створює та передає IoC-контейнер NestJS.

### Рівень 3. Просунутий: query-фільтрація, кастомні заголовки, API-тестування

**3.1. Пошук і обмеження кількості через Query Params**

```ts
// контролер
@Get()
@Header('X-API-Version', '1.0')
@Header('X-Service-Status', 'operational')
findAll(@Query('search') search?: string, @Query('limit') limit?: string): Medicine[] {
  return this.medicinesService.findAll(search, limit);
}

// сервіс
findAll(search?: string, limit?: string): Medicine[] {
  let result = this.items;

  if (search !== undefined && search.trim() !== '') {
    const needle = search.trim().toLowerCase();
    result = result.filter((m) => m.title.toLowerCase().includes(needle));
  }

  if (limit !== undefined) {
    const parsed = Number(limit);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new BadRequestException('Параметр limit має бути невід’ємним цілим числом');
    }
    result = result.slice(0, parsed);
  }
  return result;
}
```

Пошук виконується за підрядком у `title` без урахування регістру (`toLowerCase()`). Некоректний `limit` (наприклад, `abc`) повертає `400 Bad Request`, а не ігнорується мовчки.

**3.2. Кастомні заголовки відповіді**

Декоратори `@Header('X-API-Version', '1.0')` та `@Header('X-Service-Status', 'operational')` додано до методу `@Get()`.

**3.3. Тестування (`requests.http`)**

У корені проєкту створено файл `requests.http` для розширення VS Code REST Client. Він покриває всі сценарії завдання: список, пошук, `limit`, успішне отримання за id, 404, створення (201), часткове оновлення, видалення (204) та повторне видалення (404). Id створеного запису підставляється автоматично через `{{createMedicine.response.body.id}}`.

Запуск сервера (мапінг маршрутів):

```text
[Nest] LOG [NestFactory] Starting Nest application...
[Nest] LOG [InstanceLoader] AppModule dependencies initialized +8ms
[Nest] LOG [RoutesResolver] AppController {/}: +2ms
[Nest] LOG [RouterExplorer] Mapped {/, GET} route +2ms
[Nest] LOG [RoutesResolver] MedicinesController {/medicines}: +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines, GET} route +1ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, GET} route +1ms
[Nest] LOG [RouterExplorer] Mapped {/medicines, POST} route +1ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, PATCH} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, DELETE} route +1ms
[Nest] LOG [NestApplication] Nest application successfully started +1ms
```

![Запуск сервера](screenshots/start.png)

**Результати тестування:**

| № | Запит | Очікуваний результат | Статус |
|---|---|---|---|
| 1 | `GET /medicines` | Масив із 3 записів + заголовки `X-API-Version: 1.0`, `X-Service-Status: operational` | 200 OK |
| 2 | `GET /medicines?search=ПАРА` | Лише «Парацетамол» (регістр не враховується) | 200 OK |
| 3 | `GET /medicines?limit=2` | Рівно 2 записи | 200 OK |
| 4 | `GET /medicines?search=и&limit=1` | Фільтр і обмеження разом: «Амоксицилін» | 200 OK |
| 5 | `GET /medicines?limit=abc` | `{"message":"Параметр limit має бути невід’ємним цілим числом","error":"Bad Request","statusCode":400}` | 400 Bad Request |
| 6 | `GET /medicines/1` | Запис «Парацетамол» | 200 OK |
| 7 | `GET /medicines/99999` | `{"message":"Сутність з ID 99999 не знайдена","error":"Not Found","statusCode":404}` | 404 Not Found |
| 8 | `POST /medicines` (валідне тіло) | Новий запис із згенерованим UUID | 201 Created |
| 9 | `PATCH /medicines/:id` `{"price":55}` | Змінено лише `price`, решта полів збережена | 200 OK |
| 10 | `DELETE /medicines/:id` | Порожнє тіло відповіді | 204 No Content |
| 11 | `DELETE /medicines/:id` (повторно) | `Сутність з ID … не знайдена` | 404 Not Found |

Приклад створення запису:

```http
POST /medicines HTTP/1.1
Content-Type: application/json

{
  "title": "Цитрамон",
  "price": 45,
  "dosageMg": 240,
  "isPrescriptionRequired": false,
  "expirationDate": "2028-09-30"
}

HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8

{
  "id": "24c44fc9-bce5-43ba-8bde-3e662c80a725",
  "title": "Цитрамон",
  "price": 45,
  "dosageMg": 240,
  "isPrescriptionRequired": false,
  "expirationDate": "2028-09-30"
}
```

![GET список із заголовками X-API-Version і X-Service-Status](screenshots/get-list.png)

![404 Not Found](screenshots/get-404.png)

![POST 201 Created](screenshots/post-201.png)

## 4. Відповіді на контрольні питання

**1. Що таке інверсія керування (IoC) та як принцип Dependency Injection реалізований у NestJS?**
Інверсія керування — підхід, за якого клас не створює свої залежності сам (`new Service()`), а отримує їх ззовні; керування створенням і часом життя об'єктів передається контейнеру. Dependency Injection — спосіб реалізації IoC. У NestJS клас-провайдер позначається `@Injectable()` і реєструється в `providers` модуля. Контролер оголошує залежність у конструкторі (`constructor(private readonly medicinesService: MedicinesService)`), а IoC-контейнер за типом параметра знаходить або створює екземпляр (за замовчуванням — singleton) і передає його. Це зменшує зв'язність і спрощує тестування, бо залежність легко підмінити моком.

**2. Різниця між модулем, контролером і провайдером?**
`@Module` — організаційна одиниця, що групує пов'язані `controllers` та `providers` і визначає, що експортується/імпортується (у роботі — `AppModule`). `@Controller` — приймає HTTP-запити, маршрутизує їх до методів і формує відповідь (`MedicinesController`). `@Injectable` (провайдер, зокрема сервіс) — інкапсулює бізнес-логіку й роботу зі сховищем і впроваджується через DI (`MedicinesService`).

**3. Чому для DTO використовуються класи, а не інтерфейси?**
Інтерфейси TypeScript існують лише під час компіляції й повністю стираються. Класи залишаються в JavaScript як реальні об'єкти, тому на них можна навішувати метадані та декоратори (наприклад, `class-validator`) і виконувати рантайм-валідацію вхідних даних. Крім того, NestJS через `emitDecoratorMetadata` може отримати тип параметра, лише якщо це клас.

**4. Які декоратори витягують параметри запиту? Приклади.**
`@Param('id')` — параметр маршруту (`GET /medicines/:id`); `@Query('search')` — query-рядок (`?search=пара`); `@Body()` — тіло запиту (`create(@Body() dto: CreateMedicineDto)`); `@Headers('authorization')` — заголовки запиту. Усі вони використані у цій роботі, окрім `@Headers`.

**5. Який статус за замовчуванням повертають GET, POST, DELETE? Як його змінити?**
За замовчуванням GET → `200 OK`, POST → `201 Created`, DELETE → `200 OK`. Змінити статус можна декоратором `@HttpCode(...)` над методом: наприклад, `@HttpCode(HttpStatus.NO_CONTENT)` для `DELETE` повертає `204`. У роботі `@HttpCode(HttpStatus.CREATED)` для `POST` задано явно, а для `DELETE` встановлено `204`.

**6. Як працює вбудована система обробки виключень? Що повертає `NotFoundException`?**
Виключення, кинуте в контролері чи сервісі, перехоплюється вбудованим глобальним exception filter. Якщо це `HttpException` (або його нащадок), фреймворк перетворює його на HTTP-відповідь із відповідним статусом. `throw new NotFoundException('текст')` повертає `404` та JSON `{"message": "текст", "error": "Not Found", "statusCode": 404}`. Невідомі (не HTTP) помилки повертаються як `500 Internal Server Error`.

**7. Як за допомогою `@Header()` додати кастомний заголовок?**
Декоратор методу з двома аргументами — назва та значення: `@Header('X-API-Version', '1.0')`. Його можна застосувати кілька разів до одного методу. У роботі так додано `X-API-Version` та `X-Service-Status` до `GET /medicines`; їх видно у відповіді (`curl -i` або REST Client).

**8. Різниця між PUT та PATCH?**
`PUT` — **повна** заміна ресурсу: клієнт передає усі поля, відсутні поля вважаються видаленими/скинутими. `PATCH` — **часткове** оновлення: передаються лише змінювані поля, решта лишається незмінною. Обидва методи ідемпотентні в разі однакового тіла запиту. У роботі реалізовано `PATCH` з `UpdateMedicineDto`, де всі поля опціональні.

## 5. Інструкція із запуску та перевірки

```bash
cd Lab-04
npm install
npm run start:dev     # сервер на http://localhost:3000
```

Для тестування відкрити `requests.http` у VS Code (розширення REST Client) і натискати `Send Request` над кожним запитом. Вимоги: Node.js 18+.

## 6. Висновок

У роботі створено NestJS-проєкт через CLI, реалізовано ресурс `/medicines` (онлайн-аптека) з повним CRUD. Бізнес-логіку винесено в `MedicinesService` з in-memory сховищем і підключено до контролера через constructor injection. Використано типізовані DTO-класи, `NotFoundException` для неіснуючих записів, явні статуси `201` та `204`, query-фільтрацію (`search`, `limit`) і кастомні заголовки відповіді. Усі сценарії перевірено через `requests.http`.

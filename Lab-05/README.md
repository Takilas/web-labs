# Практична робота № 5

**Тема:** Модульна архітектура та ін'єкція залежностей у NestJS
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека (`MedicinesModule`, `MedicineEntity`, `MedicinesService`)
**Рівень виконання:** Рівень 3 (Просунутий)

---

## 1. Мета роботи

- Опанувати модульну архітектуру NestJS: feature-модулі та спільний (shared) модуль.
- Засвоїти обмін сервісами між модулями через `@Module({ imports, exports })`.
- Навчитися створювати кастомні провайдери (`useValue`, `useFactory`), токени ін'єкції та використовувати `@Inject()`.
- Опанувати хук життєвого циклу `OnModuleInit` та області видимості провайдерів (scopes).

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:** Windows 10/11, Visual Studio Code (REST Client), Node.js 18+, npm, NestJS 11 (`@nestjs/cli`), Git, GitHub.

**Модульна структура застосунку:**

| Модуль | Тип | Відповідальність |
|---|---|---|
| `MedicinesModule` | Feature | Каталог ліків (CRUD, пошук, `slug`) |
| `OrdersModule` | Feature | Створення замовлень, взаємодія з каталогом |
| `SharedModule` | Shared | `SlugService`, `STORE_CONFIG`, `FEE_CALCULATOR`, `RequestIdService` |
| `AppModule` | Root | Лише `imports: [MedicinesModule, SharedModule, OrdersModule]` |

**Граф залежностей:**

```text
AppModule
├── MedicinesModule ──imports──► SharedModule
├── OrdersModule    ──imports──► MedicinesModule (exports MedicinesService)
│                   ──imports──► SharedModule    (exports SlugService, STORE_CONFIG,
│                                                 FEE_CALCULATOR, RequestIdService)
└── SharedModule
```

**Структура каталогу:**

```text
Lab-05/
├── src/
│   ├── medicines/
│   │   ├── dto/                         # CreateMedicineDto, UpdateMedicineDto
│   │   ├── medicine.entity.ts           # MedicineEntity (з полем slug)
│   │   ├── medicines.controller.ts
│   │   ├── medicines.service.ts         # OnModuleInit, SlugService
│   │   └── medicines.module.ts          # exports: [MedicinesService]
│   ├── orders/
│   │   ├── dto/create-order.dto.ts
│   │   ├── order.entity.ts
│   │   ├── orders.controller.ts
│   │   ├── orders.service.ts            # MedicinesService + STORE_CONFIG + FEE_CALCULATOR
│   │   └── orders.module.ts
│   ├── shared/
│   │   ├── config/
│   │   │   ├── app-config.provider.ts   # STORE_CONFIG (useValue)
│   │   │   └── fee-calculator.provider.ts # FEE_CALCULATOR (useFactory)
│   │   ├── request-id/request-id.service.ts  # Scope.REQUEST
│   │   ├── slug/slug.service.ts
│   │   └── shared.module.ts
│   ├── app.module.ts
│   └── main.ts
├── screenshots/
│   ├── start.png                        # запуск сервера без помилок
│   └── post-orders.png                  # створення замовлення (201)
├── requests.http
├── package.json
├── tsconfig.json
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Базовий: Feature Module та Shared Module

**1.1. Генерація модулів через CLI**

```bash
npx @nestjs/cli g mo medicines
npx @nestjs/cli g mo shared
npx @nestjs/cli g s shared/slug --no-spec
```

**1.2. Ізоляція ресурсу.** Контролер і сервіс `Medicines` зареєстровано в `MedicinesModule`, з кореневого `AppModule` їх видалено. Тепер `AppModule` містить лише імпорти модулів:

```ts
@Module({
  imports: [MedicinesModule, SharedModule, OrdersModule],
})
export class AppModule {}
```

**1.3. `SlugService`.** Метод `generateSlug` транслітерує українські літери, замінює все, крім `a-z0-9`, на дефіси й переводить текст у нижній регістр:

```ts
generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[\u0400-\u04FF]/g, (ch) => UA_TO_LATIN[ch] ?? '')
    .replace(/['’ʼ`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
```

Приклади: `Pro Laptop 16` → `pro-laptop-16`; `Парацетамол` → `paratsetamol`; `Цитрамон П (Форте)` → `tsytramon-p-forte`.

**1.4. Використання в каталозі.** `SharedModule` експортує `SlugService` й імпортується в `MedicinesModule`. `MedicinesService` отримує його через конструктор і генерує `slug` при створенні (а також при зміні `title` у `PATCH`):

```ts
@Module({
  imports: [SharedModule],
  controllers: [MedicinesController],
  providers: [MedicinesService],
  exports: [MedicinesService],
})
export class MedicinesModule {}

constructor(private readonly slugService: SlugService) {}
```

### Рівень 2. Міжмодульна взаємодія та Custom Providers

**2.1. `OrdersModule`**

```bash
npx @nestjs/cli g mo orders
npx @nestjs/cli g s orders --no-spec
npx @nestjs/cli g co orders --no-spec
```

`MedicinesModule` експортує `MedicinesService`, а `OrdersModule` імпортує `MedicinesModule`. Тому `OrdersService` може отримати його через конструктор.

**2.2. `createOrder`**: перевіряє вхідні дані, шукає товар через `medicinesService.findOne()` (кидає `NotFoundException`, якщо товару немає), рахує суму й податок та зберігає замовлення в in-memory масиві:

```ts
const product = this.medicinesService.findOne(dto.productId); // 404, якщо немає
const subtotal = round2(product.price * dto.quantity);
const taxAmount = this.feeCalculator.calculateTax(subtotal);
// total = subtotal + taxAmount
```

**2.3. Custom Provider `useValue` — `STORE_CONFIG`**

```ts
export const STORE_CONFIG = 'STORE_CONFIG';

export interface StoreConfig {
  storeName: string;
  defaultCurrency: string;
  taxPercent: number;
}

export const StoreConfigProvider: Provider = {
  provide: STORE_CONFIG,
  useValue: { storeName: 'Онлайн-аптека', defaultCurrency: 'UAH', taxPercent: 20 },
};
```

**2.4. Custom Provider `useFactory` — `FEE_CALCULATOR`**

```ts
export const FeeCalculatorProvider: Provider = {
  provide: FEE_CALCULATOR,
  useFactory: (config: StoreConfig): FeeCalculator => ({
    calculateTax: (amount) => Math.round(amount * (config.taxPercent / 100) * 100) / 100,
  }),
  inject: [STORE_CONFIG], // фабрика отримує STORE_CONFIG з контейнера
};
```

Обидва токени експортуються з `SharedModule` й впроваджуються в `OrdersService` через `@Inject()`:

```ts
constructor(
  private readonly medicinesService: MedicinesService,
  @Inject(STORE_CONFIG) private readonly config: StoreConfig,
  @Inject(FEE_CALCULATOR) private readonly feeCalculator: FeeCalculator,
) {}
```

### Рівень 3. Просунутий: Lifecycle Hooks, Scope, тестування

**3.1. `OnModuleInit`.** `MedicinesService` при старті додає 2 початкові записи (зі `slug`) і пише повідомлення в `Logger`. `OrdersService` повідомляє про готовність до прийому замовлень.

**3.2. Scope.** У `SharedModule` додано `RequestIdService` зі `Scope.REQUEST`: його конструктор збільшує статичний лічильник і логує створення. Сервіс впроваджено в `MedicinesController` та `OrdersController`. У логах видно, що **на кожен HTTP-запит створюється новий екземпляр** (`#1`, `#2`, `#3`, …).

Важливі спостереження:
- Request-scope «піднімається» вгору по ланцюгу залежностей: споживач (контролер) теж стає request-scoped і створюється заново на кожен запит.
- Для request-scoped провайдерів **хуки життєвого циклу не викликаються**. Тому `RequestIdService` впроваджено лише в контролери, а `MedicinesService` та `OrdersService` лишаються singleton, і їхні `onModuleInit` спрацьовують при старті.

**3.3. Наскрізне тестування (`requests.http`)** — створення товару зі `slug`, список, замовлення (201), замовлення з неіснуючим товаром (404), некоректна кількість (400), список замовлень.

## 4. Результати

**Запуск застосунку.** Усі модулі ініціалізовано, обидва хуки `OnModuleInit` спрацювали, помилок немає:

```text
[Nest] LOG [NestFactory] Starting Nest application...
[Nest] LOG [InstanceLoader] AppModule dependencies initialized +8ms
[Nest] LOG [InstanceLoader] SharedModule dependencies initialized +0ms
[Nest] LOG [InstanceLoader] MedicinesModule dependencies initialized +0ms
[Nest] LOG [InstanceLoader] OrdersModule dependencies initialized +0ms
[Nest] LOG [RoutesResolver] MedicinesController {/medicines}: +2ms
[Nest] LOG [RouterExplorer] Mapped {/medicines, GET} route +1ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, GET} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines, POST} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, PATCH} route +1ms
[Nest] LOG [RouterExplorer] Mapped {/medicines/:id, DELETE} route +0ms
[Nest] LOG [RoutesResolver] OrdersController {/orders}: +0ms
[Nest] LOG [RouterExplorer] Mapped {/orders, POST} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/orders, GET} route +0ms
[Nest] LOG [RouterExplorer] Mapped {/orders/:id, GET} route +0ms
[Nest] LOG [MedicinesService] Ініціалізація модуля завершена. Завантажено початкові тестові дані.
[Nest] LOG [OrdersService] Сервіс замовлень успішно підключено до білінгу та каталогу.
[Nest] LOG [NestApplication] Nest application successfully started +1ms
```

![Запуск сервера](screenshots/start.png)

**Лог областей видимості** (новий екземпляр на кожен запит):

```text
[Nest] LOG [RequestIdService] Створено новий екземпляр, requestId = #1
[Nest] LOG [MedicinesController] [req #1] POST /medicines
[Nest] LOG [RequestIdService] Створено новий екземпляр, requestId = #2
[Nest] LOG [MedicinesController] [req #2] GET /medicines
[Nest] LOG [RequestIdService] Створено новий екземпляр, requestId = #3
[Nest] LOG [OrdersController] [req #3] POST /orders
```

**Результати запитів:**

| № | Запит | Результат | Статус |
|---|---|---|---|
| 1 | `POST /medicines` («Цитрамон П (Форте)») | У відповіді `"slug": "tsytramon-p-forte"` | 201 Created |
| 2 | `GET /medicines` | 3 записи (2 з `OnModuleInit` + новий), у кожного є `slug`: `paratsetamol`, `amoksytsylin`, `tsytramon-p-forte` | 200 OK |
| 3 | `POST /orders` (`productId: "1"`, `quantity: 2`) | `subtotal` 170, `taxAmount` 34, `total` 204 UAH | 201 Created |
| 4 | `POST /orders` (`productId: "non-existent-id"`) | `Сутність з ID non-existent-id не знайдена` | 404 Not Found |
| 5 | `POST /orders` (`quantity: 0`) | `quantity має бути додатним цілим числом` | 400 Bad Request |
| 6 | `GET /orders` | Список оформлених замовлень | 200 OK |

Відповідь на `POST /orders` (запит 3):

```json
{
  "orderId": "ord-f1946b24-f294-493f-8d1c-798cffd180ab",
  "productId": "1",
  "productTitle": "Парацетамол",
  "productSlug": "paratsetamol",
  "customerEmail": "student@college.edu",
  "unitPrice": 85,
  "quantity": 2,
  "subtotal": 170,
  "taxAmount": 34,
  "total": 204,
  "currency": "UAH",
  "status": "confirmed",
  "createdAt": "2026-11-30T00:14:01.860Z"
}
```

![Створення замовлення](screenshots/post-orders.png)

## 5. Відповіді на контрольні питання

**1. Що таке Feature Module та Shared Module?**
Feature Module інкапсулює одну предметну область зі своїми контролерами та провайдерами (`MedicinesModule` — каталог, `OrdersModule` — замовлення). Shared Module містить спільні для кількох модулів утиліти та конфігурацію й експортує їх (`SharedModule`: `SlugService`, `STORE_CONFIG`, `FEE_CALCULATOR`). Feature-модулі розділяють відповідальність, Shared — усуває дублювання коду.

**2. Як працює інкапсуляція провайдерів? Що буде без `exports`?**
Провайдери доступні лише в межах свого модуля. Щоб використати сервіс в іншому модулі, власник має додати його в `exports`, а споживач — імпортувати цей модуль. Без `exports` NestJS на старті кидає помилку `Nest can't resolve dependencies of the X (?)... is available in the Y module`, і застосунок не запускається.

**3. Різниця між `useClass`, `useValue`, `useFactory`?**
`useClass` — контейнер сам створює екземпляр класу (скорочений запис `providers: [Service]`). `useValue` — реєструється готове значення (об'єкт конфігурації, мок). `useFactory` — значення створює функція, яка може отримувати інші залежності через `inject` і виконувати логіку під час створення (у роботі: `FEE_CALCULATOR` будується на основі `STORE_CONFIG`).

**4. Для чого `@Inject()`? Коли ін'єкція за типом неможлива?**
`@Inject(token)` вказує токен залежності явно. Потрібен, коли токен — рядок чи символ (`'STORE_CONFIG'`), а не клас; а також для інтерфейсів і plain-об'єктів, бо інтерфейси стираються після компіляції й NestJS не може отримати їх тип під час виконання.

**5. Як працює масив `inject` у `useFactory`?**
Це перелік токенів, значення яких контейнер розв'язує і передає у фабричну функцію як аргументи в тому ж порядку. У роботі `inject: [STORE_CONFIG]` означає, що фабрика отримає об'єкт `StoreConfig` першим параметром.

**6. Що таке життєвий цикл компонента? Коли спрацьовує `OnModuleInit`?**
Життєвий цикл — послідовність фаз: створення й розв'язання залежностей → `onModuleInit` → `onApplicationBootstrap` → робота → `onModuleDestroy` → `onApplicationShutdown`. `onModuleInit` викликається після того, як залежності модуля розв'язано. Рекомендовано виконувати в ньому ініціалізацію: заповнення кешу, початкові дані, перевірку конфігурації, підключення до ресурсів.

**7. Чим відрізняються `Scope.DEFAULT`, `Scope.REQUEST`, `Scope.TRANSIENT`?**
`DEFAULT` — один singleton на весь застосунок, створюється при старті. `REQUEST` — новий екземпляр на кожен HTTP-запит (знищується після відповіді), «заражає» споживачів, і для таких провайдерів не викликаються lifecycle-хуки. `TRANSIENT` — окремий екземпляр для кожного споживача, який його впроваджує, і не залежить від запиту.

**8. Що таке циклічна залежність і як її вирішує `forwardRef()`?**
Це ситуація, коли A залежить від B, а B від A (на рівні провайдерів або модулів), через що контейнер не може створити жоден із них першим. `forwardRef(() => Dependency)` відкладає розв'язання посилання: `imports: [forwardRef(() => BModule)]` для модулів та `@Inject(forwardRef(() => BService))` для провайдерів. Краще уникати циклів, виносячи спільну логіку в третій модуль.

## 6. Інструкція із запуску та перевірки

```bash
cd Lab-05
npm install
npm run start:dev     # сервер на http://localhost:3000
```

Для тестування відкрити `requests.http` у VS Code (REST Client) і натискати `Send Request`. Вимоги: Node.js 18+.

## 7. Висновок

У роботі застосунок декомпозовано на `MedicinesModule`, `OrdersModule` та `SharedModule`; кореневий `AppModule` містить лише імпорти. Сервіси передаються між модулями через `exports`/`imports`, а спільні утиліти — через `SharedModule`. Створено кастомні провайдери `STORE_CONFIG` (`useValue`) та `FEE_CALCULATOR` (`useFactory` з `inject`), які використовуються в `OrdersService` для розрахунку податку. Додано генерацію `slug`, ініціалізацію даних через `OnModuleInit` та дослідження `Scope.REQUEST`: підтверджено створення нового екземпляра на кожен запит. Усі сценарії перевірено через `requests.http`.

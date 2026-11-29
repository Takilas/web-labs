# Практична робота № 2

**Тема:** Базові засоби системи типів TypeScript
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека
**Рівень виконання:** Рівень 3 (Просунутий)

---

## 1. Мета роботи

- Опанувати синтаксис та базові інструменти типізації TypeScript, налаштувати середовище проєкту із суворим режимом компіляції (`tsconfig.json`).
- Навчитися моделювати предметну область за допомогою примітивних типів, кортежів (`tuples`), псевдонімів типів (`type aliases`) та інтерфейсів (`interfaces`).
- Засвоїти комбінування типів через об'єднання (`unions`) та перетин (`intersections`).
- Опанувати звуження типів (`type narrowing`), розпізнавані об'єднання (`discriminated unions`), користувацькі захисники типу (`custom type guards`) та вичерпну перевірку (`exhaustiveness check`) через тип `never`.

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:**

- ОС: Windows 10/11
- Середовище розробки: Visual Studio Code
- Платформа виконання: Node.js 18+ (LTS), пакетний менеджер npm
- Компілятор і запускач: TypeScript (`tsc`), `tsx`
- Термінал: Командний рядок Windows (cmd)
- Система контролю версій: Git, GitHub

**Предметна область (варіант 5 — онлайн-аптека):**

| Параметр | Значення |
|---|---|
| Специфічні характеристики товару | `dosageMg: number`, `isPrescriptionRequired: boolean`, `expirationDate: string` |
| Варіанти доставки | `'certified_courier' \| 'pharmacy_pickup'` |

**Структура каталогу практичної роботи:**

```
Lab-02/
├── src/
│   ├── types.ts          # усі типи та інтерфейси
│   ├── catalog.ts        # createProduct, calculateLineTotal
│   ├── orders.ts         # createOrder, updateOrderStatus, calculateCartTotal
│   ├── validation.ts     # validateCustomerInput (unknown -> string)
│   ├── payments.ts       # type guard, maskCardNumber, processPayment
│   └── index.ts          # демонстрація роботи системи
├── screenshots/
│   ├── typecheck.png     # перевірка типів без помилок
│   └── start.png         # вивід програми
├── package.json
├── package-lock.json
├── tsconfig.json
├── .gitignore
└── README.md             # звіт та відповіді на контрольні питання
```

## 3. Хід виконання роботи

### Рівень 1. Базовий: структура проєкту та моделювання сутностей

#### 1.1. Ініціалізація робочого простору

```bash
npm init -y
npm i -D typescript tsx @types/node
npx tsc --init
```

Налаштування `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "noUncheckedIndexedAccess": true
  }
}
```

У `package.json` додано скрипти `"start": "tsx src/index.ts"` та `"typecheck": "tsc --noEmit"`, а також `"type": "module"` (потрібно для `module: NodeNext`, тому в імпортах використовується розширення `.js`).

#### 1.2. Моделювання базових типів та інтерфейсів

```typescript
export type EntityId = string | number;

export interface BaseProduct {
  readonly id: EntityId;
  title: string;
  price: number;
  description?: string;   // опціональне поле
  tags: string[];
  inStock: boolean;
}

// Характеристики варіанта 5
export interface PharmacySpecifics {
  dosageMg: number;
  isPrescriptionRequired: boolean;
  expirationDate: string;
}

export interface Product extends BaseProduct, PharmacySpecifics {}
```

#### 1.3. Базові функції обробки каталогу

- `createProduct(productData: ProductInput): Product` перевіряє назву, ціну, дозування та формат дати `YYYY-MM-DD`, повертає копію об'єкта.
- `calculateLineTotal(price, quantity, discountPercent = 0): number` використовує параметр за замовчуванням. При від'ємній ціні чи кількості кидає `Error`.

```typescript
export function calculateLineTotal(
  price: number,
  quantity: number,
  discountPercent: number = 0,
): number {
  if (!Number.isFinite(price) || price < 0) {
    throw new Error("Ціна не може бути від'ємною");
  }
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error("Кількість не може бути від'ємною");
  }
  if (discountPercent < 0 || discountPercent > 100) {
    throw new Error("Знижка має бути в межах від 0 до 100 відсотків");
  }
  const total = price * quantity * (1 - discountPercent / 100);
  return Math.round(total * 100) / 100;
}
```

---

### Рівень 2. Гнучка типізація (unions, intersections) та безпечне опрацювання

#### 2.1. Моделювання життєвого циклу замовлення

```typescript
export type OrderStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled";
export type DeliveryMethod = "certified_courier" | "pharmacy_pickup";

export interface CartItem {
  product: Product;
  quantity: number;
}

export type TimestampMetadata = { readonly createdAt: Date; updatedAt: Date };

// Перетин типів (intersection)
export type Order = {
  readonly orderId: string;
  customerEmail: string;
  items: CartItem[];
  status: OrderStatus;
  delivery: DeliveryMethod;
} & TimestampMetadata;
```

#### 2.2. Операції зі зміною стану замовлення

`updateOrderStatus(order, newStatus)` є чистою функцією: повертає новий об'єкт із оновленими `status` та `updatedAt`, не змінюючи вхідний. Зі статусів `cancelled` та `delivered` перехід заборонено.

```typescript
const FINAL_STATUSES: readonly OrderStatus[] = ["cancelled", "delivered"];

export function updateOrderStatus(order: Order, newStatus: OrderStatus): Order {
  if (FINAL_STATUSES.includes(order.status)) {
    throw new Error(`Неможливо змінити статус замовлення зі стану '${order.status}'`);
  }
  return { ...order, status: newStatus, updatedAt: new Date() };
}
```

#### 2.3. Безпечна обробка невідомих зовнішніх даних

```typescript
export function validateCustomerInput(input: unknown): string {
  if (typeof input !== "string") {
    throw new TypeError(`Очікувався рядок, отримано: ${input === null ? "null" : typeof input}`);
  }
  const cleaned = input.trim();           // тут input вже звужено до string
  if (cleaned === "") throw new Error("Рядок не може бути порожнім");
  if (!cleaned.includes("@")) throw new Error("Email має містити символ '@'");
  return cleaned;
}
```

---

### Рівень 3. Просунутий: Discriminated Unions, Type Guards та Exhaustive Check

#### 3.1. Способи оплати (розпізнавані об'єднання)

```typescript
export type CreditCardPayment = { type: "card"; cardNumber: string; cardHolder: string; cvv: string };
export type CashOnDeliveryPayment = { type: "cash"; cashAmountToPay: number };
export type OnlineServicePayment = {
  type: "online_service";
  serviceName: "ApplePay" | "GooglePay";
  transactionRef: string;
};

export type PaymentDetails = CreditCardPayment | CashOnDeliveryPayment | OnlineServicePayment;
```

Спільне поле-дискримінатор `type` дозволяє компілятору точно звужувати тип.

#### 3.2. Custom Type Guard та маскування картки

```typescript
export function isCreditCardPayment(payment: PaymentDetails): payment is CreditCardPayment {
  return payment.type === "card";
}

export function maskCardNumber(payment: PaymentDetails): string {
  if (isCreditCardPayment(payment)) {
    const digits = payment.cardNumber.replace(/\D/g, "");
    if (digits.length < 4) throw new Error("Некоректний номер картки");
    return `**** **** **** ${digits.slice(-4)}`;
  }
  return "Не вимагає маскування";
}
```

#### 3.3. Процесинг оплати з вичерпною перевіркою (`never`)

```typescript
export function processPayment(payment: PaymentDetails, amount: number): string {
  switch (payment.type) {
    case "card":
      return `Успішно списано ${amount} грн з картки платника ${payment.cardHolder}.`;
    case "cash":
      return payment.cashAmountToPay > amount
        ? `Підготуйте решту: ${payment.cashAmountToPay - amount} грн (з ${payment.cashAmountToPay} грн).`
        : `Готівкою при отриманні: ${amount} грн (точна сума).`;
    case "online_service":
      return `Платіж ${amount} грн авторизовано через ${payment.serviceName} (ref: ${payment.transactionRef}).`;
    default: {
      const _exhaustiveCheck: never = payment;
      throw new Error(`Невідомий спосіб оплати: ${JSON.stringify(_exhaustiveCheck)}`);
    }
  }
}
```

**Перевірка exhaustiveness check.** Якщо тимчасово додати до `PaymentDetails` новий варіант `{ type: "crypto"; wallet: string }` і не обробити його в `switch`, компілятор зупиняє збірку:

```text
src/payments.ts(34,13): error TS2322: Type '{ type: "crypto"; wallet: string; }' is not assignable to type 'never'.
```

Після видалення тимчасового варіанта компіляція знову проходить без помилок.

---

### 3.4. Демонстрація роботи (точка входу `src/index.ts`)

#### Перевірка типів без помилок

Команда `npm run typecheck` (`tsc --noEmit`) завершується без виведення помилок:

![Перевірка типів](screenshots/typecheck.png)

#### Запуск програми

Команда `npm start`:

![Вивід програми](screenshots/start.png)

Текстовий вивід програми:

```text
=== СИСТЕМА ОБРОБКИ ЗАМОВЛЕНЬ (E-COMMERCE CORE) — ОНЛАЙН-АПТЕКА ===

[Каталог товарів]
- Створено товар #1: [Парацетамол] - 85 грн (В наявності: так)
  Специфікації: Дозування: 500 мг, Рецепт: ні, Придатний до: 2028-05-31
- Створено товар #med-204: [Амоксицилін] - 190 грн (В наявності: так)
  Специфікації: Дозування: 250 мг, Рецепт: так, Придатний до: 2027-11-30

[Формування кошика]
1. Парацетамол x 3 = 255 грн
2. Амоксицилін x 2 = 380 грн
Загальна вартість замовлення: 635 грн
З урахуванням знижки 10% на першу позицію: 229.5 грн

[Створення замовлення]
Замовлення ID: ord-98214-abc
Клієнт: customer@example.com
Доставка: certified_courier
Початковий статус: pending
Час створення: 2026-11-29T21:17:25.029Z

[Зміна життєвого циклу]
Оновлення статусу: pending -> processing (Оновлено: 2026-11-29T21:17:25.038Z)
Оновлення статусу: processing -> shipped (Оновлено: 2026-11-29T21:17:25.039Z)
Початковий об'єкт не змінено (чиста функція): pending

[Перевірка валідації та захисту]
Від'ємна кількість: Error: Кількість не може бути від'ємною
Від'ємна ціна: Error: Ціна не може бути від'ємною
Не рядок у validateCustomerInput: TypeError: Очікувався рядок, отримано: number
Рядок без @: Error: Email має містити символ '@'
Зміна статусу з 'delivered': Error: Неможливо змінити статус замовлення зі стану 'delivered'
Зміна статусу з 'cancelled': Error: Неможливо змінити статус замовлення зі стану 'cancelled'

[Процесинг платежу]
Метод оплати: card (банківська картка)
Маскування: **** **** **** 8821
Результат: Успішно списано 635 грн з картки платника John Doe.

Метод оплати: cash
Маскування: Не вимагає маскування
Результат: Підготуйте решту: 365 грн (з 1000 грн).

Метод оплати: cash
Маскування: Не вимагає маскування
Результат: Готівкою при отриманні: 635 грн (точна сума).

Метод оплати: online_service
Маскування: Не вимагає маскування
Результат: Платіж 635 грн авторизовано через ApplePay (ref: AP-77120).
```

---

## 4. Відповіді на контрольні питання

**1. Чим TypeScript відрізняється від JavaScript? Що відбувається з типами під час компіляції?**
TypeScript — статично типізована надмножина JavaScript: будь-який валідний JS є валідним TS, але додаються анотації типів, інтерфейси, generics тощо. Браузер і Node.js виконують лише JavaScript, тому код транспілюється (`tsc`/`tsx`), а всі типи **стираються** (type erasure). Типи існують лише на етапі розробки й компіляції та ловлять помилки до запуску.

**2. Які переваги дає `"strict": true`? Що перевіряють `noImplicitAny` та `strictNullChecks`?**
Це комплексний прапорець, що вмикає набір суворих перевірок. `noImplicitAny` забороняє неявний `any`: якщо компілятор не може вивести тип, його треба вказати явно. `strictNullChecks` робить `null` та `undefined` окремими типами: значення типу `string` не може бути `null`, а для можливої відсутності потрібно писати `string | null` і звужувати тип перед використанням. Це усуває помилки на кшталт «Cannot read properties of undefined».

**3. Принципова різниця між `any` та `unknown`?**
`any` вимикає перевірку типів: з ним дозволено що завгодно, а помилки проявляться лише під час виконання. `unknown` — безпечний «верхній» тип: у нього можна покласти будь-яке значення, але користуватися ним можна лише після звуження (`typeof`, `instanceof`, type guard). Тому `unknown` змушує перевіряти зовнішні дані, як у `validateCustomerInput`.

**4. Чим кортеж (tuple) відрізняється від `Array<T>`?**
`Array<T>` має довільну довжину й однотипні елементи. Кортеж має фіксовану кількість елементів, і кожна позиція має власний тип, наприклад `[latitude: number, longitude: number]`. Звернення за межі кортежу є помилкою компіляції.

**5. Різниця між union та intersection? Приклади.**
Union (`A | B`) — значення належить **одному з** типів: `type DeliveryMethod = "certified_courier" | "pharmacy_pickup"`. Intersection (`A & B`) — значення має **всі** властивості обох типів: `Order` містить і поля замовлення, і `createdAt`/`updatedAt` з `TimestampMetadata`.

**6. Що таке discriminated union і яка роль дискримінанта?**
Це union об'єктних типів зі спільною властивістю, що має унікальне літеральне значення в кожному варіанті (у роботі — `type: 'card' | 'cash' | 'online_service'`). Перевіряючи це поле, компілятор однозначно звужує тип до конкретного варіанта й дозволяє безпечно звертатися до його специфічних полів (`cardHolder`, `cashAmountToPay`, `serviceName`).

**7. Що таке type guard? Як оголошується предикат `value is TargetType`?**
Type guard — вираз або функція, що під час виконання перевіряє тип і повідомляє компілятору про звуження. Користувацький захисник повертає `boolean`, а його тип результату записується як предикат: `function isCreditCardPayment(payment: PaymentDetails): payment is CreditCardPayment`. У гілці `if (isCreditCardPayment(p))` змінна `p` має тип `CreditCardPayment`.

**8. Призначення `never` у `default` гілці `switch`? Як exhaustiveness checking запобігає багам?**
Якщо всі варіанти union оброблено, у `default` змінна має тип `never`, і присвоєння `const _exhaustiveCheck: never = payment` компілюється. Коли в union додають новий варіант і не обробляють його в `switch`, змінна вже не `never`, і компілятор видає помилку на етапі збірки (приклад у розділі 3.3). Так необроблені випадки знаходяться одразу, а не у production.

## 5. Інструкція із запуску та перевірки

```bash
cd Lab-02
npm install
npm run typecheck     # перевірка типів, без помилок
npm start             # запуск програми
```

Вимоги: Node.js 18+.

## 6. Висновок

У роботі налаштовано суворий TypeScript-проєкт, змодельовано предметну область онлайн-аптеки через інтерфейси, union та intersection типи, реалізовано безпечну обробку невідомих даних через `unknown` і звуження типів. Способи оплати реалізовано через discriminated unions із custom type guard та exhaustiveness check через `never`. Увесь код компілюється в режимі `strict` без використання `any`.

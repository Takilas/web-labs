# Практична робота № 2

## Тема: Базові засоби системи типів TypeScript

**Варіант 5** — Онлайн-аптека (`dosageMg`, `isPrescriptionRequired`, `expirationDate`; доставка: `'certified_courier' | 'pharmacy_pickup'`).

---

## Мета роботи

- Налаштувати TypeScript-проєкт із суворим режимом компіляції (`tsconfig.json`).
- Змоделювати предметну область за допомогою примітивів, кортежів, `type`-псевдонімів та інтерфейсів.
- Застосувати `union` та `intersection` типи.
- Опанувати type narrowing, discriminated unions, custom type guards та exhaustiveness check через `never`.

## Опис проєкту

Модуль типізованого ядра інтернет-магазину (E-Commerce Core Engine) для онлайн-аптеки: каталог товарів, кошик, замовлення з життєвим циклом статусів та різні методи оплати. У коді **немає жодного використання `any`**.

### Структура

```
practical-2/
├── package.json
├── tsconfig.json
├── README.md
├── screenshots/            # скриншоти роботи програми
└── src/
    ├── types.ts            # усі типи та інтерфейси
    ├── catalog.ts          # createProduct, calculateLineTotal
    ├── orders.ts           # createOrder, updateOrderStatus, calculateCartTotal
    ├── validation.ts       # validateCustomerInput (unknown -> string)
    ├── payments.ts         # type guard, maskCardNumber, processPayment
    └── index.ts            # демонстрація роботи системи
```

## Інструкція запуску

```bash
npm install          # встановлення typescript, tsx, @types/node
npm run typecheck    # перевірка типів (tsc --noEmit) — має завершитись без помилок
npm start            # запуск: tsx src/index.ts
```

Вимоги: Node.js 18+.

### Налаштування середовища (Рівень 1)

```bash
npm init -y
npm i -D typescript tsx @types/node
npx tsc --init
```

Ключові параметри `tsconfig.json`:

```json
{
  "target": "ES2022",
  "module": "NodeNext",
  "moduleResolution": "NodeNext",
  "strict": true,
  "noImplicitAny": true,
  "strictNullChecks": true,
  "noUncheckedIndexedAccess": true
}
```

У `package.json` додано `"start": "tsx src/index.ts"` та `"type": "module"` (потрібно для `NodeNext`; тому імпорти у коді мають розширення `.js`).

---

## Реалізація

### Рівень 1. Моделювання сутностей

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

export interface PharmacySpecifics {
  dosageMg: number;
  isPrescriptionRequired: boolean;
  expirationDate: string;
}

export interface Product extends BaseProduct, PharmacySpecifics {}
```

- `createProduct(productData: ProductInput): Product` — валідує назву, ціну, дозування та формат дати, повертає копію об'єкта.
- `calculateLineTotal(price, quantity, discountPercent = 0): number` — параметр за замовчуванням; при від'ємній ціні чи кількості кидає `Error`.

### Рівень 2. Union / Intersection та безпечна обробка

```typescript
export type OrderStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled";
export type DeliveryMethod = "certified_courier" | "pharmacy_pickup";
export type TimestampMetadata = { readonly createdAt: Date; updatedAt: Date };

export type Order = {
  readonly orderId: string;
  customerEmail: string;
  items: CartItem[];
  status: OrderStatus;
  delivery: DeliveryMethod;
} & TimestampMetadata;          // intersection
```

- `updateOrderStatus(order, newStatus)` — **чиста функція**: повертає новий об'єкт (`{ ...order, status, updatedAt }`), не мутуючи вхідний. Зі статусів `cancelled` та `delivered` перехід заборонено (кидається `Error`).
- `validateCustomerInput(input: unknown): string` — `typeof`-звуження; не рядок → `TypeError`, порожній рядок або відсутність `@` → `Error`; повертає `trim()`-рядок.

### Рівень 3. Discriminated Unions, Type Guards, never

```typescript
export type PaymentDetails = CreditCardPayment | CashOnDeliveryPayment | OnlineServicePayment;
// спільний дискримінатор: type = 'card' | 'cash' | 'online_service'

export function isCreditCardPayment(payment: PaymentDetails): payment is CreditCardPayment {
  return payment.type === "card";
}
```

- `maskCardNumber` використовує type guard: для карток повертає `**** **** **** 8821`, для інших — `Не вимагає маскування`.
- `processPayment` — `switch (payment.type)` із гілкою `default`, де `const _exhaustiveCheck: never = payment;`.

**Перевірка exhaustiveness check.** Якщо до `PaymentDetails` додати новий варіант (наприклад `{ type: "crypto"; wallet: string }`) і не обробити його в `switch`, компілятор видає помилку:

```
src/payments.ts(34,13): error TS2322: Type '{ type: "crypto"; wallet: string; }' is not assignable to type 'never'.
```

---

## Результат роботи програми

Команда `npm start`:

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
Час створення: 2026-11-29T21:00:33.731Z

[Зміна життєвого циклу]
Оновлення статусу: pending -> processing (Оновлено: 2026-11-29T21:00:33.732Z)
Оновлення статусу: processing -> shipped (Оновлено: 2026-11-29T21:00:33.732Z)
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

### Скриншоти

> Вставте сюди власні скриншоти після запуску на вашому комп'ютері (файли покладіть у папку `screenshots/`).

1. Успішна перевірка типів — `npm run typecheck` без помилок:

   ![typecheck](screenshots/typecheck.png)

2. Вивід програми — `npm start`:

   ![start](screenshots/start.png)

---

## Відповіді на контрольні питання

**1. Чим TypeScript відрізняється від JavaScript? Що відбувається з типами під час компіляції?**
TypeScript — статично типізована надмножина JavaScript: будь-який валідний JS є валідним TS, але додаються анотації типів, інтерфейси, generics тощо. Браузер і Node.js виконують лише JavaScript, тому код транспілюється (`tsc`/`tsx`), а всі типи **стираються** (type erasure) — у результуючому JS їх немає. Типи існують лише на етапі розробки й компіляції та ловлять помилки до запуску.

**2. Які переваги дає `"strict": true`? Що перевіряють `noImplicitAny` та `strictNullChecks`?**
Це комплексний прапорець, що вмикає набір суворих перевірок і робить код передбачуванішим. `noImplicitAny` забороняє неявний `any` — якщо компілятор не може вивести тип параметра чи змінної, потрібно вказати його явно. `strictNullChecks` робить `null` та `undefined` окремими типами: значення типу `string` не може бути `null`, а для можливої відсутності треба писати `string | null` і звужувати перед використанням — це усуває помилки «Cannot read properties of undefined».

**3. Різниця між `any` та `unknown`?**
`any` вимикає перевірку типів: з ним дозволено що завгодно (виклик методів, доступ до полів), помилки проявляться лише під час виконання. `unknown` — безпечний «верхній» тип: у нього можна покласти будь-яке значення, але користуватися ним можна лише після звуження (`typeof`, `instanceof`, type guard). Тому `unknown` змушує перевіряти зовнішні дані (як у `validateCustomerInput`).

**4. Чим кортеж відрізняється від `Array<T>`?**
Масив `Array<T>` має довільну довжину й однотипні елементи. Кортеж має фіксовану кількість елементів, а кожна позиція — власний тип, наприклад `[latitude: number, longitude: number]` або `[sector: number, row: number, seat: number]`. Звернення за межі кортежу є помилкою компіляції.

**5. Різниця між union та intersection? Приклади.**
Union (`A | B`) — значення належить **одному з** типів; доступні лише спільні члени, доки тип не звужено: `type DeliveryMethod = "certified_courier" | "pharmacy_pickup"`. Intersection (`A & B`) — значення має **всі** властивості обох типів: `type Order = {...} & TimestampMetadata` містить і поля замовлення, і `createdAt`/`updatedAt`.

**6. Що таке discriminated union і яка роль дискримінанта?**
Це union об'єктних типів, у яких є спільна властивість з унікальним літеральним значенням у кожному варіанті (у роботі — `type: 'card' | 'cash' | 'online_service'`). Перевіряючи це поле (`if`/`switch`), компілятор однозначно звужує тип до конкретного варіанта й дозволяє безпечно звертатися до його специфічних полів (`cardHolder`, `cashAmountToPay`, `serviceName`).

**7. Що таке type guard? Як оголошується предикат `value is TargetType`?**
Type guard — вираз або функція, що під час виконання перевіряє тип і водночас повідомляє компілятору про звуження. Користувацький захисник повертає `boolean`, а його тип результату записується як предикат: `function isCreditCardPayment(payment: PaymentDetails): payment is CreditCardPayment { return payment.type === "card"; }`. У гілці `if (isCreditCardPayment(p))` змінна `p` має тип `CreditCardPayment`.

**8. Призначення `never` у `default` гілці `switch`? Як exhaustiveness checking запобігає багам?**
Якщо всі варіанти union оброблено, у `default` змінна має тип `never` (значень не залишилось), і присвоєння `const _exhaustiveCheck: never = payment` компілюється. Коли в union додають новий варіант і забувають обробити його в `switch`, у `default` тип змінної вже не `never` — компілятор видає помилку на етапі збірки (приклад вище). Так необроблені випадки знаходяться відразу, а не в production.

---

## Висновок

У роботі налаштовано суворий TypeScript-проєкт, змодельовано предметну область онлайн-аптеки через інтерфейси, кортежі, union та intersection типи, реалізовано безпечну обробку невідомих даних через `unknown` і звуження типів, а також обробку способів оплати за допомогою discriminated unions, custom type guard та exhaustiveness check через `never`. Увесь код компілюється в режимі `strict` без `any`.

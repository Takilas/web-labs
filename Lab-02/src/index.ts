import { calculateLineTotal, createProduct } from "./catalog.js";
import { calculateCartTotal, createOrder, updateOrderStatus } from "./orders.js";
import { isCreditCardPayment, maskCardNumber, processPayment } from "./payments.js";
import { validateCustomerInput } from "./validation.js";
import type { CartItem, PaymentDetails } from "./types.js";

const yn = (v: boolean): string => (v ? "так" : "ні");

console.log("=== СИСТЕМА ОБРОБКИ ЗАМОВЛЕНЬ (E-COMMERCE CORE) — ОНЛАЙН-АПТЕКА ===\n");

// ---------- Каталог ----------
console.log("[Каталог товарів]");
const paracetamol = createProduct({
  id: 1,
  title: "Парацетамол",
  price: 85,
  description: "Жарознижувальний та знеболювальний засіб",
  tags: ["жарознижувальне", "знеболювальне"],
  inStock: true,
  dosageMg: 500,
  isPrescriptionRequired: false,
  expirationDate: "2028-05-31",
});
const amoxicillin = createProduct({
  id: "med-204",
  title: "Амоксицилін",
  price: 190,
  tags: ["антибіотик"],
  inStock: true,
  dosageMg: 250,
  isPrescriptionRequired: true,
  expirationDate: "2027-11-30",
});

for (const p of [paracetamol, amoxicillin]) {
  console.log(`- Створено товар #${p.id}: [${p.title}] - ${p.price} грн (В наявності: ${yn(p.inStock)})`);
  console.log(
    `  Специфікації: Дозування: ${p.dosageMg} мг, Рецепт: ${yn(p.isPrescriptionRequired)}, Придатний до: ${p.expirationDate}`,
  );
}

// ---------- Кошик ----------
console.log("\n[Формування кошика]");
const cart: CartItem[] = [
  { product: paracetamol, quantity: 3 },
  { product: amoxicillin, quantity: 2 },
];
cart.forEach(({ product, quantity }, i) => {
  console.log(`${i + 1}. ${product.title} x ${quantity} = ${calculateLineTotal(product.price, quantity)} грн`);
});
const total = calculateCartTotal(cart);
console.log(`Загальна вартість замовлення: ${total} грн`);
console.log(`З урахуванням знижки 10% на першу позицію: ${calculateLineTotal(85, 3, 10)} грн`);

// ---------- Замовлення ----------
console.log("\n[Створення замовлення]");
const email = validateCustomerInput("  customer@example.com ");
const order = createOrder("ord-98214-abc", email, cart, "certified_courier");
console.log(`Замовлення ID: ${order.orderId}`);
console.log(`Клієнт: ${order.customerEmail}`);
console.log(`Доставка: ${order.delivery}`);
console.log(`Початковий статус: ${order.status}`);
console.log(`Час створення: ${order.createdAt.toISOString()}`);

// ---------- Життєвий цикл ----------
console.log("\n[Зміна життєвого циклу]");
const processing = updateOrderStatus(order, "processing");
console.log(`Оновлення статусу: ${order.status} -> ${processing.status} (Оновлено: ${processing.updatedAt.toISOString()})`);
const shipped = updateOrderStatus(processing, "shipped");
console.log(`Оновлення статусу: ${processing.status} -> ${shipped.status} (Оновлено: ${shipped.updatedAt.toISOString()})`);
console.log(`Початковий об'єкт не змінено (чиста функція): ${order.status}`);

// ---------- Перевірка помилок ----------
console.log("\n[Перевірка валідації та захисту]");
const attempt = (label: string, fn: () => unknown): void => {
  try {
    fn();
    console.log(`${label}: помилку не викинуто (!)`);
  } catch (e) {
    const err = e as Error;
    console.log(`${label}: ${err.name}: ${err.message}`);
  }
};
attempt("Від'ємна кількість", () => calculateLineTotal(85, -1));
attempt("Від'ємна ціна", () => calculateLineTotal(-5, 1));
attempt("Не рядок у validateCustomerInput", () => validateCustomerInput(42));
attempt("Рядок без @", () => validateCustomerInput("not-an-email"));
const delivered = updateOrderStatus(shipped, "delivered");
attempt("Зміна статусу з 'delivered'", () => updateOrderStatus(delivered, "pending"));
const cancelled = updateOrderStatus(order, "cancelled");
attempt("Зміна статусу з 'cancelled'", () => updateOrderStatus(cancelled, "processing"));

// ---------- Оплата ----------
console.log("\n[Процесинг платежу]");
const payments: PaymentDetails[] = [
  { type: "card", cardNumber: "4111 1111 1111 8821", cardHolder: "John Doe", cvv: "123" },
  { type: "cash", cashAmountToPay: 1000 },
  { type: "cash", cashAmountToPay: total },
  { type: "online_service", serviceName: "ApplePay", transactionRef: "AP-77120" },
];
for (const payment of payments) {
  console.log(`Метод оплати: ${payment.type}${isCreditCardPayment(payment) ? " (банківська картка)" : ""}`);
  console.log(`Маскування: ${maskCardNumber(payment)}`);
  console.log(`Результат: ${processPayment(payment, total)}\n`);
}

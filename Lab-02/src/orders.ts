import { calculateLineTotal } from "./catalog.js";
import type {
  CartItem,
  DeliveryMethod,
  Order,
  OrderStatus,
} from "./types.js";

/** Загальна вартість кошика. */
export function calculateCartTotal(items: readonly CartItem[]): number {
  return items.reduce(
    (sum, item) => sum + calculateLineTotal(item.product.price, item.quantity),
    0,
  );
}

/** Створює нове замовлення зі статусом 'pending'. */
export function createOrder(
  orderId: string,
  customerEmail: string,
  items: CartItem[],
  delivery: DeliveryMethod,
): Order {
  if (items.length === 0) {
    throw new Error("Замовлення не може бути порожнім");
  }
  const now = new Date();
  return {
    orderId,
    customerEmail,
    items,
    status: "pending",
    delivery,
    createdAt: now,
    updatedAt: now,
  };
}

/** Статуси, з яких перехід заборонено. */
const FINAL_STATUSES: readonly OrderStatus[] = ["cancelled", "delivered"];

/**
 * Чиста функція: повертає НОВИЙ об'єкт замовлення з оновленим статусом
 * та актуалізованим updatedAt. Вхідний order не змінюється.
 */
export function updateOrderStatus(order: Order, newStatus: OrderStatus): Order {
  if (FINAL_STATUSES.includes(order.status)) {
    throw new Error(
      `Неможливо змінити статус замовлення зі стану '${order.status}'`,
    );
  }
  return { ...order, status: newStatus, updatedAt: new Date() };
}

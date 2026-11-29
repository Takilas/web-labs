import type { Product, ProductInput } from "./types.js";

/**
 * Створює сутність товару з валідацією вхідних даних.
 * Повертає новий об'єкт (вхідний не мутується).
 */
export function createProduct(productData: ProductInput): Product {
  if (productData.title.trim() === "") {
    throw new Error("Назва товару не може бути порожньою");
  }
  if (!Number.isFinite(productData.price) || productData.price < 0) {
    throw new Error("Ціна товару не може бути від'ємною");
  }
  if (!Number.isFinite(productData.dosageMg) || productData.dosageMg <= 0) {
    throw new Error("Дозування (dosageMg) має бути додатним числом");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(productData.expirationDate) ||
      Number.isNaN(Date.parse(productData.expirationDate))) {
    throw new Error("expirationDate має бути коректною датою у форматі YYYY-MM-DD");
  }

  return { ...productData, tags: [...productData.tags] };
}

/**
 * Розрахунок вартості позиції з урахуванням знижки.
 * discountPercent — параметр за замовчуванням (default parameter).
 */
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

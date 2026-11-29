// ===== Рівень 1: базові типи =====

/** Ідентифікатор сутності (union type). */
export type EntityId = string | number;

/** Базовий інтерфейс товару. */
export interface BaseProduct {
  readonly id: EntityId;
  title: string;
  price: number;
  description?: string;
  tags: string[];
  inStock: boolean;
}

/** Специфічні характеристики товару (варіант 5 — онлайн-аптека). */
export interface PharmacySpecifics {
  dosageMg: number;
  isPrescriptionRequired: boolean;
  expirationDate: string; // формат YYYY-MM-DD
}

/** Повна модель товару. */
export interface Product extends BaseProduct, PharmacySpecifics {}

/** Вхідні дані для створення товару. */
export type ProductInput = Product;

// ===== Рівень 2: замовлення =====

export type OrderStatus =
  | "pending"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

/** Способи доставки для варіанта 5. */
export type DeliveryMethod = "certified_courier" | "pharmacy_pickup";

export interface CartItem {
  product: Product;
  quantity: number;
}

export type TimestampMetadata = {
  readonly createdAt: Date;
  updatedAt: Date;
};

/** Повна модель замовлення = власні поля & аудит-мітки (intersection). */
export type Order = {
  readonly orderId: string;
  customerEmail: string;
  items: CartItem[];
  status: OrderStatus;
  delivery: DeliveryMethod;
} & TimestampMetadata;

// ===== Рівень 3: способи оплати (discriminated unions) =====

export type CreditCardPayment = {
  type: "card";
  cardNumber: string;
  cardHolder: string;
  cvv: string;
};

export type CashOnDeliveryPayment = {
  type: "cash";
  cashAmountToPay: number;
};

export type OnlineServicePayment = {
  type: "online_service";
  serviceName: "ApplePay" | "GooglePay";
  transactionRef: string;
};

export type PaymentDetails =
  | CreditCardPayment
  | CashOnDeliveryPayment
  | OnlineServicePayment;

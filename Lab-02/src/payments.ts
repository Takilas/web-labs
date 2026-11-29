import type { CreditCardPayment, PaymentDetails } from "./types.js";

/** Користувацький захисник типу (type guard). */
export function isCreditCardPayment(
  payment: PaymentDetails,
): payment is CreditCardPayment {
  return payment.type === "card";
}

/** Маскує номер картки: **** **** **** 1234. */
export function maskCardNumber(payment: PaymentDetails): string {
  if (isCreditCardPayment(payment)) {
    const digits = payment.cardNumber.replace(/\D/g, "");
    if (digits.length < 4) {
      throw new Error("Некоректний номер картки");
    }
    return `**** **** **** ${digits.slice(-4)}`;
  }
  return "Не вимагає маскування";
}

/** Процесинг оплати з вичерпною перевіркою через never. */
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

/**
 * Безпечна обробка невідомого зовнішнього значення (payload форми / JSON).
 * Повертає очищений email-рядок.
 */
export function validateCustomerInput(input: unknown): string {
  if (typeof input !== "string") {
    throw new TypeError(
      `Очікувався рядок, отримано: ${input === null ? "null" : typeof input}`,
    );
  }
  // після typeof-перевірки input звужено до string
  const cleaned = input.trim();
  if (cleaned === "") {
    throw new Error("Рядок не може бути порожнім");
  }
  if (!cleaned.includes("@")) {
    throw new Error("Email має містити символ '@'");
  }
  return cleaned;
}

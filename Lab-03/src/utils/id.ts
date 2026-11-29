import { randomUUID } from "node:crypto";

/** Генерує короткий ідентифікатор виду 8f3c1a2b-4d5e. */
export function generateId(): string {
  const raw = randomUUID().replace(/-/g, "");
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}`;
}

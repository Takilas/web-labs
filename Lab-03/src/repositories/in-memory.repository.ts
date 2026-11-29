import type { BaseEntity, UpdateDto } from "../types/index.js";
import type { IRepository } from "./repository.interface.js";

/** Універсальний репозиторій в оперативній пам'яті (Map<id, сутність>). */
export class InMemoryRepository<T extends BaseEntity> implements IRepository<T> {
  protected items: Map<string, T> = new Map();

  create(item: T): T {
    if (this.items.has(item.id)) {
      throw new Error(`Сутність з id '${item.id}' вже існує`);
    }
    this.items.set(item.id, item);
    return item;
  }

  findById(id: string): T | null {
    return this.items.get(id) ?? null;
  }

  findAll(): T[] {
    return [...this.items.values()];
  }

  /**
   * Часткове оновлення. Створюється НОВИЙ об'єкт того ж класу (зберігається прототип),
   * id гарантовано не змінюється, updatedAt актуалізується.
   */
  update(id: string, patch: UpdateDto<T>): T | null {
    const existing = this.items.get(id);
    if (existing === undefined) {
      return null;
    }
    const prototype: object | null = Object.getPrototypeOf(existing);
    const updated = Object.assign(
      Object.create(prototype) as T,
      existing,
      patch,
      { id: existing.id, updatedAt: new Date() },
    );
    this.items.set(id, updated);
    return updated;
  }

  deleteById(id: string): boolean {
    return this.items.delete(id);
  }
}

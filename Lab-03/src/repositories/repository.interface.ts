import type { BaseEntity, UpdateDto } from "../types/index.js";

/** Контракт універсального репозиторію. */
export interface IRepository<T extends BaseEntity> {
  create(item: T): T;
  findById(id: string): T | null;
  findAll(): T[];
  update(id: string, patch: UpdateDto<T>): T | null;
  deleteById(id: string): boolean;
}

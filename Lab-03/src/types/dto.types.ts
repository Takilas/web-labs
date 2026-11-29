import type { BaseEntity, PricedEntity } from "./base.types.js";
import type { EntityStatus } from "./entity-status.js";

/** DTO створення: без системних полів id, createdAt, updatedAt. */
export type CreateDto<T extends BaseEntity> = Omit<T, "id" | "createdAt" | "updatedAt">;

/** DTO оновлення: будь-яка підмножина змінюваних полів. */
export type UpdateDto<T extends BaseEntity> = Partial<CreateDto<T>>;

/** Легковаговий витяг сутності. */
export type EntitySummary<T extends PricedEntity> = Pick<T, "id" | "title" | "price">;

/** Словник-лічильник кількості сутностей за статусами. */
export type EntityAnalytics<T extends { status: EntityStatus }> = Record<T["status"], number>;

/** Базова сутність: первинний ключ та аудит-мітки. */
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Сутність, що має назву та ціну (потрібно для EntitySummary). */
export interface PricedEntity extends BaseEntity {
  title: string;
  price: number;
}

/** Універсальна обгортка стандартизованої відповіді API. */
export interface ApiResponse<TData> {
  success: boolean;
  data: TData;
  timestamp: Date;
  meta?: Record<string, unknown>;
}

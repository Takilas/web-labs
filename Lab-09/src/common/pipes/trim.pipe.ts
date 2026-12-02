import { Injectable, PipeTransform } from '@nestjs/common';

/** Рекурсивно обрізає пробіли на початку й у кінці всіх рядків (у т.ч. у вкладених об'єктах і масивах). */
@Injectable()
export class TrimPipe implements PipeTransform {
  // Паролі не обрізаємо: пробіли на краях можуть бути частиною пароля
  private static readonly SKIP_KEYS = new Set(['password']);

  transform(value: unknown): unknown {
    return this.trim(value);
  }

  private trim(value: unknown): unknown {
    if (typeof value === 'string') {
      return value.trim();
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.trim(item));
    }
    if (this.isPlainObject(value)) {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          TrimPipe.SKIP_KEYS.has(key) ? item : this.trim(item),
        ]),
      );
    }
    return value; // числа, boolean, null тощо повертаємо без змін
  }

  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && value.constructor === Object;
  }
}

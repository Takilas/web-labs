import { registerDecorator, ValidationOptions } from 'class-validator';

/** Перевіряє дату у форматі YYYY-MM-DD, яка не минула (граничний випадок варіанта 5: прострочена дата). */
export function IsFutureDate(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isFutureDate',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
            return false;
          const date = new Date(`${value}T00:00:00Z`);
          if (Number.isNaN(date.getTime())) return false;
          const today = new Date();
          today.setUTCHours(0, 0, 0, 0);
          return date.getTime() >= today.getTime();
        },
        defaultMessage(): string {
          return 'expirationDate має бути датою у форматі YYYY-MM-DD, яка ще не минула';
        },
      },
    });
  };
}

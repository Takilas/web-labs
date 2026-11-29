/**
 * Фабрика декоратора методу: заміряє та виводить час виконання.
 * Підмінює descriptor.value обгорткою, що викликає оригінальний метод.
 */
export function LogExecutionTime() {
  return function (
    _target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ): PropertyDescriptor {
    const originalMethod = descriptor.value as (...args: unknown[]) => unknown;

    descriptor.value = function (this: unknown, ...args: unknown[]): unknown {
      const start = performance.now();
      const result = originalMethod.apply(this, args);
      const duration = (performance.now() - start).toFixed(2);
      console.log(`[BENCHMARK] Метод ${String(propertyKey)} виконано за ${duration} ms.`);
      return result;
    };

    return descriptor;
  };
}

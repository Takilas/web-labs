/**
 * Фабрика декоратора класу: заморожує конструктор та прототип,
 * унеможливлюючи додавання/зміну методів під час виконання (runtime tamper protection).
 */
export function FrozenEntity() {
  return function <TClass extends abstract new (...args: never[]) => object>(
    constructor: TClass,
  ): void {
    Object.freeze(constructor);
    Object.freeze(constructor.prototype);
  };
}

import { Injectable, Logger, Scope } from '@nestjs/common';

/**
 * Експериментальний провайдер для дослідження областей видимості.
 * Scope.REQUEST: новий екземпляр створюється на кожен HTTP-запит.
 */
@Injectable({ scope: Scope.REQUEST })
export class RequestIdService {
  private static counter = 0; // спільний для всіх екземплярів лічильник
  private readonly logger = new Logger(RequestIdService.name);
  readonly id: number;

  constructor() {
    this.id = ++RequestIdService.counter;
    this.logger.log(`Створено новий екземпляр, requestId = #${this.id}`);
  }
}

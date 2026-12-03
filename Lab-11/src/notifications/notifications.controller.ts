import { Controller, MessageEvent, Sse } from '@nestjs/common';
import { interval, map, Observable } from 'rxjs';
import { EventsGateway } from './events.gateway.js';

const startedAt = Date.now();

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly eventsGateway: EventsGateway) {}

  /** Server-Sent Events: системні дані кожні 5 секунд. Адреса: GET /notifications/events/stream */
  @Sse('events/stream')
  streamEvents(): Observable<MessageEvent> {
    return interval(5000).pipe(
      map((tick) => ({
        type: 'status',
        id: String(tick),
        data: {
          tick,
          serverTime: new Date().toISOString(),
          uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
          activeConnections: this.eventsGateway.activeConnections(),
        },
      })),
    );
  }
}

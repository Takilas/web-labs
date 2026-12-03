import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

/** Допустимий формат назви кімнати варіанта 5: prescription_<rxId>. */
const ROOM_RE = /^prescription_[A-Za-z0-9-]{1,64}$/;

@WebSocketGateway({ cors: { origin: '*' } })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(EventsGateway.name);

  handleConnection(client: Socket) {
    this.logger.log(`Клієнт підключився: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Клієнт відключився: ${client.id}`);
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket) {
    client.emit('pong', { timestamp: new Date().toISOString() });
  }

  @SubscribeMessage('broadcastNotification')
  handleBroadcast(@MessageBody() data: { text: string }) {
    this.server.emit('globalAlert', {
      text: data?.text ?? '',
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage('joinRoom')
  handleJoinRoom(
    @MessageBody('roomId') roomId: string,
    @ConnectedSocket() client: Socket,
  ) {
    if (typeof roomId !== 'string' || !ROOM_RE.test(roomId)) {
      client.emit('error_message', {
        message: 'Некоректна назва кімнати. Очікується prescription_<rxId>',
      });
      return;
    }
    void client.join(roomId);
    this.logger.log(`Клієнт ${client.id} приєднався до кімнати: ${roomId}`);
    client.emit('joined', { status: 'success', roomId });
  }

  @SubscribeMessage('leaveRoom')
  handleLeaveRoom(
    @MessageBody('roomId') roomId: string,
    @ConnectedSocket() client: Socket,
  ) {
    void client.leave(roomId);
    this.logger.log(`Клієнт ${client.id} покинув кімнату: ${roomId}`);
    client.emit('left', { status: 'success', roomId });
  }

  /** Адресна відправка події лише сокетам, що перебувають у кімнаті. */
  emitToRoom(roomId: string, event: string, data: unknown): void {
    this.server.to(roomId).emit(event, data);
    this.logger.log(`Сповіщення надіслано в кімнату ${roomId}: ${event}`);
  }

  activeConnections(): number {
    return this.server?.engine?.clientsCount ?? 0;
  }
}

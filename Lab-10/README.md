# Практична робота № 10

**Тема:** Комунікація у реальному часі та система нотифікацій
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5 — Онлайн-аптека

---

## 1. Мета роботи

- Опанувати двосторонній повнодуплексний зв'язок між клієнтом і сервером у реальному часі за допомогою WebSocket та Socket.IO у NestJS.
- Створити WebSocket Gateway, обробляти хуки життєвого циклу підключень (`OnGatewayConnection`, `OnGatewayDisconnect`) і налаштувати CORS.
- Опанувати події, широкомовлення (broadcasting) та ізольовані кімнати (Rooms).
- Створити клієнтську HTML-сторінку з Socket.IO для тестування взаємодії.
- Реалізувати потокову передачу від сервера через Server-Sent Events (SSE) на основі RxJS `Observable`.
- Інтегрувати `nodemailer` і надсилати HTML-листи через локальний SMTP (Mailpit).

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:**

- ОС: Windows 10/11
- Середовище розробки: Visual Studio Code, браузер
- Платформа виконання: Node.js 20+ (вимога NestJS 12), npm
- Фреймворк та бібліотеки: NestJS 12, `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io` 4.8, `socket.io-client`, `nodemailer`, `rxjs`, а також `@nestjs/typeorm`, `typeorm`, `pg` з попередніх робіт
- Нотифікації: Mailpit (Docker Compose), SMTP `localhost:1025`, веб-інтерфейс `http://localhost:8025`
- Система контролю версій: Git, GitHub

**Предметна область (варіант 5 — онлайн-аптека):**

| Параметр | Значення |
|---|---|
| Назва кімнати (Room) | `prescription_<rxId>` |
| WebSocket-подія | `prescriptionApproved` |
| Email-нотифікація | верифікація рецепта фармацевтом та готовність ліків |

**Структура проєкту:**

```
Lab-10/
├── public/
│   └── client.html                       # клієнтська сторінка (Socket.IO, Rooms, SSE)
├── src/
│   ├── notifications/
│   │   ├── events.gateway.ts             # EventsGateway (WebSocket, Rooms, emitToRoom)
│   │   ├── notifications.controller.ts   # @Sse('events/stream')
│   │   ├── mail.service.ts               # MailService (nodemailer → Mailpit)
│   │   ├── templates/
│   │   │   └── prescription-approved.template.ts   # адаптивний HTML-лист
│   │   └── notifications.module.ts       # NotificationsModule
│   ├── prescriptions/
│   │   ├── entities/prescription.entity.ts
│   │   ├── dto/prescription.dto.ts
│   │   ├── prescriptions.service.ts      # бізнес-сценарій: БД + WebSocket + email
│   │   ├── prescriptions.controller.ts   # PATCH /prescriptions/:id/status
│   │   └── prescriptions.module.ts
│   ├── medicines/ … manufacturers/ … active-substances/ … storage-conditions/   # з попередніх робіт
│   ├── database/migrations/              # міграції (включно з AddPrescriptions)
│   ├── app.module.ts
│   └── main.ts                           # NestExpressApplication + useStaticAssets(public)
├── scripts/realtime-test.mjs             # автоматичний прогін WebSocket, кімнат, SSE, email
├── logs/                                 # логи сервера, тестів, приймача листів
├── docker-compose.yml                    # PostgreSQL + Mailpit
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Базовий

#### 1.1. Встановлення залежностей

```bash
npm i @nestjs/websockets @nestjs/platform-socket.io socket.io
npm i nodemailer
npm i -D @types/nodemailer socket.io-client
```

Версії `@nestjs/websockets` та `@nestjs/platform-socket.io` збігаються з версією ядра NestJS (12.x).

#### 1.2. WebSocket Gateway з життєвим циклом

```typescript
@WebSocketGateway({ cors: { origin: '*' } })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    this.logger.log(`Клієнт підключився: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Клієнт відключився: ${client.id}`);
  }
}
```

Шлюз піднімається на тому самому порту 3000, що й HTTP-сервер, тому окремий порт не потрібен.

#### 1.3. Обробка повідомлень: `ping` та широкомовлення

```typescript
@SubscribeMessage('ping')
handlePing(@ConnectedSocket() client: Socket) {
  client.emit('pong', { timestamp: new Date().toISOString() });
}

@SubscribeMessage('broadcastNotification')
handleBroadcast(@MessageBody() data: { text: string }) {
  this.server.emit('globalAlert', { text: data?.text ?? '', timestamp: new Date().toISOString() });
}
```

`client.emit` відповідає лише тому клієнту, який надіслав запит, а `this.server.emit` розсилає всім активним сокетам.

#### 1.4. Клієнтська сторінка

Файл `public/client.html` підключає бібліотеку `socket.io-client` через `<script src="/socket.io/socket.io.js">`. Сервер Socket.IO сам віддає цей файл, тому інтернет для цього не потрібен. Сторінка містить поле введення, кнопку відправки, список `<ul>` з подіями та кнопку ping. Відкриття в кількох вкладках показує широкомовлення.

---

### Рівень 2. Середній

#### 2.1. Кімнати (Rooms)

```typescript
@SubscribeMessage('joinRoom')
handleJoinRoom(@MessageBody('roomId') roomId: string, @ConnectedSocket() client: Socket) {
  if (typeof roomId !== 'string' || !ROOM_RE.test(roomId)) {
    client.emit('error_message', { message: 'Некоректна назва кімнати. Очікується prescription_<rxId>' });
    return;
  }
  void client.join(roomId);
  client.emit('joined', { status: 'success', roomId });
}

@SubscribeMessage('leaveRoom')
handleLeaveRoom(@MessageBody('roomId') roomId: string, @ConnectedSocket() client: Socket) {
  void client.leave(roomId);
  client.emit('left', { status: 'success', roomId });
}

emitToRoom(roomId: string, event: string, data: unknown): void {
  this.server.to(roomId).emit(event, data);
}
```

`ROOM_RE = /^prescription_[A-Za-z0-9-]{1,64}$/` не дає клієнту підписатися на довільну назву. Приєднання відбувається на сервері через `client.join`, клієнт не може керувати членством у кімнаті напряму.

#### 2.2. Server-Sent Events

```typescript
@Controller('notifications')
export class NotificationsController {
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
```

Потік приходить за адресою `GET /notifications/events/stream` кожні 5 секунд. На сторінці клієнта `EventSource` виводить тіки в окремий список.

---

### Рівень 3. Просунутий

#### 3.1. Mailpit у Docker Compose

```yaml
mailpit:
  image: axllent/mailpit:latest
  container_name: nest_mailpit
  restart: unless-stopped
  ports:
    - "1025:1025"   # SMTP
    - "8025:8025"   # Web UI
```

Запуск: `docker compose up -d`. Вебінтерфейс: `http://localhost:8025`.

#### 3.2. MailService

```typescript
private readonly transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? 'localhost',
  port: Number(process.env.SMTP_PORT ?? 1025),
  ignoreTLS: true,
});

async sendNotificationEmail(to: string, subject: string, htmlContent: string): Promise<string> {
  const info = await this.transporter.sendMail({
    from: '"E-Commerce Store" <no-reply@store.local>',
    to, subject, html: htmlContent,
  });
  return info.messageId;
}
```

HTML-шаблон `templates/prescription-approved.template.ts` — адаптивний лист із шапкою, таблицею параметрів рецепта (номер, препарат, статус, дата) і кнопкою переходу. Значення з бази проходять екранування (`escapeHtml`), щоб уникнути ін'єкції HTML у листі.

#### 3.3. Комплексний сценарій: зміна статусу рецепта

Ендпоінт `PATCH /prescriptions/:id/status` синхронно виконує три дії:

```typescript
async updateStatus(id: string, dto: UpdatePrescriptionStatusDto) {
  const prescription = await this.findOrFail(id);
  prescription.status = dto.status;
  const saved = await this.repo.save(prescription);          // 1. запис у БД

  if (saved.status === 'APPROVED') {
    this.eventsGateway.emitToRoom(`prescription_${saved.id}`, 'prescriptionApproved', payload); // 2. WebSocket
    await this.mailService.sendNotificationEmail(saved.customerEmail, subject, html);           // 3. лист
  }
  ...
}
```

Якщо надсилання листа не вдалося, помилка логуються, а відповідь містить `emailSent: false`. Збій пошти не відкатує зміну статусу, бо рецепт уже верифіковано.

---

## 4. Результати роботи

### 4.1. Логи сервера (нотифікації, кімнати, пошта)

```text
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [WebSocketsController] EventsGateway subscribed to the "ping" message +16ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [WebSocketsController] EventsGateway subscribed to the "broadcastNotification" message +0ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [WebSocketsController] EventsGateway subscribed to the "joinRoom" message +0ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [WebSocketsController] EventsGateway subscribed to the "leaveRoom" message +0ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [RouterExplorer] Mapped {/notifications/events/stream, GET} route +0ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [RouterExplorer] Mapped {/prescriptions, POST} route +0ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [RouterExplorer] Mapped {/prescriptions/:id, GET} route +0ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [RouterExplorer] Mapped {/prescriptions/:id/status, PATCH} route +0ms
[Nest] 450  - 12/02/2026, 3:23:24 AM     LOG [NestApplication] Nest application successfully started +1ms
[Nest] 450  - 12/02/2026, 3:23:30 AM     LOG [EventsGateway] Клієнт підключився: R5n39fcTfRPDft-AAAAA
[Nest] 450  - 12/02/2026, 3:23:30 AM     LOG [EventsGateway] Клієнт підключився: LE4mhTZvX72X7eJqAAAB
[Nest] 450  - 12/02/2026, 3:23:30 AM     LOG [EventsGateway] Клієнт підключився: icMkdwyhP_fSVeRuAAAC
[Nest] 450  - 12/02/2026, 3:23:30 AM     LOG [EventsGateway] Клієнт R5n39fcTfRPDft-AAAAA приєднався до кімнати: prescription_ec086251-49f0-445c-a72c-fbad3913c139
[Nest] 450  - 12/02/2026, 3:23:30 AM     LOG [EventsGateway] Клієнт LE4mhTZvX72X7eJqAAAB приєднався до кімнати: prescription_ec086251-49f0-445c-a72c-fbad3913c139
[Nest] 450  - 12/02/2026, 3:23:31 AM     LOG [EventsGateway] Сповіщення надіслано в кімнату prescription_ec086251-49f0-445c-a72c-fbad3913c139: prescriptionApproved
[Nest] 450  - 12/02/2026, 3:23:31 AM     LOG [MailService] Лист успішно надіслано на адресу client@example.com (Message ID: <5b63ed64-7d24-9711-1216-d38dfedf6c33@store.local>)
[Nest] 450  - 12/02/2026, 3:23:31 AM     LOG [EventsGateway] Клієнт LE4mhTZvX72X7eJqAAAB покинув кімнату: prescription_ec086251-49f0-445c-a72c-fbad3913c139
[Nest] 450  - 12/02/2026, 3:23:32 AM     LOG [EventsGateway] Сповіщення надіслано в кімнату prescription_ec086251-49f0-445c-a72c-fbad3913c139: prescriptionStatusChanged
[Nest] 450  - 12/02/2026, 3:23:42 AM     LOG [EventsGateway] Клієнт відключився: R5n39fcTfRPDft-AAAAA
[Nest] 450  - 12/02/2026, 3:23:42 AM     LOG [EventsGateway] Клієнт відключився: LE4mhTZvX72X7eJqAAAB
[Nest] 450  - 12/02/2026, 3:23:42 AM     LOG [EventsGateway] Клієнт відключився: icMkdwyhP_fSVeRuAAAC
```

### 4.2. Прогін сценаріїв (`npm run test:realtime`)

```text
=== ТЕСТУВАННЯ WEBSOCKET, КІМНАТ, SSE ТА EMAIL ===
[1] ✓ ping -> pong з таймстемпом
    pong: {"timestamp":"2026-12-02T03:23:48.920Z"}
[2] ✓ broadcastNotification -> globalAlert отримують усі клієнти
[3] ✓ POST /prescriptions -> 201, статус PENDING
    id=7c70e54e-555a-41cc-b2af-66293fed47ea
[4] ✓ joinRoom з недопустимою назвою -> error_message
[5] ✓ joinRoom -> подія joined для Alice та Bob
    room=prescription_7c70e54e-555a-41cc-b2af-66293fed47ea
[6] ✓ PATCH status APPROVED -> 200, лист надіслано (emailSent=true)
    emailSent=true
[7] ✓ prescriptionApproved отримують учасники кімнати (Alice, Bob)
[8] ✓ prescriptionApproved НЕ отримує клієнт поза кімнатою (Carol)
[9] ✓ leaveRoom: після виходу Bob більше не отримує події кімнати
    Alice отримала: 1, Bob: 0
[10] ✓ PATCH з некоректним статусом -> 400
[11] ✓ SSE: Content-Type text/event-stream і 2 події
    tick=0 clients=3 | tick=1 clients=3
[12] ✓ SSE: інтервал між подіями ≈ 5 секунд
    інтервал: 5001 мс

=== ПІДСУМОК: пройдено 12 з 12 перевірок ===
```

### 4.3. Лист, отриманий приймачем SMTP

```text
MAIL {"to":"client@example.com","subject":"Ваш рецепт верифіковано: препарат готовий","from":"\"E-Commerce Store\" <no-reply@store.local>","messageId":"<5b63ed64-7d24-9711-1216-d38dfedf6c33@store.local>","htmlLen":3025,"hasTable":true}
MAIL {"to":"client@example.com","subject":"Ваш рецепт верифіковано: препарат готовий","from":"\"E-Commerce Store\" <no-reply@store.local>","messageId":"<515dfc76-5fc4-b4af-e7fe-9c4fa482d46c@store.local>","htmlLen":3025,"hasTable":true}
```

Вигляд листа у Mailpit (`http://localhost:8025`): тема «Ваш рецепт верифіковано: препарат готовий», відправник «E-Commerce Store», таблиця з номером рецепта та статусом, кнопка «Переглянути рецепт».

---

## 5. Відповіді на контрольні питання

**1. Відмінності HTTP (Request-Response) та WebSocket (повнодуплексний зв'язок).**
HTTP працює за схемою запит → відповідь: клієнт має ініціювати кожен обмін, а сервер не може сам надіслати дані. Після кожної відповіді з'єднання, як правило, закривається. WebSocket відкриває одне постійне з'єднання, по якому обидві сторони можуть надсилати повідомлення в будь-який момент без повторних запитів. Це потрібно для миттєвих сповіщень, але ціна така: сервер має вести стан кожного підключення.

**2. Переваги Socket.IO над чистим WebSocket API.**
Socket.IO додає автоматичне перепідключення, резервний транспорт (long polling, якщо WebSocket заблоковано), підтвердження доставки (acknowledgements), іменовані події замість сирих текстових фреймів і вбудовані кімнати з широкомовленням. Чистий WebSocket дає лише байтовий канал, решту треба писати самому.

**3. Широкомовлення (broadcasting) та відправка конкретному сокету.**
`this.server.emit(...)` надсилає подію всім підключеним клієнтам. `client.emit(...)` надсилає лише одному сокету (наприклад, відповідь на `ping`). У роботі: `pong` іде лише відправнику, а `globalAlert` розсилається всім.

**4. Як працюють кімнати (Rooms) і чому приєднання відбувається на сервері.**
Кімната — це іменована група сокетів на сервері. `client.join(room)` додає сокет до групи, `this.server.to(room).emit(...)` відправляє подію лише членам групи. Приєднання має відбуватися на сервері, бо інакше клієнт міг би підписатися на будь-яку кімнату, наприклад на чужий рецепт, і читати чужі статуси. У роботі сервер перевіряє назву кімнати регулярним виразом `prescription_<rxId>`.

**5. Що таке Server-Sent Events і коли він доцільніший за WebSockets.**
SSE — односторонній потік подій від сервера до клієнта поверх звичайного HTTP з `Content-Type: text/event-stream`. Він доцільний, коли клієнту потрібні лише оновлення від сервера: стрічка новин, моніторинг метрик, прогрес завдання. Він простіший за WebSocket, працює через звичайні HTTP-проксі і сам перепідключається. Для двостороннього обміну, як чат чи ping/pong, потрібен WebSocket.

**6. Формат text/event-stream та поля повідомлення SSE.**
Потік є текстом, кожна подія закінчується порожнім рядком. Поля: `data:` (корисне навантаження, може повторюватися), `id:` (ідентифікатор для відновлення після розриву через заголовок `Last-Event-ID`), `event:` (назва події, за замовчуванням `message`), `retry:` (інтервал повторного підключення в мілісекундах). У NestJS ці поля відповідають властивостям `MessageEvent`: `data`, `id`, `type`, `retry`. У роботі відправляється `id` (номер тіка) і `data` з JSON.

**7. Роль реактивних потоків RxJS (Observable) у NestJS.**
Декоратор `@Sse()` очікує `Observable`. Фреймворк підписується на нього і записує кожне значення у відповідь як окрему подію. `interval(5000)` створює потік тіків, `map` перетворює їх на дані. Потік не блокує основний цикл, відписка відбувається автоматично, коли клієнт закриває з'єднання.

**8. Що таке SMTP-пастка (Mailpit, Mailtrap) і чому її використовують під час розробки.**
Це локальний SMTP-сервер, який приймає листи, але не доставляє їх адресатам. Він показує листи у вебінтерфейсі. Це обов'язково під час розробки, бо реальна відправка може розіслати тестові листи справжнім клієнтам, потрапити в спам, порушити ліміти провайдера, а також залишити секрети SMTP у коді. Пастка ізолює розробку від зовнішніх систем.

**9. Переваги комбінування WebSockets та Email.**
WebSocket дає миттєву реакцію, але працює лише тоді, коли вкладка відкрита і з'єднання живе. Email доходить незалежно від стану сайту, його можна прочитати пізніше і він зберігається в поштовій скриньці як запис. Разом вони закривають обидва випадки: якщо покупець на сайті, він бачить зміну одразу в інтерфейсі, а якщо ні, він отримує лист.

---

## 6. Інструкція із запуску та перевірки

```bash
cd Lab-10
npm install

# 1. PostgreSQL і Mailpit
docker compose up -d

# 2. Міграції
npm run migration:run

# 3. Сервер
npm run start
```

Перевірка:

1. Відкрийте `http://localhost:3000/client.html` у двох вкладках. Статус має бути «підключено».
2. У першій вкладці введіть текст і натисніть «Надіслати». Повідомлення має з'явитися в обох вкладках.
3. Створіть рецепт: `POST /prescriptions` з `{"customerEmail":"client@example.com"}`. У відповіді буде `id`.
4. У полі кімнати введіть `prescription_<id>` і натисніть «Приєднатися».
5. Верифікуйте рецепт: `PATCH /prescriptions/<id>/status` з `{"status":"APPROVED"}` (запити є в `requests.http`). У вкладці з'явиться подія `prescriptionApproved`, а в `http://localhost:8025` — лист.

Автоматичний прогін (сервер має бути запущений):

```bash
npm run test:realtime
```

Вимоги: Node.js 20+, Docker Desktop.

## 7. Висновок

У роботі створено WebSocket-шлюз `EventsGateway` з обробкою підключень і відключень, широкомовленням, ізольованими кімнатами варіанта 5 (`prescription_<rxId>`) та подією `prescriptionApproved`. Реалізовано потік SSE з інтервалом 5 секунд на основі RxJS. Зміну статусу рецепта пов'язано з одночасним оновленням у кімнаті та відправкою HTML-листа через nodemailer і Mailpit. Усі 12 сценаріїв автоматичного прогону пройдено.

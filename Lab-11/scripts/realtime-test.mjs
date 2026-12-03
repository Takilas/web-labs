// Прогін сценаріїв Практичної роботи № 10. Запуск: npm run test:realtime (сервер має бути запущений).
import { io } from 'socket.io-client';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let total = 0;
let passed = 0;
const check = (title, ok, detail = '') => {
  total += 1;
  if (ok) passed += 1;
  console.log(`[${total}] ${ok ? '✓' : '✗'} ${title}${detail ? `\n    ${detail}` : ''}`);
};

/** Збирає події з сокета у масив. */
function recorder(socket, events) {
  const log = Object.fromEntries(events.map((e) => [e, []]));
  for (const e of events) socket.on(e, (d) => log[e].push(d));
  return log;
}
const connect = () =>
  new Promise((resolve, reject) => {
    const s = io(BASE, { transports: ['websocket'], forceNew: true });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });

console.log('=== ТЕСТУВАННЯ WEBSOCKET, КІМНАТ, SSE ТА EMAIL ===');

const alice = await connect();
const bob = await connect();
const carol = await connect();
const aLog = recorder(alice, ['pong', 'globalAlert', 'joined', 'left', 'prescriptionApproved', 'prescriptionStatusChanged', 'error_message']);
const bLog = recorder(bob, ['pong', 'globalAlert', 'joined', 'left', 'prescriptionApproved', 'prescriptionStatusChanged']);
const cLog = recorder(carol, ['pong', 'globalAlert', 'joined', 'left', 'prescriptionApproved', 'prescriptionStatusChanged']);

// 1. ping / pong
alice.emit('ping');
await wait(300);
check('ping -> pong з таймстемпом', aLog.pong.length === 1 && !Number.isNaN(Date.parse(aLog.pong[0].timestamp)),
  `pong: ${JSON.stringify(aLog.pong[0] ?? null)}`);

// 2. broadcast всім
alice.emit('broadcastNotification', { text: 'Тестова розсилка' });
await wait(300);
const allGotAlert = [aLog, bLog, cLog].every((l) => l.globalAlert.some((d) => d.text === 'Тестова розсилка'));
check('broadcastNotification -> globalAlert отримують усі клієнти', allGotAlert);

// 3. створення рецепта (варіант 5): кімната prescription_<rxId>
const rxRes = await fetch(`${BASE}/prescriptions`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ customerEmail: 'client@example.com' }),
});
const rx = await rxRes.json();
check('POST /prescriptions -> 201, статус PENDING', rxRes.status === 201 && rx.status === 'PENDING', `id=${rx.id}`);
const room = `prescription_${rx.id}`;

// 4. некоректна назва кімнати
alice.emit('joinRoom', { roomId: 'order_101' });
await wait(200);
check('joinRoom з недопустимою назвою -> error_message', aLog.error_message.length === 1);

// 5. приєднання до кімнати
alice.emit('joinRoom', { roomId: room });
bob.emit('joinRoom', { roomId: room });
await wait(300);
check('joinRoom -> подія joined для Alice та Bob', aLog.joined.length === 1 && bLog.joined.length === 1, `room=${room}`);

// 6. адресна відправка: APPROVED
const approveRes = await fetch(`${BASE}/prescriptions/${rx.id}/status`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ status: 'APPROVED', customerEmail: 'client@example.com' }),
});
const approve = await approveRes.json();
await wait(500);
check('PATCH status APPROVED -> 200, лист надіслано (emailSent=true)', approveRes.status === 200 && approve.emailSent === true,
  `emailSent=${approve.emailSent}`);
check('prescriptionApproved отримують учасники кімнати (Alice, Bob)',
  aLog.prescriptionApproved.length === 1 && bLog.prescriptionApproved.length === 1);
check('prescriptionApproved НЕ отримує клієнт поза кімнатою (Carol)', cLog.prescriptionApproved.length === 0);

// 7. вихід з кімнати
bob.emit('leaveRoom', { roomId: room });
await wait(300);
const rejectRes = await fetch(`${BASE}/prescriptions/${rx.id}/status`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ status: 'REJECTED' }),
});
await wait(300);
check('leaveRoom: після виходу Bob більше не отримує події кімнати',
  rejectRes.status === 200 && bLog.prescriptionStatusChanged.length === 0 && aLog.prescriptionStatusChanged.length === 1,
  `Alice отримала: ${aLog.prescriptionStatusChanged.length}, Bob: ${bLog.prescriptionStatusChanged.length}`);

// 8. некоректний статус
const badRes = await fetch(`${BASE}/prescriptions/${rx.id}/status`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ status: 'UNKNOWN' }),
});
check('PATCH з некоректним статусом -> 400', badRes.status === 400);

// 9. SSE: стрім кожні 5 секунд
const sseEvents = [];
const ctrl = new AbortController();
const sseRes = await fetch(`${BASE}/notifications/events/stream`, { signal: ctrl.signal, headers: { Accept: 'text/event-stream' } });
const contentType = sseRes.headers.get('content-type') ?? '';
const reader = sseRes.body.getReader();
const decoder = new TextDecoder();
let buffer = '';
const started = Date.now();
while (sseEvents.length < 2 && Date.now() - started < 15000) {
  const { value, done } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  let idx;
  while ((idx = buffer.indexOf('\n\n')) !== -1) {
    const block = buffer.slice(0, idx);
    buffer = buffer.slice(idx + 2);
    const dataLine = block.split('\n').find((l) => l.startsWith('data:'));
    if (dataLine) sseEvents.push(JSON.parse(dataLine.slice(5)));
  }
}
ctrl.abort();
check('SSE: Content-Type text/event-stream і 2 події', contentType.includes('text/event-stream') && sseEvents.length === 2,
  sseEvents.map((e) => `tick=${e.tick} clients=${e.activeConnections}`).join(' | '));
const gap = sseEvents.length === 2 ? Date.parse(sseEvents[1].serverTime) - Date.parse(sseEvents[0].serverTime) : 0;
check('SSE: інтервал між подіями ≈ 5 секунд', gap >= 4000 && gap <= 6000, `інтервал: ${gap} мс`);

alice.close();
bob.close();
carol.close();

console.log(`\n=== ПІДСУМОК: пройдено ${passed} з ${total} перевірок ===`);
process.exit(passed === total ? 0 : 1);

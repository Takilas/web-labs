// Прогін сценаріїв Практичної роботи № 8. Запуск: npm run test:api (сервер має бути запущений).
import pg from 'pg';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const db = new pg.Client({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  user: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'ecommerce_db',
});
await db.connect();

let total = 0;
let passed = 0;

const count = async (sql, params = []) =>
  Number((await db.query(sql, params)).rows[0].count);

async function step(title, method, path, { body, expectStatus, check } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  if (text !== '') {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }
  total += 1;
  const ok =
    response.status === expectStatus &&
    (check === undefined || check(json) === true);
  if (ok) passed += 1;
  const shown = decodeURIComponent(path);
  console.log(`[${total}] ${ok ? '✓' : '✗'} ${title}`);
  console.log(
    `    ${method} ${shown} -> ${response.status} ${response.statusText}${ok ? '' : ` (очікувався ${expectStatus})`}`,
  );
  if (text !== '')
    console.log(
      `    ${text.replace(/\s+/g, ' ').slice(0, 160)}${text.length > 160 ? '…' : ''}`,
    );
  return json;
}

console.log("=== ТЕСТУВАННЯ ЗВ'ЯЗКІВ, ТРАНЗАКЦІЙ ТА QUERYBUILDER ===");

// ---------- Рівень 1: зв'язок 1:M ----------
const manufacturer = await step(
  'Створення фармкомпанії (довідник 1:M)',
  'POST',
  '/manufacturers',
  {
    body: { name: 'Ромашка Фарм', country: 'Україна' },
    expectStatus: 201,
  },
);
const withManufacturer = await step(
  'Створення ліків із посиланням на фармкомпанію (M:1)',
  'POST',
  '/medicines',
  {
    body: {
      title: 'Ібупрофен',
      price: 120,
      dosageMg: 400,
      isPrescriptionRequired: false,
      expirationDate: '2028-02-15',
      manufacturerId: manufacturer.id,
    },
    expectStatus: 201,
    check: (d) => d.manufacturer?.id === manufacturer.id,
  },
);
await step(
  "Отримання ліків з вкладеним об'єктом manufacturer (relations)",
  'GET',
  `/medicines/${withManufacturer.id}`,
  {
    expectStatus: 200,
    check: (d) => d.manufacturer?.name === 'Ромашка Фарм',
  },
);

// ---------- Рівень 2: M:N, cascade, QueryBuilder ----------
const created = await step(
  'Створення з M:N, cascade зберігає нові речовини',
  'POST',
  '/medicines',
  {
    body: {
      title: 'Цитрамон',
      price: 45,
      dosageMg: 240,
      isPrescriptionRequired: false,
      expirationDate: '2028-09-01',
      manufacturerId: manufacturer.id,
      activeSubstances: [{ name: 'Парацетамол' }, { name: 'Кофеїн' }],
    },
    expectStatus: 201,
    check: (d) => d.activeSubstances?.length === 2,
  },
);
await step(
  'Фільтр через QueryBuilder: речовина за назвою (без урахування регістру)',
  'GET',
  `/medicines?substance=${encodeURIComponent('парацетамол')}`,
  {
    expectStatus: 200,
    check: (d) => Array.isArray(d) && d.some((m) => m.id === created.id),
  },
);
await step(
  'Фільтр повертає ПОВНИЙ список речовин (не обрізаний фільтром)',
  'GET',
  `/medicines?substance=${encodeURIComponent('Парацетамол')}`,
  {
    expectStatus: 200,
    check: (d) =>
      d.find((m) => m.id === created.id)?.activeSubstances.length === 2,
  },
);
await step(
  'Фільтр за id речовини (UUID)',
  'GET',
  `/medicines?substance=${created.activeSubstances[0].id}`,
  {
    expectStatus: 200,
    check: (d) =>
      d.length >= 1 &&
      d.every((m) =>
        m.activeSubstances.some((s) => s.id === created.activeSubstances[0].id),
      ),
  },
);
await step('Фільтр без параметра -> 400', 'GET', '/medicines', {
  expectStatus: 400,
});

// ---------- Рівень 3: 1:1, транзакції, агрегат ----------
const full = await step(
  'Створення через транзакцію: ліки + 1:1 + M:N (201)',
  'POST',
  '/medicines/transactional',
  {
    body: {
      title: 'Аспірин',
      price: 70,
      dosageMg: 500,
      isPrescriptionRequired: false,
      expirationDate: '2027-08-01',
      manufacturerId: manufacturer.id,
      activeSubstances: [{ name: 'Ацетилсаліцилова кислота' }],
      storageCondition: {
        temperatureMinC: 5,
        temperatureMaxC: 25,
        lightProtected: true,
      },
    },
    expectStatus: 201,
    check: (d) => d.storageCondition?.temperatureMaxC === 25,
  },
);

const before = await count('SELECT COUNT(*) FROM medicines');
const beforeSubst = await count(
  "SELECT COUNT(*) FROM active_substances WHERE name = 'ТестоваРечовина'",
);
await step(
  'Імітація збою в транзакції після збереження -> відкат (400)',
  'POST',
  '/medicines/transactional?simulateFailure=true',
  {
    body: {
      title: 'Тестовий',
      price: 10,
      dosageMg: 100,
      isPrescriptionRequired: false,
      expirationDate: '2027-08-01',
      activeSubstances: [{ name: 'ТестоваРечовина' }],
      storageCondition: { temperatureMinC: 5, temperatureMaxC: 25 },
    },
    expectStatus: 400,
    check: (d) => String(d.message).includes('відкочено'),
  },
);
const afterMed = await count('SELECT COUNT(*) FROM medicines');
const afterSubst = await count(
  "SELECT COUNT(*) FROM active_substances WHERE name = 'ТестоваРечовина'",
);
total += 1;
const rollbackOk =
  before === afterMed && beforeSubst === afterSubst && afterSubst === 0;
if (rollbackOk) passed += 1;
console.log(
  `[${total}] ${rollbackOk ? '✓' : '✗'} Перевірка БД: після відкату рядків не додано`,
);
console.log(
  `    medicines: ${before} -> ${afterMed}; речовина «ТестоваРечовина» у БД: ${afterSubst} рядків`,
);

await step(
  "Від'ємна ціна в транзакції -> відкат (400)",
  'POST',
  '/medicines/transactional',
  {
    body: {
      title: 'Тест2',
      price: -100,
      dosageMg: 100,
      isPrescriptionRequired: false,
      expirationDate: '2027-08-01',
      activeSubstances: [{ name: 'Ще' }],
    },
    expectStatus: 400,
  },
);

await step(
  'Агрегат: 1:1 + 1:M + M:N одним запитом QueryBuilder',
  'GET',
  `/medicines/${full.id}/aggregate`,
  {
    expectStatus: 200,
    check: (d) =>
      d.manufacturer !== null &&
      d.activeSubstances.length === 1 &&
      d.storageCondition !== null,
  },
);

await step(
  'Повне оновлення з транзакцією (PUT /:id/full, успіх)',
  'PUT',
  `/medicines/${created.id}/full`,
  {
    body: {
      title: 'Цитрамон Форте',
      price: 55,
      dosageMg: 500,
      isPrescriptionRequired: false,
      expirationDate: '2028-09-01',
      manufacturerId: manufacturer.id,
      activeSubstances: [{ name: 'Парацетамол' }],
      storageCondition: { temperatureMinC: 15, temperatureMaxC: 25 },
    },
    expectStatus: 200,
    check: (d) =>
      d.title === 'Цитрамон Форте' &&
      d.activeSubstances.length === 1 &&
      d.storageCondition !== null,
  },
);
await step(
  'Повне оновлення з імітацією збою -> відкат, дані не змінено',
  'PUT',
  `/medicines/${created.id}/full?simulateFailure=true`,
  {
    body: {
      title: 'ЗМІНЕНО',
      price: 1,
      dosageMg: 1,
      isPrescriptionRequired: true,
      expirationDate: '2029-01-01',
      activeSubstances: [],
    },
    expectStatus: 400,
  },
);
await step(
  'Перевірка, що після відкату збережено попередні дані',
  'GET',
  `/medicines/${created.id}`,
  {
    expectStatus: 200,
    check: (d) =>
      d.title === 'Цитрамон Форте' && d.activeSubstances.length === 1,
  },
);

await step(
  'Часткове оновлення (PATCH лише price)',
  'PATCH',
  `/medicines/${created.id}`,
  {
    body: { price: 60 },
    expectStatus: 200,
    check: (d) => Number(d.price) === 60 && d.title === 'Цитрамон Форте',
  },
);

// ---------- Каскадне видалення ----------
const storageBefore = await count(
  'SELECT COUNT(*) FROM storage_conditions WHERE medicine_id = $1',
  [full.id],
);
const joinBefore = await count(
  'SELECT COUNT(*) FROM medicine_active_substances WHERE medicine_id = $1',
  [full.id],
);
await step(
  'Видалення ліків (204 No Content)',
  'DELETE',
  `/medicines/${full.id}`,
  { expectStatus: 204 },
);
const storageAfter = await count(
  'SELECT COUNT(*) FROM storage_conditions WHERE medicine_id = $1',
  [full.id],
);
const joinAfter = await count(
  'SELECT COUNT(*) FROM medicine_active_substances WHERE medicine_id = $1',
  [full.id],
);
total += 1;
const cascadeOk =
  storageBefore === 1 &&
  storageAfter === 0 &&
  joinBefore === 1 &&
  joinAfter === 0;
if (cascadeOk) passed += 1;
console.log(
  `[${total}] ${cascadeOk ? '✓' : '✗'} Каскад: умови зберігання ${storageBefore}->${storageAfter}, записи M:N ${joinBefore}->${joinAfter}`,
);

await step(
  'Видалення неіснуючого запису -> 404',
  'DELETE',
  '/medicines/00000000-0000-0000-0000-000000000000',
  {
    expectStatus: 404,
  },
);

console.log(`\n=== ПІДСУМОК: пройдено ${passed} з ${total} перевірок ===`);
await db.end();
if (passed !== total) process.exit(1);

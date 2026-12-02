# Практична робота № 9

**Тема:** Реалізація автентифікації та рольової авторизації
**Дисципліна:** Розробка web-застосувань
**Виконав:** Студент Перебзяк Артем Степанович КН-41
**Варіант:** 5: Онлайн-аптека (ролі `ADMIN`, `PHARMACIST`, `PATIENT`)
**Рівень виконання:** Рівень 3 (Просунутий)

---

## 1. Мета роботи

- Побудувати безпечну підсистему автентифікації та авторизації в NestJS.
- Хешувати паролі за допомогою `bcrypt`, видавати та перевіряти JWT (`@nestjs/jwt`, `passport-jwt`).
- Створити декоратори `@CurrentUser()`, `@Public()`, `@Roles()` та гарди `JwtAuthGuard`, `RolesGuard` (RBAC).
- Реалізувати сесії з подвійними токенами: Access Token у тілі відповіді та Refresh Token у `HttpOnly`-cookie, з ротацією та виходом (logout).

## 2. Технічне забезпечення та структура проєкту

**Використані інструменти:** Windows 10/11, Visual Studio Code (REST Client), Node.js 18+, npm, NestJS 11, TypeORM, PostgreSQL 16 (Docker Compose), `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcrypt`, `cookie-parser`, Git, GitHub.

**Рольова модель варіанта 5:**

| Роль | Права |
|---|---|
| `PATIENT` | роль за замовчуванням при реєстрації; бачить безрецептурні ліки, оформлює замовлення, бачить лише свої замовлення |
| `PHARMACIST` | керує каталогом (створення, редагування, видалення, відновлення), бачить рецептурні ліки та всі замовлення |
| `ADMIN` | усі права `PHARMACIST` |
| гість (без токена) | лише перегляд безрецептурних ліків |

**Структура каталогу (нове відносно Lab-07 позначено ★):**

```text
Lab-09/
├── docker-compose.yml
├── src/
│   ├── users/                                    ★
│   │   ├── entities/user.entity.ts               # UserEntity
│   │   ├── enums/role.enum.ts                    # Role, isStaff()
│   │   ├── users.service.ts
│   │   └── users.module.ts
│   ├── auth/                                     ★
│   │   ├── decorators/                           # @CurrentUser, @Public, @Roles
│   │   ├── dto/                                  # RegisterDto, LoginDto
│   │   ├── guards/                               # JwtAuthGuard, RolesGuard
│   │   ├── interfaces/auth-user.interface.ts
│   │   ├── strategies/jwt.strategy.ts
│   │   ├── auth.constants.ts                     # секрети, TTL, параметри cookie
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   └── auth.module.ts                        # глобальні APP_GUARD
│   ├── medicines/                                # + @Public(), @Roles()
│   ├── orders/                                   # + захист, @CurrentUser()
│   ├── common/ shared/                           # без змін (TrimPipe не чіпає password)
│   ├── app.module.ts
│   └── main.ts                                   # + cookie-parser
├── screenshots/
│   ├── start.png                                 # запуск застосунку без помилок
│   └── login-cookie.png                          # відповідь логіну із Set-Cookie
├── requests.http
├── package.json
└── README.md
```

## 3. Хід виконання роботи

### Рівень 1. Реєстрація, логін, профіль

**1.1. Встановлення**

```bash
npm i @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt cookie-parser
npm i -D @types/passport-jwt @types/bcrypt @types/cookie-parser
```

**1.2. `UserEntity`** (таблиця `users`): `id` (uuid), `email` (varchar, unique), `passwordHash`, `role` (enum, за замовчуванням `PATIENT`), `hashedRefreshToken` (nullable), `createdAt`, `updatedAt`.

**1.3. `POST /auth/register`**: валідація `email` (`@IsEmail`) та пароля (6-72 символи, літери й цифри), перевірка унікальності (`ConflictException`), хешування `bcrypt.hash(password, 10)`. Роль у тілі **не приймається**: завдяки `forbidNonWhitelisted` спроба передати `"role": "ADMIN"` дає `400`. Відповідь не містить `passwordHash`.

**1.4. `POST /auth/login`**: пошук за email, `bcrypt.compare`, при помилці `UnauthorizedException('Невірні облікові дані')` (однакове повідомлення і для невідомого email, і для невірного пароля). Токен несе `{ sub, email, role }`. Щоб за часом відповіді не можна було відрізнити неіснуючий email від невірного пароля, для неіснуючого користувача порівняння виконується з хешем-пустушкою.

**1.5. `JwtStrategy` + `JwtAuthGuard` + `GET /auth/me`**: стратегія витягує Bearer-токен із заголовка `Authorization`, перевіряє підпис і термін дії, а `validate()` повертає `{ id, email, role }`, що записується в `req.user`.

### Рівень 2. Декоратори та RBAC

**2.1. Декоратори**

```ts
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles  = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const CurrentUser = createParamDecorator((field, ctx) => {
  const user = ctx.switchToHttp().getRequest().user;
  return field ? user?.[field] : user;      // @CurrentUser('id') або @CurrentUser()
});
```

**2.2. Глобальні гарди** (`AuthModule`, порядок важливий: спочатку автентифікація, потім ролі):

```ts
{ provide: APP_GUARD, useClass: JwtAuthGuard },
{ provide: APP_GUARD, useClass: RolesGuard },
```

`JwtAuthGuard` перевіряє токен на всіх маршрутах, крім позначених `@Public()`. `RolesGuard` за допомогою `Reflector.getAllAndOverride` читає дозволені ролі з метаданих і при невідповідності кидає `ForbiddenException('Недостатньо прав для виконання операції')`.

**2.3. Захист каталогу**

```ts
@Public() @Get()            findAll(...)    // перегляд: публічний
@Public() @Get(':id')       findOne(...)
@Roles(Role.Pharmacist, Role.Admin) @Post()                create(...)
@Roles(Role.Pharmacist, Role.Admin) @Patch(':id')          update(...)
@Roles(Role.Pharmacist, Role.Admin) @Delete(':id')         remove(...)
@Roles(Role.Pharmacist, Role.Admin) @Patch(':id/restore')  restore(...)
```

**Особливість варіанта 5.** За таблицею публічним є «перегляд безрецептурних ліків». Тому на публічних маршрутах `JwtAuthGuard` працює в режимі *необов'язкової автентифікації*: токен не потрібен, але якщо він є й валідний, користувач потрапляє в `req.user`. Гості й `PATIENT` бачать лише `isPrescriptionRequired = false`, а `PHARMACIST` та `ADMIN` бачать усі ліки. Рецептурний препарат для гостя чи пацієнта повертає `404` (а не `403`), щоб не розкривати його існування.

**Додатково:** маршрути `/orders` закриті глобальним гардом (потрібен токен). Email клієнта береться з токена через `@CurrentUser()`, а не з тіла запиту. Пацієнт бачить лише свої замовлення (персонал усі) і не може замовити рецептурний препарат.

### Рівень 3. Сесії через HttpOnly cookie

**3.1. Видача пари токенів при логіні.** `accessToken` живе 15 хвилин, `refreshToken` 7 днів і підписується окремим секретом (`JWT_REFRESH_SECRET`). Refresh-токен передається **лише** у cookie:

```ts
res.cookie('refreshToken', refreshToken, {
  httpOnly: true,                                  // недоступна з JS (XSS)
  secure: process.env.NODE_ENV === 'production',   // лише HTTPS у production
  sameSite: 'strict',                              // CSRF
  path: '/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});
```

У БД зберігається лише bcrypt-хеш токена (`hashedRefreshToken`).

**Важливий нюанс.** `bcrypt` враховує лише перші **72 байти** вхідних даних. Початок JWT (заголовок і початок payload) у різних токенів одного користувача збігається, тому `bcrypt.hash(token)` давав би однаковий результат для старого й нового токена, і старий токен проходив би перевірку після ротації. Тому перед `bcrypt` токен хешується через SHA-256: `bcrypt.hash(sha256(token))` (64 символи). Крім того, у refresh-токен додано `jti` (унікальний id), щоб два токени, випущені в одну секунду, не були ідентичними.

**3.2. `POST /auth/refresh`** (`@Public()`, бо access-токен на цей момент може бути простроченим): читає `req.cookies.refreshToken`, перевіряє через `jwtService.verifyAsync` з refresh-секретом, знаходить користувача, звіряє SHA-256 від токена з `hashedRefreshToken` через `bcrypt.compare`. Далі випускає нову пару, оновлює хеш у БД (ротація) і перевстановлює cookie. Якщо токен підписаний правильно, але не збігається з хешем (його вже ротували, тобто це повторне використання або крадіжка), сесію завершено повністю: хеш скидається в `null`.

**3.3. `POST /auth/logout`**: встановлює `hashedRefreshToken = null` і видаляє cookie `res.clearCookie('refreshToken', { path: '/auth' })`. `path` має збігатися з тим, з яким cookie встановлювали, інакше браузер її не видалить.

**Конфігурація та секрети.** Секрети беруться зі змінних середовища `JWT_ACCESS_SECRET` та `JWT_REFRESH_SECRET`. Значення за замовчуванням (`accessSecretKey`, `refreshSecretKey`) діють лише поза production: при `NODE_ENV=production` без цих змінних застосунок не запуститься. Службові акаунти (`admin@pharmacy.local`, `pharmacist@pharmacy.local`) створюються при старті лише в режимі розробки, бо реєстрація видає тільки `PATIENT`.

## 4. Результати

**Запуск застосунку** (чиста база, помилок немає):

```text
[Nest] LOG [NestFactory] Starting Nest application...
creating a new table: public.users
creating a new table: public.medicines
[Nest] LOG [UsersService] Створено службовий акаунт admin@pharmacy.local (ADMIN)
[Nest] LOG [UsersService] Створено службовий акаунт pharmacist@pharmacy.local (PHARMACIST)
[Nest] LOG [MedicinesService] Ініціалізація модуля завершена. Завантажено початкові тестові дані.
[Nest] LOG [OrdersService] Сервіс замовлень успішно підключено до білінгу та каталогу.
[Nest] LOG [NestApplication] Nest application successfully started +1ms
```

![Запуск застосунку](screenshots/start.png)

**Логін: `Set-Cookie` з атрибутами безпеки** (значення токена скорочено):

```http
HTTP/1.1 200 OK
Set-Cookie: refreshToken=eyJhbGciOiJIU...; Max-Age=604800; Path=/auth; Expires=Mon, 07 Dec 2026 07:25:30 GMT; HttpOnly; SameSite=Strict

{ "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
```

Payload access-токена: `{"sub":"20ebd91e-...","email":"buyer@example.com","role":"PATIENT","iat":1796023530,"exp":1796024430}`; `exp - iat = 900 c` (15 хвилин).

![Логін із cookie](screenshots/login-cookie.png)

**Дані в БД** (перевірено через `psql`): `passwordHash` та `hashedRefreshToken` починаються з `$2b$10$` (bcrypt, 10 раундів) і мають довжину 60; після `logout` `hashedRefreshToken` = `NULL`.

**Результати тестів:**

| № | Сценарій | Результат |
|---|---|---|
| 1 | Реєстрація `buyer@example.com` | **201**, роль `PATIENT`, без `passwordHash` |
| 2 | Повторна реєстрація | **409** `Користувач з таким email вже існує` |
| 3 | Пароль `abc` | **400**, `password має містити щонайменше 6 символів`, `...і літери, і цифри` |
| 4 | У тілі реєстрації `"role": "ADMIN"` | **400**, `property role should not exist` |
| 5 | Логін з невірним паролем / невідомим email | **401** `Невірні облікові дані` (однакова відповідь) |
| 6 | `GET /auth/me` з токеном / без токена / з підробленим | **200** / **401** / **401** |
| 7 | `GET /medicines` гість / PATIENT / PHARMACIST | `total` = 1 / 1 / 2 (рецептурні бачить лише персонал) |
| 8 | `GET /medicines/:id` рецептурного: гість, PATIENT / PHARMACIST | **404**, **404** / **200** |
| 9 | Невалідний токен на публічному маршруті | **200** (запит розглядається як анонімний) |
| 10 | `POST /medicines` без токена | **401** `Потрібна автентифікація` |
| 11 | `POST /medicines` з токеном PATIENT | **403** `Недостатньо прав для виконання операції` |
| 12 | `POST` / `PATCH` / `DELETE` / `restore` від PHARMACIST та ADMIN | **201** / **200** / **204** / **200** |
| 13 | `PATCH`, `DELETE`, `restore` від PATIENT | **403** |
| 14 | `POST /orders` без токена | **401** |
| 15 | `POST /orders` PATIENT: безрецептурний / рецептурний | **201** (`customerEmail` з токена, `total` 204) / **404** |
| 16 | `GET /orders` PATIENT / PHARMACIST | 1 замовлення (своє) / 2 (усі) |
| 17 | `POST /auth/refresh` з cookie | **200**, новий `accessToken`, cookie замінено на нову |
| 18 | `refresh` без cookie / з сміттям у cookie | **401** `Refresh token відсутній` / `Недійсний або прострочений...` |
| 19 | `refresh` зі **старим** (уже ротованим) токеном | **401** `Refresh token вже використано, увійдіть знову`, сесію завершено |
| 20 | `POST /auth/logout` без токена / з токеном | **401** / **200**, `Set-Cookie: refreshToken=; Expires=Thu, 01 Jan 1970...` |
| 21 | `refresh` після виходу | **401** `Сесію завершено, увійдіть знову` |

Журнал `HttpLoggingMiddleware` для сценарію сесії:

```text
[Nest] LOG [HTTP] POST /auth/refresh 200 +111ms [127.0.0.1]
[Nest] LOG [HTTP] POST /auth/refresh 401 +4ms [127.0.0.1]
[Nest] LOG [HTTP] POST /auth/login 200 +108ms [127.0.0.1]
[Nest] LOG [HTTP] POST /auth/logout 200 +4ms [127.0.0.1]
[Nest] LOG [HTTP] POST /auth/refresh 401 +8ms [127.0.0.1]
```

## 5. Відповіді на контрольні питання

**1. Чому не можна зберігати паролі у відкритому вигляді або хешувати MD5/SHA-256?**
При витоку бази відкритий пароль одразу доступний усім (а люди повторюють паролі на різних сайтах). MD5 та SHA-256 створені бути **швидкими**: сучасна відеокарта перебирає мільярди хешів за секунду, тож слабкі паролі підбираються за словником і за райдужними таблицями за хвилини. Крім того, однакові паролі дають однакові хеші. Для паролів потрібні адаптивні повільні алгоритми (bcrypt, scrypt, Argon2), складність яких регулюється параметром.

**2. Що таке «сіль» і від чого захищає?**
Сіль це випадковий рядок, який додається до пароля перед хешуванням; для кожного пароля вона своя й зберігається разом із хешем (у bcrypt вбудована у сам хеш). Завдяки солі однакові паролі мають різні хеші, а заздалегідь обчислені **райдужні таблиці** стають марними, бо їх довелося б будувати окремо для кожної солі. Також неможливо одним проходом зламати всі паролі з однаковим значенням.

**3. З чого складається JWT?**
Із трьох частин через крапку: **Header** (тип токена й алгоритм підпису, напр. `HS256`), **Payload** (claims: `sub`, `email`, `role`, `iat`, `exp`) та **Signature** (HMAC або підпис від `header.payload` з секретним ключем). Header і payload лише кодуються Base64URL (не шифруються), тому чутливих даних у payload зберігати не можна. Підпис гарантує, що токен не підроблено.

**4. Автентифікація проти авторизації.**
Автентифікація відповідає на питання «хто ти?» (перевірка облікових даних: логін, пароль, токен), авторизація «що тобі дозволено?» (перевірка прав: ролі, дозволи). Спочатку автентифікація, потім авторизація. У роботі це `JwtAuthGuard` (автентифікація; відсутній чи невалідний токен: `401`) та `RolesGuard` (авторизація; недостатньо прав: `403`).

**5. Роль `PassportStrategy` і коли викликається `validate()`?**
Стратегія описує, як витягти й перевірити облікові дані (`JwtStrategy`: де шукати токен, яким секретом перевіряти підпис, чи враховувати термін дії). `validate(payload)` викликається `AuthGuard('jwt')` під час виконання гарда, до виконання контролера та **після** того, як passport-jwt уже перевірив підпис і термін дії токена. Поверненне значення записується в `req.user`.

**6. Чому `localStorage` небезпечний і що дає `HttpOnly`?**
Будь-який JavaScript на сторінці має доступ до `localStorage`, тому при XSS-атаці (вставленому шкідливому скрипті, скомпрометованій сторонній бібліотеці) токен можна вкрасти. Cookie з прапорцем `HttpOnly` недоступна з JavaScript (`document.cookie` її не бачить): браузер сам додає її до запитів. Разом із `SameSite=Strict` (не надсилається з чужих сайтів, захист від CSRF) та `Secure` (лише HTTPS) це суттєво ускладнює викрадення refresh-токена.

**7. Як працює RBAC через `@SetMetadata()` і `Reflector`?**
Декоратор `@Roles(...)` викликає `SetMetadata('roles', [...])` і записує дозволені ролі в метадані обробника або класу. `RolesGuard` отримує `Reflector` і викликає `getAllAndOverride('roles', [handler, class])`: так читаються метадані спочатку з методу, потім з класу (метод має пріоритет). Якщо метаданих немає, доступ вільний. Інакше порівнюється `req.user.role` із дозволеним списком, а при невідповідності кидається `ForbiddenException`.

**8. Навіщо два токени і чому access-токен має бути коротким?**
Access-токен самодостатній і перевіряється без звернення до БД, тому його не можна «відкликати» до закінчення терміну. Якщо він живе 15 хвилин, то викрадений токен дає зловмиснику обмежене вікно. Щоб користувач не вводив пароль кожні 15 хвилин, є довгоживучий refresh-токен: він зберігається безпечніше (`HttpOnly` cookie), використовується лише на одному маршруті (`/auth/refresh`) і може бути відкликаний (його хеш у БД можна скинути).

**9. Як працює ротація refresh-токенів і чому їх хешують?**
При кожному `/auth/refresh` видається **нова** пара токенів, а хеш у БД замінюється новим, тож попередній refresh-токен перестає бути чинним (одноразовий). Якщо старий токен надійде знову, це ознака крадіжки або повтору, і сесію завершують повністю. Хешування потрібне, щоб при витоку бази зловмисник не отримав працюючі токени: у БД лежить лише хеш, а підробити за ним токен неможливо. Через обмеження bcrypt у 72 байти токен спершу хешується SHA-256, потім bcrypt (див. розділ 3.1).

## 6. Інструкція із запуску та перевірки

Потрібні Node.js 18+ та Docker.

```bash
cd Lab-09
docker compose up -d     # PostgreSQL
npm install
npm run start:dev        # сервер на http://localhost:3000
```

Для тестування відкрити `requests.http` у VS Code (REST Client) і натискати `Send Request` **по черзі зверху вниз** (токени й id підставляються з попередніх відповідей).

Змінні середовища (необов'язкові для розробки, обов'язкові для production):

| Змінна | Призначення |
|---|---|
| `JWT_ACCESS_SECRET` | секрет підпису access-токена |
| `JWT_REFRESH_SECRET` | секрет підпису refresh-токена |
| `NODE_ENV=production` | вмикає `Secure` для cookie, вимикає службові акаунти та секрети за замовчуванням |

Службові акаунти для розробки: `admin@pharmacy.local` / `Admin12345` (ADMIN), `pharmacist@pharmacy.local` / `Pharma12345` (PHARMACIST).

## 7. Висновок

У роботі каталог онлайн-аптеки доповнено підсистемою безпеки. Паролі хешуються bcrypt, автентифікація виконується через JWT та Passport, а глобальний `JwtAuthGuard` з маркером `@Public()` закриває всі маршрути, окрім публічних. Рольовий доступ (`PATIENT`, `PHARMACIST`, `ADMIN`) реалізовано через `@Roles()` та `RolesGuard`: мутації каталогу доступні лише персоналу, а рецептурні ліки приховано від гостей і пацієнтів. Сесії побудовано на подвійних токенах: короткоживучий access-токен у відповіді та refresh-токен у `HttpOnly`-cookie, з ротацією, виявленням повторного використання та завершенням сесії при виході. Усі сценарії перевірено на реальній базі PostgreSQL.

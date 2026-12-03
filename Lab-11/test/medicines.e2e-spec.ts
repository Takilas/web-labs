import { describe, it, expect } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp, setupSwagger } from '../src/app.setup.js';

describe('Medicines API (e2e)', () => {
  let app: INestApplication;
  let token: string;

  const validBody = {
    title: 'Цитрамон',
    price: 45,
    dosageMg: 240,
    isPrescriptionRequired: false,
    expirationDate: '2028-09-01',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    setupSwagger(app);
    await app.init();

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@store.local', password: 'admin12345' })
      .expect(200);
    token = login.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /medicines з валідними даними та токеном -> 201 Created зі структурою відповіді', async () => {
    const res = await request(app.getHttpServer())
      .post('/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send(validBody)
      .expect(201);

    expect(res.body).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        title: 'Цитрамон',
        dosageMg: 240,
      }),
    );
  });

  it("POST /medicines з від'ємною ціною та порожньою назвою -> 400 з масивом повідомлень", async () => {
    const res = await request(app.getHttpServer())
      .post('/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validBody, title: '', price: -10 })
      .expect(400);

    expect(Array.isArray(res.body.message)).toBe(true);
    expect(res.body.message.length).toBeGreaterThanOrEqual(2);
    expect(res.body.message.join(' ')).toMatch(/price|title/);
  });

  it('POST /medicines з простроченою датою -> 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/medicines')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validBody, expirationDate: '2020-01-01' })
      .expect(400);

    expect(res.body.message.join(' ')).toMatch(/expirationDate/);
  });

  it('POST /medicines без токена -> 401 Unauthorized', async () => {
    await request(app.getHttpServer())
      .post('/medicines')
      .send(validBody)
      .expect(401);
  });

  it('POST /medicines з недійсним токеном -> 401 Unauthorized', async () => {
    await request(app.getHttpServer())
      .post('/medicines')
      .set('Authorization', 'Bearer invalid.token.value')
      .send(validBody)
      .expect(401);
  });

  it('DELETE /medicines/:id без токена -> 401 Unauthorized', async () => {
    await request(app.getHttpServer())
      .delete('/medicines/00000000-0000-0000-0000-000000000000')
      .expect(401);
  });

  it('POST /auth/login з невірним паролем -> 401', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@store.local', password: 'wrong-password' })
      .expect(401);
  });

  it('GET /api/docs-json віддає специфікацію OpenAPI з маршрутом /medicines', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.paths).toHaveProperty('/medicines');
    expect(res.body.components.securitySchemes).toHaveProperty('bearer');
  });
});

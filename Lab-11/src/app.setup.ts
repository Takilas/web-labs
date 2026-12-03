import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Глобальний валідаційний конвеєр: відкидає зайві поля та повертає 400 з масивом повідомлень. */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
}

/** OpenAPI-документація: UI на /api/docs, JSON-специфікація на /api/docs-json. */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Онлайн-аптека · E-Commerce Platform API')
    .setDescription(
      'Технічна документація REST API онлайн-магазину (варіант 5 — фармацевтичний каталог)',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
}

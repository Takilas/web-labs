import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ManufacturersModule } from './manufacturers/manufacturers.module.js';
import { MedicinesModule } from './medicines/medicines.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PrescriptionsModule } from './prescriptions/prescriptions.module.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'ecommerce_db',
      autoLoadEntities: true,
      synchronize: false, // схему керуємо міграціями, synchronize вимкнено
    }),
    ManufacturersModule,
    MedicinesModule,
    NotificationsModule,
    PrescriptionsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { MedicinesModule } from './medicines/medicines.module';
import { OrdersModule } from './orders/orders.module';
import { SharedModule } from './shared/shared.module';

@Module({
  imports: [MedicinesModule, SharedModule, OrdersModule],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MedicineEntity } from '../medicines/entities/medicine.entity.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PrescriptionEntity } from './entities/prescription.entity.js';
import { PrescriptionsController } from './prescriptions.controller.js';
import { PrescriptionsService } from './prescriptions.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([PrescriptionEntity, MedicineEntity]),
    NotificationsModule,
  ],
  controllers: [PrescriptionsController],
  providers: [PrescriptionsService],
})
export class PrescriptionsModule {}

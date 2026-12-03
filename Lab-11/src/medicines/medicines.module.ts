import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActiveSubstanceEntity } from '../active-substances/entities/active-substance.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { ManufacturerEntity } from '../manufacturers/entities/manufacturer.entity.js';
import { StorageConditionEntity } from '../storage-conditions/entities/storage-condition.entity.js';
import { MedicineEntity } from './entities/medicine.entity.js';
import { MedicinesController } from './medicines.controller.js';
import { MedicinesService } from './medicines.service.js';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      MedicineEntity,
      ManufacturerEntity,
      ActiveSubstanceEntity,
      StorageConditionEntity,
    ]),
  ],
  controllers: [MedicinesController],
  providers: [MedicinesService],
})
export class MedicinesModule {}

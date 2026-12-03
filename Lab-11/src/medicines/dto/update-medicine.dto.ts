import { PartialType } from '@nestjs/swagger';
import { CreateMedicineDto } from './create-medicine.dto.js';

/** DTO часткового оновлення: усі поля створення стають необов'язковими (валідація та Swagger успадковуються). */
export class UpdateMedicineDto extends PartialType(CreateMedicineDto) {}

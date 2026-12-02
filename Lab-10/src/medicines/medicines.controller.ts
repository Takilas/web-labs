import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CreateMedicineDto } from './dto/create-medicine.dto.js';
import { UpdateMedicineDto } from './dto/update-medicine.dto.js';
import { MedicinesService } from './medicines.service.js';

@Controller('medicines')
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  /** Фільтр за зв'язаною M:N сутністю: GET /medicines?substance=Парацетамол */
  @Get()
  findAll(@Query('substance') substance?: string) {
    if (substance === undefined || substance.trim() === '') {
      throw new BadRequestException(
        'Вкажіть параметр substance (id або назва діючої речовини)',
      );
    }
    return this.medicinesService.findBySubstance(substance.trim());
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.medicinesService.findOne(id);
  }

  /** Повний агрегат: 1:1, 1:M та M:N за один запит. */
  @Get(':id/aggregate')
  findAggregate(@Param('id') id: string) {
    return this.medicinesService.findAggregate(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateMedicineDto) {
    return this.medicinesService.create(dto);
  }

  /** Створення в межах однієї транзакції. ?simulateFailure=true імітує збій (rollback). */
  @Post('transactional')
  @HttpCode(HttpStatus.CREATED)
  createTransactional(
    @Body() dto: CreateMedicineDto,
    @Query('simulateFailure') simulateFailure?: string,
  ) {
    return this.medicinesService.createTransactional(
      dto,
      simulateFailure === 'true',
    );
  }

  /** Повне оновлення базової сутності з зв'язками в одній транзакції. */
  @Put(':id/full')
  updateFull(
    @Param('id') id: string,
    @Body() dto: CreateMedicineDto,
    @Query('simulateFailure') simulateFailure?: string,
  ) {
    return this.medicinesService.updateFull(
      id,
      dto,
      simulateFailure === 'true',
    );
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateMedicineDto) {
    return this.medicinesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.medicinesService.remove(id);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { MedicineEntity } from './entities/medicine.entity';
import { MedicinesService, PaginatedResult } from './medicines.service';

@Controller('medicines')
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  @Get()
  @Header('X-API-Version', '1.0')
  @Header('X-Service-Status', 'operational')
  findAll(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResult<MedicineEntity>> {
    return this.medicinesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<MedicineEntity> {
    return this.medicinesService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createDto: CreateMedicineDto): Promise<MedicineEntity> {
    return this.medicinesService.create(createDto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateMedicineDto,
  ): Promise<MedicineEntity> {
    return this.medicinesService.update(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.medicinesService.remove(id);
  }

  @Patch(':id/restore')
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    await this.medicinesService.restore(id);
    return { message: 'Сутність успішно відновлена' };
  }
}

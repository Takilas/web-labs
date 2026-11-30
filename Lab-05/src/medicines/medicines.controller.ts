import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequestIdService } from '../shared/request-id/request-id.service';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { MedicineEntity } from './medicine.entity';
import { MedicinesService } from './medicines.service';

@Controller('medicines')
export class MedicinesController {
  private readonly logger = new Logger(MedicinesController.name);

  constructor(
    private readonly medicinesService: MedicinesService,
    private readonly requestId: RequestIdService, // REQUEST scope -> контролер теж request-scoped
  ) {}

  @Get()
  @Header('X-API-Version', '1.0')
  @Header('X-Service-Status', 'operational')
  findAll(
    @Query('search') search?: string,
    @Query('limit') limit?: string,
  ): MedicineEntity[] {
    this.logger.log(`[req #${this.requestId.id}] GET /medicines`);
    return this.medicinesService.findAll(search, limit);
  }

  @Get(':id')
  findOne(@Param('id') id: string): MedicineEntity {
    return this.medicinesService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createDto: CreateMedicineDto): MedicineEntity {
    this.logger.log(`[req #${this.requestId.id}] POST /medicines`);
    return this.medicinesService.create(createDto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateMedicineDto,
  ): MedicineEntity {
    return this.medicinesService.update(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string): void {
    this.medicinesService.remove(id);
  }
}

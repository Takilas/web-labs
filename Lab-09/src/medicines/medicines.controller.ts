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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../users/enums/role.enum';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { MedicineEntity } from './entities/medicine.entity';
import { MedicinesService, PaginatedResult } from './medicines.service';

// Зміна каталогу доступна лише персоналу аптеки
const STAFF = [Role.Pharmacist, Role.Admin];

@Controller('medicines')
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  @Public()
  @Get()
  @Header('X-API-Version', '1.0')
  @Header('X-Service-Status', 'operational')
  findAll(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user?: AuthUser,
  ): Promise<PaginatedResult<MedicineEntity>> {
    return this.medicinesService.findAll(query, user);
  }

  @Public()
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: AuthUser,
  ): Promise<MedicineEntity> {
    return this.medicinesService.findOneFor(id, user);
  }

  @Roles(...STAFF)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() createDto: CreateMedicineDto): Promise<MedicineEntity> {
    return this.medicinesService.create(createDto);
  }

  @Roles(...STAFF)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateMedicineDto,
  ): Promise<MedicineEntity> {
    return this.medicinesService.update(id, updateDto);
  }

  @Roles(...STAFF)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.medicinesService.remove(id);
  }

  @Roles(...STAFF)
  @Patch(':id/restore')
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    await this.medicinesService.restore(id);
    return { message: 'Сутність успішно відновлена' };
  }
}

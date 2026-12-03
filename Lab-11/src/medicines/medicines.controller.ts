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
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateMedicineDto } from './dto/create-medicine.dto.js';
import { UpdateMedicineDto } from './dto/update-medicine.dto.js';
import { MedicinesService } from './medicines.service.js';

@ApiTags('Фармацевтичний каталог')
@Controller('medicines')
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  @Get()
  @ApiOperation({ summary: 'Пошук ліків за діючою речовиною (id або назва)' })
  @ApiQuery({
    name: 'substance',
    required: true,
    description: 'ID або назва діючої речовини',
    example: 'Парацетамол',
  })
  @ApiResponse({
    status: 200,
    description: 'Список знайдених лікарських засобів',
  })
  @ApiBadRequestResponse({ description: 'Не передано параметр substance' })
  findAll(@Query('substance') substance?: string) {
    if (substance === undefined || substance.trim() === '') {
      throw new BadRequestException(
        'Вкажіть параметр substance (id або назва діючої речовини)',
      );
    }
    return this.medicinesService.findBySubstance(substance.trim());
  }

  @Get(':id')
  @ApiOperation({
    summary: "Отримати лікарський засіб за ID з пов'язаними даними",
  })
  @ApiResponse({ status: 200, description: 'Лікарський засіб знайдено' })
  @ApiNotFoundResponse({
    description: 'Лікарський засіб з таким ID не знайдено',
  })
  findOne(@Param('id') id: string) {
    return this.medicinesService.findOne(id);
  }

  @Get(':id/aggregate')
  @ApiOperation({
    summary: 'Повний агрегат: виробник, діючі речовини та умови зберігання',
  })
  @ApiResponse({ status: 200, description: 'Агрегат знайдено' })
  @ApiNotFoundResponse({ description: 'Лікарський засіб не знайдено' })
  findAggregate(@Param('id') id: string) {
    return this.medicinesService.findAggregate(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Створити лікарський засіб (лише адміністратор)' })
  @ApiResponse({
    status: 201,
    description: 'Лікарський засіб успішно створено',
  })
  @ApiBadRequestResponse({
    description:
      "Некоректні дані: від'ємна ціна, порожня назва, прострочена дата тощо",
  })
  @ApiUnauthorizedResponse({
    description: 'Відсутній або недійсний Bearer-токен',
  })
  create(@Body() dto: CreateMedicineDto) {
    return this.medicinesService.create(dto);
  }

  @Post('transactional')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Створити лікарський засіб з зв'язками в одній транзакції",
  })
  @ApiQuery({
    name: 'simulateFailure',
    required: false,
    description: 'true імітує збій і відкат транзакції',
  })
  @ApiResponse({ status: 201, description: 'Створено в транзакції' })
  @ApiBadRequestResponse({
    description: 'Некоректні дані або імітований збій (відкат)',
  })
  @ApiUnauthorizedResponse({
    description: 'Відсутній або недійсний Bearer-токен',
  })
  createTransactional(
    @Body() dto: CreateMedicineDto,
    @Query('simulateFailure') simulateFailure?: string,
  ) {
    return this.medicinesService.createTransactional(
      dto,
      simulateFailure === 'true',
    );
  }

  @Put(':id/full')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Повне оновлення лікарського засобу з зв'язками в транзакції",
  })
  @ApiResponse({ status: 200, description: 'Оновлено' })
  @ApiBadRequestResponse({ description: 'Некоректні дані' })
  @ApiNotFoundResponse({ description: 'Лікарський засіб не знайдено' })
  @ApiUnauthorizedResponse({
    description: 'Відсутній або недійсний Bearer-токен',
  })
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
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Часткове оновлення лікарського засобу' })
  @ApiResponse({ status: 200, description: 'Оновлено' })
  @ApiBadRequestResponse({ description: 'Некоректні дані' })
  @ApiNotFoundResponse({ description: 'Лікарський засіб не знайдено' })
  @ApiUnauthorizedResponse({
    description: 'Відсутній або недійсний Bearer-токен',
  })
  @ApiForbiddenResponse({ description: 'Недостатньо прав' })
  update(@Param('id') id: string, @Body() dto: UpdateMedicineDto) {
    return this.medicinesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Видалити лікарський засіб (лише адміністратор)' })
  @ApiResponse({ status: 204, description: 'Видалено, тіло відповіді порожнє' })
  @ApiNotFoundResponse({ description: 'Лікарський засіб не знайдено' })
  @ApiUnauthorizedResponse({
    description: 'Відсутній або недійсний Bearer-токен',
  })
  remove(@Param('id') id: string) {
    return this.medicinesService.remove(id);
  }
}

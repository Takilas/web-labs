import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderEntity } from './order.entity';
import { OrdersService } from './orders.service';

// Усі маршрути закриті глобальним JwtAuthGuard: замовлення оформлює лише авторизований користувач
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthUser): Promise<OrderEntity> {
    return this.ordersService.createOrder(dto, user);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser): OrderEntity[] {
    return this.ordersService.findAll(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser): OrderEntity {
    return this.ordersService.findOne(id, user);
  }
}

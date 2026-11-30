import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
} from '@nestjs/common';
import { RequestIdService } from '../shared/request-id/request-id.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderEntity } from './order.entity';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  private readonly logger = new Logger(OrdersController.name);

  constructor(
    private readonly ordersService: OrdersService,
    private readonly requestId: RequestIdService, // REQUEST scope
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateOrderDto): OrderEntity {
    this.logger.log(`[req #${this.requestId.id}] POST /orders`);
    return this.ordersService.createOrder(dto);
  }

  @Get()
  findAll(): OrderEntity[] {
    this.logger.log(`[req #${this.requestId.id}] GET /orders`);
    return this.ordersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): OrderEntity {
    return this.ordersService.findOne(id);
  }
}

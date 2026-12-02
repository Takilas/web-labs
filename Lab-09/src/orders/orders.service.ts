import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { isStaff } from '../users/enums/role.enum';
import { MedicinesService } from '../medicines/medicines.service';
import { STORE_CONFIG } from '../shared/config/app-config.provider';
import type { StoreConfig } from '../shared/config/app-config.provider';
import { FEE_CALCULATOR } from '../shared/config/fee-calculator.provider';
import type { FeeCalculator } from '../shared/config/fee-calculator.provider';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderEntity } from './order.entity';

const round2 = (n: number): number => Math.round(n * 100) / 100;

@Injectable()
export class OrdersService implements OnModuleInit {
  private readonly logger = new Logger(OrdersService.name);
  private readonly orders: OrderEntity[] = [];

  constructor(
    private readonly medicinesService: MedicinesService, // з MedicinesModule
    @Inject(STORE_CONFIG) private readonly config: StoreConfig, // useValue
    @Inject(FEE_CALCULATOR) private readonly feeCalculator: FeeCalculator, // useFactory
  ) {}

  onModuleInit(): void {
    this.logger.log('Сервіс замовлень успішно підключено до білінгу та каталогу.');
  }

  async createOrder(dto: CreateOrderDto, user: AuthUser): Promise<OrderEntity> {
    // 404, якщо товару немає або користувач не має права його бачити (рецептурні ліки)
    const product = await this.medicinesService.findOneFor(dto.productId, user);

    const subtotal = round2(product.price * dto.quantity);
    const taxAmount = this.feeCalculator.calculateTax(subtotal);

    const order: OrderEntity = {
      orderId: `ord-${randomUUID()}`,
      productId: product.id,
      productTitle: product.title,
      productSlug: product.slug,
      customerEmail: user.email, // з токена, а не з тіла запиту
      unitPrice: product.price,
      quantity: dto.quantity,
      subtotal,
      taxAmount,
      total: round2(subtotal + taxAmount),
      currency: this.config.defaultCurrency,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
    this.orders.push(order);
    return order;
  }

  /** Персонал бачить усі замовлення, пацієнт лише свої. */
  findAll(user: AuthUser): OrderEntity[] {
    return isStaff(user.role)
      ? this.orders
      : this.orders.filter((o) => o.customerEmail === user.email);
  }

  findOne(orderId: string, user: AuthUser): OrderEntity {
    const order = this.orders.find((o) => o.orderId === orderId);
    if (!order || (!isStaff(user.role) && order.customerEmail !== user.email)) {
      throw new NotFoundException(`Замовлення ${orderId} не знайдено`);
    }
    return order;
  }
}

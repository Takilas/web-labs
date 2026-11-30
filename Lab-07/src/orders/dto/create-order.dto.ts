import { IsEmail, IsInt, IsPositive, IsUUID } from 'class-validator';

export class CreateOrderDto {
  @IsUUID() // id ліків — UUID
  readonly productId: string;

  @IsInt()
  @IsPositive()
  readonly quantity: number;

  @IsEmail()
  readonly customerEmail: string;
}

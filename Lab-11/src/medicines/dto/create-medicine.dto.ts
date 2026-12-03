import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsFutureDate } from '../../common/validators/is-future-date.decorator.js';

/** Посилання на діючу речовину: id існуючої або назва нової. */
export class ActiveSubstanceRefDto {
  @ApiPropertyOptional({
    description: 'ID існуючої діючої речовини',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  readonly id?: string;

  @ApiPropertyOptional({
    description: 'Назва нової діючої речовини',
    example: 'Парацетамол',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  readonly name?: string;
}

/** Умови зберігання (зв'язок 1:1). */
export class StorageConditionDto {
  @ApiProperty({
    description: 'Мінімальна температура зберігання, °C',
    example: 5,
    minimum: -50,
    maximum: 60,
  })
  @IsInt()
  @Min(-50)
  @Max(60)
  readonly temperatureMinC: number;

  @ApiProperty({
    description: 'Максимальна температура зберігання, °C',
    example: 25,
    minimum: -50,
    maximum: 60,
  })
  @IsInt()
  @Min(-50)
  @Max(60)
  readonly temperatureMaxC: number;

  @ApiPropertyOptional({
    description: 'Захист від світла',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  readonly lightProtected?: boolean;
}

/** DTO створення лікарського засобу. */
export class CreateMedicineDto {
  @ApiProperty({
    description: 'Назва лікарського засобу',
    example: 'Парацетамол 500 мг',
    maxLength: 150,
  })
  @IsString()
  @IsNotEmpty({ message: 'title не може бути порожнім' })
  @MaxLength(150)
  readonly title: string;

  @ApiProperty({
    description: "Ціна в грн (не може бути від'ємною)",
    example: 85,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: "price не може бути від'ємною" })
  readonly price: number;

  @ApiProperty({
    description: 'Дозування в міліграмах (додатне ціле число)',
    example: 500,
    minimum: 1,
  })
  @IsInt({ message: 'dosageMg має бути цілим числом' })
  @IsPositive({ message: 'dosageMg має бути додатним' })
  readonly dosageMg: number;

  @ApiProperty({
    description: 'Чи потрібен рецепт для відпуску',
    example: false,
  })
  @IsBoolean()
  readonly isPrescriptionRequired: boolean;

  @ApiProperty({
    description: 'Термін придатності YYYY-MM-DD (не може бути простроченим)',
    example: '2028-05-31',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'expirationDate має бути у форматі YYYY-MM-DD',
  })
  @IsFutureDate()
  readonly expirationDate: string;

  @ApiPropertyOptional({
    description: "ID фармацевтичної компанії (зв'язок M:1)",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  readonly manufacturerId?: string;

  @ApiPropertyOptional({
    type: () => [ActiveSubstanceRefDto],
    description: "Діючі речовини (зв'язок M:N)",
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ActiveSubstanceRefDto)
  readonly activeSubstances?: ActiveSubstanceRefDto[];

  @ApiPropertyOptional({
    type: () => StorageConditionDto,
    description: "Умови зберігання (зв'язок 1:1)",
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => StorageConditionDto)
  readonly storageCondition?: StorageConditionDto;
}

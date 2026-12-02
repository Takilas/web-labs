import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
} from 'class-validator';

export class UpdateMedicineDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  readonly title?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  readonly price?: number;

  @IsOptional()
  @IsInt()
  @IsPositive()
  readonly dosageMg?: number;

  @IsOptional()
  @IsBoolean()
  readonly isPrescriptionRequired?: boolean;

  @IsOptional()
  @IsDateString()
  readonly expirationDate?: string;
}

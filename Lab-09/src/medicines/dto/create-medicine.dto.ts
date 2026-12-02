import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  Max,
  MaxLength,
} from 'class-validator';

export class CreateMedicineDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150) // varchar(150)
  readonly title: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99) // decimal(10,2)
  readonly price: number;

  @IsInt() // integer у БД
  @IsPositive()
  readonly dosageMg: number;

  @IsBoolean()
  readonly isPrescriptionRequired: boolean;

  @IsDateString()
  readonly expirationDate: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'Email адміністратора',
    example: 'admin@store.local',
  })
  @IsEmail({}, { message: 'Некоректний email' })
  readonly email: string;

  @ApiProperty({
    description: 'Пароль адміністратора',
    example: 'admin12345',
    minLength: 6,
  })
  @IsString()
  @MinLength(6)
  readonly password: string;
}

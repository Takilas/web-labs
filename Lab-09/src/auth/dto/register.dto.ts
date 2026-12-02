import { IsEmail, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  @MaxLength(255)
  readonly email: string;

  @MinLength(6, { message: 'password має містити щонайменше 6 символів' })
  @MaxLength(72, { message: 'password має містити не більше 72 символів (обмеження bcrypt)' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password має містити і літери, і цифри',
  })
  readonly password: string;
}

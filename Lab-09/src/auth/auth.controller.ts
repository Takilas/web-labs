import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { PublicUser, UsersService } from '../users/users.service';
import {
  REFRESH_COOKIE,
  REFRESH_COOKIE_MAX_AGE_MS,
  REFRESH_COOKIE_PATH,
} from './auth.constants';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const cookieOptions = (): CookieOptions => ({
  httpOnly: true, // недоступна з JavaScript (захист від XSS)
  secure: process.env.NODE_ENV === 'production', // лише HTTPS у production
  sameSite: 'strict', // не надсилається з чужих сайтів (захист від CSRF)
  path: REFRESH_COOKIE_PATH, // браузер шле cookie лише на /auth/*
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() dto: RegisterDto): Promise<PublicUser> {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string }> {
    const { accessToken, refreshToken } = await this.authService.login(dto);
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...cookieOptions(),
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
    return { accessToken };
  }

  // @Public: access-токен на момент оновлення вже може бути простроченим
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string }> {
    const cookies = req.cookies as Record<string, string> | undefined;
    const { accessToken, refreshToken } = await this.authService.refresh(
      cookies?.[REFRESH_COOKIE],
    );
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...cookieOptions(),
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    });
    return { accessToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    await this.authService.logout(userId);
    // path має збігатися з тим, з яким cookie встановлювали, інакше браузер її не видалить
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    return { message: 'Вихід виконано' };
  }

  @Get('me')
  async me(@CurrentUser('id') userId: string): Promise<PublicUser> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }
    return this.usersService.toPublic(user);
  }
}

import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'node:crypto';
import { PublicUser, SALT_ROUNDS, UsersService } from '../users/users.service';
import { UserEntity } from '../users/entities/user.entity';
import {
  ACCESS_TOKEN_TTL,
  getAccessSecret,
  getRefreshSecret,
  REFRESH_TOKEN_TTL,
} from './auth.constants';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// Хеш-пустушка: логін неіснуючого email займає стільки ж часу, що й справжній,
// тому за часом відповіді не можна дізнатися, чи зареєстрований email.
const DUMMY_HASH = bcrypt.hashSync('dummy-password', SALT_ROUNDS);

/**
 * bcrypt обробляє лише перші 72 байти вхідних даних. Початок будь-якого JWT
 * (заголовок + початок payload) у різних токенів одного користувача однаковий,
 * тож хешувати токен напряму не можна: старий токен проходив би bcrypt.compare
 * з хешем нового. Тому спершу беремо SHA-256 (64 hex-символи), потім bcrypt.
 */
const digest = (token: string): string => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<PublicUser> {
    const email = dto.email.toLowerCase();
    if (await this.usersService.findByEmail(email)) {
      throw new ConflictException('Користувач з таким email вже існує');
    }
    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    // роль не приймається з тіла запиту: самореєстрація завжди дає PATIENT
    const user = await this.usersService.create(email, passwordHash);
    return this.usersService.toPublic(user);
  }

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = await this.usersService.findByEmail(dto.email.toLowerCase());
    const isMatch = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !isMatch) {
      throw new UnauthorizedException('Невірні облікові дані');
    }
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string | undefined): Promise<TokenPair> {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token відсутній');
    }

    let payload: { sub: string };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, { secret: getRefreshSecret() });
    } catch {
      throw new UnauthorizedException('Недійсний або прострочений refresh token');
    }

    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.hashedRefreshToken) {
      throw new UnauthorizedException('Сесію завершено, увійдіть знову');
    }

    const isMatch = await bcrypt.compare(digest(refreshToken), user.hashedRefreshToken);
    if (!isMatch) {
      // Токен підписаний правильно, але це не поточний: його вже ротували або
      // вкрали. На всяк випадок завершуємо сесію повністю.
      await this.usersService.setRefreshTokenHash(user.id, null);
      throw new UnauthorizedException('Refresh token вже використано, увійдіть знову');
    }

    return this.issueTokens(user); // ротація: нова пара + новий хеш у БД
  }

  async logout(userId: string): Promise<void> {
    await this.usersService.setRefreshTokenHash(userId, null);
  }

  private async issueTokens(user: UserEntity): Promise<TokenPair> {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: user.id, email: user.email, role: user.role },
        { secret: getAccessSecret(), expiresIn: ACCESS_TOKEN_TTL },
      ),
      this.jwtService.signAsync(
        { sub: user.id, jti: randomUUID() }, // jti гарантує унікальність навіть у межах однієї секунди
        { secret: getRefreshSecret(), expiresIn: REFRESH_TOKEN_TTL },
      ),
    ]);

    await this.usersService.setRefreshTokenHash(
      user.id,
      await bcrypt.hash(digest(refreshToken), SALT_ROUNDS),
    );
    return { accessToken, refreshToken };
  }
}

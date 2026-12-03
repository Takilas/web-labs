import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { timingSafeEqual } from 'node:crypto';

const safeEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
};

@Injectable()
export class AuthService {
  constructor(private readonly jwtService: JwtService) {}

  /** Облікові дані адміністратора беруться з середовища (ADMIN_EMAIL, ADMIN_PASSWORD). */
  async login(email: string, password: string) {
    const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@store.local';
    const adminPassword = process.env.ADMIN_PASSWORD ?? 'admin12345';
    const valid =
      safeEqual(email, adminEmail) && safeEqual(password, adminPassword);
    if (!valid) {
      throw new UnauthorizedException('Невірний email або пароль');
    }
    const accessToken = await this.jwtService.signAsync({
      sub: email,
      role: 'admin',
    });
    return { accessToken, tokenType: 'Bearer', expiresIn: 3600 };
  }
}

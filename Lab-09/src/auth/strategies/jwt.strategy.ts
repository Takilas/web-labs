import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '../../users/enums/role.enum';
import { getAccessSecret } from '../auth.constants';
import { AuthUser } from '../interfaces/auth-user.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getAccessSecret(),
    });
  }

  // Викликається ПІСЛЯ перевірки підпису й терміну дії; результат потрапляє в req.user
  validate(payload: { sub: string; email: string; role: Role }): AuthUser {
    return { id: payload.sub, email: payload.email, role: payload.role };
  }
}

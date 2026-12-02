import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      // Публічний маршрут доступний без токена. Але якщо валідний токен є,
      // користувач потрапляє в req.user (потрібно для видимості рецептурних ліків).
      try {
        await super.canActivate(context);
      } catch {
        /* анонімний запит */
      }
      return true;
    }
    return (await super.canActivate(context)) as boolean;
  }

  handleRequest<TUser>(err: unknown, user: TUser | false, info?: { name?: string }): TUser {
    if (err || !user) {
      throw err instanceof Error
        ? err
        : new UnauthorizedException(
            info?.name === 'TokenExpiredError'
              ? 'Термін дії токена минув'
              : 'Потрібна автентифікація',
          );
    }
    return user;
  }
}

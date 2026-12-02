import { Role } from '../../users/enums/role.enum';

/** Те, що JwtStrategy.validate() кладе в req.user */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

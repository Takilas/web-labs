import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity';
import { Role } from './enums/role.enum';

export const SALT_ROUNDS = 10;

export type PublicUser = Pick<UserEntity, 'id' | 'email' | 'role' | 'createdAt'>;

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
  ) {}

  /**
   * Реєстрація створює лише PATIENT, тому службові акаунти (ADMIN, PHARMACIST)
   * додаються окремо. Тільки для розробки: у production сід вимкнено.
   */
  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'production') return;

    const seeds = [
      {
        email: process.env.SEED_ADMIN_EMAIL ?? 'admin@pharmacy.local',
        password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345',
        role: Role.Admin,
      },
      {
        email: process.env.SEED_PHARMACIST_EMAIL ?? 'pharmacist@pharmacy.local',
        password: process.env.SEED_PHARMACIST_PASSWORD ?? 'Pharma12345',
        role: Role.Pharmacist,
      },
    ];

    for (const seed of seeds) {
      if (await this.findByEmail(seed.email)) continue;
      await this.create(seed.email, await bcrypt.hash(seed.password, SALT_ROUNDS), seed.role);
      this.logger.log(`Створено службовий акаунт ${seed.email} (${seed.role})`);
    }
  }

  findByEmail(email: string): Promise<UserEntity | null> {
    return this.usersRepo.findOneBy({ email });
  }

  findById(id: string): Promise<UserEntity | null> {
    return this.usersRepo.findOneBy({ id });
  }

  create(email: string, passwordHash: string, role: Role = Role.Patient): Promise<UserEntity> {
    return this.usersRepo.save(this.usersRepo.create({ email, passwordHash, role }));
  }

  async setRefreshTokenHash(id: string, hash: string | null): Promise<void> {
    await this.usersRepo.update(id, { hashedRefreshToken: hash });
  }

  /** Відповідь клієнту ніколи не містить passwordHash та hashedRefreshToken. */
  toPublic(user: UserEntity): PublicUser {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}

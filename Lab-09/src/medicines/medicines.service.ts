import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsOrder, ILike, Repository } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { SlugService } from '../shared/slug/slug.service';
import { isStaff } from '../users/enums/role.enum';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { MedicineEntity } from './entities/medicine.entity';

export interface PaginatedResult<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

@Injectable()
export class MedicinesService implements OnModuleInit {
  private readonly logger = new Logger(MedicinesService.name);

  constructor(
    @InjectRepository(MedicineEntity)
    private readonly medicineRepo: Repository<MedicineEntity>,
    private readonly slugService: SlugService,
  ) {}

  /** Початкові дані додаються лише в порожню таблицю (щоб не дублювати їх при кожному перезапуску). */
  async onModuleInit(): Promise<void> {
    const count = await this.medicineRepo.count({ withDeleted: true });
    if (count === 0) {
      await this.medicineRepo.save([
        this.medicineRepo.create({
          title: 'Парацетамол',
          slug: this.slugService.generateSlug('Парацетамол'),
          price: 85,
          dosageMg: 500,
          isPrescriptionRequired: false,
          expirationDate: '2028-05-31',
        }),
        this.medicineRepo.create({
          title: 'Амоксицилін',
          slug: this.slugService.generateSlug('Амоксицилін'),
          price: 190,
          dosageMg: 250,
          isPrescriptionRequired: true,
          expirationDate: '2027-11-30',
        }),
      ]);
      this.logger.log(
        'Ініціалізація модуля завершена. Завантажено початкові тестові дані.',
      );
    } else {
      this.logger.log(`Ініціалізація модуля завершена. У БД вже є записів: ${count}.`);
    }
  }

  /** Рецептурні ліки бачить лише персонал (PHARMACIST, ADMIN); гості та PATIENT: тільки безрецептурні. */
  canViewPrescription(user?: AuthUser): boolean {
    return isStaff(user?.role);
  }

  async findAll(
    query: PaginationQueryDto,
    user?: AuthUser,
  ): Promise<PaginatedResult<MedicineEntity>> {
    const { page, limit, search, sortBy, order } = query;

    // екрануємо спецсимволи LIKE (%, _, \), щоб пошук був буквальним
    const needle = search?.replace(/[\\%_]/g, '\\$&');
    const orderBy: FindOptionsOrder<MedicineEntity> = { [sortBy]: order, id: 'ASC' };

    const [data, total] = await this.medicineRepo.findAndCount({
      where: {
        ...(needle ? { title: ILike(`%${needle}%`) } : {}),
        ...(this.canViewPrescription(user) ? {} : { isPrescriptionRequired: false }),
      },
      order: orderBy, // id як другий ключ робить порядок сторінок стабільним
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<MedicineEntity> {
    const medicine = await this.medicineRepo.findOneBy({ id });
    if (!medicine) {
      throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
    }
    return medicine;
  }

  /** Як findOne, але приховує рецептурні ліки від тих, хто не має права їх бачити (404, а не 403: наявність не розкриваємо). */
  async findOneFor(id: string, user?: AuthUser): Promise<MedicineEntity> {
    const medicine = await this.findOne(id);
    if (medicine.isPrescriptionRequired && !this.canViewPrescription(user)) {
      throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
    }
    return medicine;
  }

  async create(dto: CreateMedicineDto): Promise<MedicineEntity> {
    const medicine = this.medicineRepo.create({
      ...dto,
      slug: this.slugService.generateSlug(dto.title),
    });
    return this.medicineRepo.save(medicine);
  }

  async update(id: string, dto: UpdateMedicineDto): Promise<MedicineEntity> {
    const medicine = await this.findOne(id);
    const changes = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    Object.assign(medicine, changes);
    if (dto.title !== undefined) {
      medicine.slug = this.slugService.generateSlug(dto.title);
    }
    return this.medicineRepo.save(medicine);
  }

  /** М'яке видалення: рядок лишається в таблиці, у deletedAt записується час. */
  async remove(id: string): Promise<void> {
    await this.findOne(id); // 404, якщо немає (або вже видалено)
    await this.medicineRepo.softDelete(id);
  }

  async restore(id: string): Promise<void> {
    const medicine = await this.medicineRepo.findOne({
      where: { id },
      withDeleted: true, // звичайний пошук не бачить видалені записи
    });
    if (!medicine) {
      throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
    }
    if (medicine.deletedAt === null) {
      throw new ConflictException(`Сутність з ID ${id} не була видалена`);
    }
    await this.medicineRepo.restore(id);
  }
}

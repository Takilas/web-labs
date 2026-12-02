import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ActiveSubstanceEntity } from '../active-substances/entities/active-substance.entity.js';
import { ManufacturerEntity } from '../manufacturers/entities/manufacturer.entity.js';
import { StorageConditionEntity } from '../storage-conditions/entities/storage-condition.entity.js';
import {
  ActiveSubstanceRefDto,
  CreateMedicineDto,
  StorageConditionDto,
} from './dto/create-medicine.dto.js';
import { UpdateMedicineDto } from './dto/update-medicine.dto.js';
import { MedicineEntity } from './entities/medicine.entity.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class MedicinesService {
  constructor(
    @InjectRepository(MedicineEntity)
    private readonly medicinesRepo: Repository<MedicineEntity>,
    private readonly dataSource: DataSource,
  ) {}

  /** Вибірка за id із завантаженням пов'язаних об'єктів (relations). */
  async findOne(id: string): Promise<MedicineEntity> {
    const medicine = await this.medicinesRepo.findOne({
      where: { id },
      relations: {
        manufacturer: true,
        activeSubstances: true,
        storageCondition: true,
      },
    });
    if (medicine === null) {
      throw new NotFoundException(`Лікарський засіб з ID ${id} не знайдено`);
    }
    return medicine;
  }

  /**
   * Повний агрегат: за один запит QueryBuilder підвантажує всі три типи зв'язків
   * (M:1 виробник, M:N діючі речовини, 1:1 умови зберігання).
   */
  async findAggregate(id: string): Promise<MedicineEntity> {
    const medicine = await this.medicinesRepo
      .createQueryBuilder('medicine')
      .leftJoinAndSelect('medicine.manufacturer', 'manufacturer')
      .leftJoinAndSelect('medicine.activeSubstances', 'substance')
      .leftJoinAndSelect('medicine.storageCondition', 'storage')
      .where('medicine.id = :id', { id })
      .getOne();
    if (medicine === null) {
      throw new NotFoundException(`Лікарський засіб з ID ${id} не знайдено`);
    }
    return medicine;
  }

  /**
   * Фільтрація за зв'язаною M:N сутністю (діюча речовина за id або назвою).
   * innerJoin відбирає ліки, leftJoinAndSelect повертає повний список речовин.
   * innerJoinAndSelect обрізав би вкладений список до знайденої речовини.
   */
  findBySubstance(substance: string): Promise<MedicineEntity[]> {
    const qb = this.medicinesRepo
      .createQueryBuilder('medicine')
      .leftJoinAndSelect('medicine.manufacturer', 'manufacturer')
      .leftJoinAndSelect('medicine.activeSubstances', 'substance')
      .innerJoin('medicine.activeSubstances', 'filter');

    if (UUID_RE.test(substance)) {
      qb.where('filter.id = :substance', { substance });
    } else {
      qb.where('LOWER(filter.name) = LOWER(:substance)', { substance });
    }
    return qb.orderBy('medicine.title', 'ASC').getMany();
  }

  /** Простe створення (без транзакції), cascade зберігає нові речовини. */
  async create(dto: CreateMedicineDto): Promise<MedicineEntity> {
    return this.dataSource.transaction((manager) =>
      this.persistMedicine(manager, dto),
    );
  }

  /**
   * Створення базової сутності разом з 1:1 та M:N у ОДНІЙ транзакції.
   * simulateFailure — імітація збою ПІСЛЯ збереження частини даних: транзакція відкочується.
   */
  createTransactional(
    dto: CreateMedicineDto,
    simulateFailure: boolean,
  ): Promise<MedicineEntity> {
    return this.dataSource.transaction(async (manager) => {
      const saved = await this.persistMedicine(manager, dto);
      if (simulateFailure) {
        throw new BadRequestException(
          'Імітація збою після збереження частини даних. Транзакцію відкочено.',
        );
      }
      return saved;
    });
  }

  /** Повне оновлення базової сутності та її зв'язків в одній транзакції. */
  updateFull(
    id: string,
    dto: CreateMedicineDto,
    simulateFailure = false,
  ): Promise<MedicineEntity> {
    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(MedicineEntity, { where: { id } });
      if (existing === null) {
        throw new NotFoundException(`Лікарський засіб з ID ${id} не знайдено`);
      }
      await manager.delete(MedicineEntity, { id });
      const saved = await this.persistMedicine(manager, dto, id);
      if (simulateFailure) {
        throw new BadRequestException('Імітація збою. Оновлення відкочено.');
      }
      return saved;
    });
  }

  async update(id: string, dto: UpdateMedicineDto): Promise<MedicineEntity> {
    return this.dataSource.transaction(async (manager) => {
      const medicine = await manager.findOne(MedicineEntity, {
        where: { id },
        relations: {
          manufacturer: true,
          activeSubstances: true,
          storageCondition: true,
        },
      });
      if (medicine === null) {
        throw new NotFoundException(`Лікарський засіб з ID ${id} не знайдено`);
      }
      if (dto.title !== undefined) medicine.title = dto.title;
      if (dto.price !== undefined) medicine.price = dto.price;
      if (dto.dosageMg !== undefined) medicine.dosageMg = dto.dosageMg;
      if (dto.isPrescriptionRequired !== undefined)
        medicine.isPrescriptionRequired = dto.isPrescriptionRequired;
      if (dto.expirationDate !== undefined)
        medicine.expirationDate = dto.expirationDate;
      if (dto.manufacturerId !== undefined) {
        medicine.manufacturer = await this.resolveManufacturer(
          manager,
          dto.manufacturerId ?? undefined,
        );
      }
      if (dto.activeSubstances !== undefined) {
        medicine.activeSubstances = await this.resolveSubstances(
          manager,
          dto.activeSubstances,
        );
      }
      return manager.save(medicine);
    });
  }

  async remove(id: string): Promise<void> {
    const result = await this.medicinesRepo.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Лікарський засіб з ID ${id} не знайдено`);
    }
  }

  /** Спільна логіка збереження ліків з усіма зв'язками через переданий EntityManager (транзакцію). */
  private async persistMedicine(
    manager: EntityManager,
    dto: CreateMedicineDto,
    existingId?: string,
  ): Promise<MedicineEntity> {
    if (dto.price < 0) {
      throw new BadRequestException(
        "Ціна не може бути від'ємною. Транзакцію відкочено.",
      );
    }
    const medicine = manager.create(MedicineEntity, {
      id: existingId,
      title: dto.title,
      price: dto.price,
      dosageMg: dto.dosageMg,
      isPrescriptionRequired: dto.isPrescriptionRequired,
      expirationDate: dto.expirationDate,
      manufacturer: await this.resolveManufacturer(manager, dto.manufacturerId),
      activeSubstances: await this.resolveSubstances(
        manager,
        dto.activeSubstances ?? [],
      ),
    });
    const saved = await manager.save(medicine); // cascade: true зберігає нові речовини

    if (dto.storageCondition !== undefined) {
      await this.saveStorage(manager, saved, dto.storageCondition);
    }
    return (await manager.findOne(MedicineEntity, {
      where: { id: saved.id },
      relations: {
        manufacturer: true,
        activeSubstances: true,
        storageCondition: true,
      },
    })) as MedicineEntity;
  }

  private async saveStorage(
    manager: EntityManager,
    medicine: MedicineEntity,
    dto: StorageConditionDto,
  ) {
    if (dto.temperatureMinC > dto.temperatureMaxC) {
      throw new BadRequestException(
        'temperatureMinC не може перевищувати temperatureMaxC. Транзакцію відкочено.',
      );
    }
    const storage = manager.create(StorageConditionEntity, {
      temperatureMinC: dto.temperatureMinC,
      temperatureMaxC: dto.temperatureMaxC,
      lightProtected: dto.lightProtected ?? false,
      medicine,
    });
    await manager.save(storage);
  }

  /** Перевірка, що фармкомпанія існує (інакше 400, а не помилка БД). */
  private async resolveManufacturer(
    manager: EntityManager,
    id: string | undefined,
  ): Promise<ManufacturerEntity | null> {
    if (id === undefined) return null;
    const manufacturer = await manager.findOne(ManufacturerEntity, {
      where: { id },
    });
    if (manufacturer === null) {
      throw new BadRequestException(`Фармкомпанію з ID ${id} не знайдено`);
    }
    return manufacturer;
  }

  /** Існуючі речовини береться за id або назвою (без урахування регістру), нові створюються каскадно. */
  private async resolveSubstances(
    manager: EntityManager,
    refs: ActiveSubstanceRefDto[],
  ): Promise<ActiveSubstanceEntity[]> {
    const result: ActiveSubstanceEntity[] = [];
    for (const ref of refs) {
      if (ref.id !== undefined) {
        const existing = await manager.findOne(ActiveSubstanceEntity, {
          where: { id: ref.id },
        });
        if (existing === null) {
          throw new BadRequestException(
            `Діючу речовину з ID ${ref.id} не знайдено`,
          );
        }
        result.push(existing);
      } else if (ref.name !== undefined && ref.name.trim() !== '') {
        const name = ref.name.trim();
        const byName = await manager
          .createQueryBuilder(ActiveSubstanceEntity, 's')
          .where('LOWER(s.name) = LOWER(:name)', { name })
          .getOne();
        result.push(byName ?? manager.create(ActiveSubstanceEntity, { name }));
      } else {
        throw new BadRequestException(
          'Кожна діюча речовина має містити id або name',
        );
      }
    }
    return result;
  }
}

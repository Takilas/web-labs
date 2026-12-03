import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { MedicineEntity } from './entities/medicine.entity.js';
import { MedicinesService } from './medicines.service.js';

/** Універсальний мок з гнучкою сигнатурою (для тестових підставок). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockFn = (impl?: (...args: any[]) => any) =>
  jest.fn<(...args: any[]) => any>(impl);

const dto = {
  title: 'Парацетамол 500 мг',
  price: 85,
  dosageMg: 500,
  isPrescriptionRequired: false,
  expirationDate: '2028-05-31',
};

describe('MedicinesService (unit)', () => {
  let service: MedicinesService;
  let repo: {
    findOne: jest.Mock<(...args: any[]) => any>;
    delete: jest.Mock<(...args: any[]) => any>;
  };
  let manager: {
    create: jest.Mock<(...args: any[]) => any>;
    save: jest.Mock<(...args: any[]) => any>;
    findOne: jest.Mock<(...args: any[]) => any>;
  };
  let dataSource: { transaction: jest.Mock<(...args: any[]) => any> };

  beforeEach(async () => {
    repo = {
      findOne: mockFn(),
      delete: mockFn(),
    };
    manager = {
      create: mockFn((_entity: unknown, data: object) => ({ ...data })),
      save: mockFn(async (item: object) => ({ ...item, id: 'uuid-1' })),
      findOne: mockFn(async () => ({
        id: 'uuid-1',
        ...dto,
        manufacturer: null,
        activeSubstances: [],
        storageCondition: null,
      })),
    };
    dataSource = {
      transaction: mockFn((callback: (m: typeof manager) => Promise<unknown>) =>
        callback(manager),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MedicinesService,
        { provide: getRepositoryToken(MedicineEntity), useValue: repo },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<MedicinesService>(MedicinesService);
  });

  it('повинен успішно створити лікарський засіб і викликати збереження', async () => {
    const result = await service.create(dto);

    expect(manager.save).toHaveBeenCalledTimes(1);
    expect(result.id).toBe('uuid-1');
    expect(result.title).toBe('Парацетамол 500 мг');
  });

  it("повинен відхилити від'ємну ціну без збереження в БД", async () => {
    await expect(service.create({ ...dto, price: -1 })).rejects.toThrow(
      BadRequestException,
    );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('повинен повернути запис за ID (позитивний сценарій)', async () => {
    const entity = { id: 'abc', ...dto };
    repo.findOne.mockResolvedValue(entity);

    await expect(service.findOne('abc')).resolves.toEqual(entity);
    expect(repo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'abc' } }),
    );
  });

  it('повинен викинути NotFoundException, якщо запису немає (негативний сценарій)', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(service.findOne('missing-id')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.findOne('missing-id')).rejects.toThrow('missing-id');
  });

  it('повинен викинути NotFoundException при видаленні неіснуючого запису', async () => {
    repo.delete.mockResolvedValue({ affected: 0, raw: [] });

    await expect(service.remove('ghost')).rejects.toThrow(NotFoundException);
  });

  it('повинен видалити існуючий запис без помилки', async () => {
    repo.delete.mockResolvedValue({ affected: 1, raw: [] });

    await expect(service.remove('abc')).resolves.toBeUndefined();
    expect(repo.delete).toHaveBeenCalledWith('abc');
  });

  it('update кидає NotFoundException, якщо запису немає', async () => {
    manager.findOne.mockResolvedValueOnce(null);

    await expect(service.update('ghost', { price: 10 })).rejects.toThrow(
      NotFoundException,
    );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('update змінює лише передані поля (частковий патч)', async () => {
    const existing = {
      id: 'abc',
      ...dto,
      manufacturer: null,
      activeSubstances: [],
      storageCondition: null,
    };
    manager.findOne.mockResolvedValueOnce(existing);

    const result = await service.update('abc', { price: 99 });

    expect(result.price).toBe(99);
    expect(result.title).toBe('Парацетамол 500 мг');
    expect(manager.save).toHaveBeenCalledTimes(1);
  });

  it('createTransactional з імітацією збою відкочує транзакцію (помилка 400)', async () => {
    await expect(service.createTransactional(dto, true)).rejects.toThrow(
      BadRequestException,
    );
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
  });

  it('findBySubstance будує запит через QueryBuilder з параметром', async () => {
    const qb: Record<string, jest.Mock<(...args: any[]) => any>> = {
      leftJoinAndSelect: mockFn().mockReturnThis(),
      innerJoin: mockFn().mockReturnThis(),
      where: mockFn().mockReturnThis(),
      orderBy: mockFn().mockReturnThis(),
      getMany: mockFn().mockResolvedValue([{ id: '1' }]),
    };
    (
      repo as unknown as {
        createQueryBuilder: jest.Mock<(...args: any[]) => any>;
      }
    ).createQueryBuilder = mockFn().mockReturnValue(qb);

    const result = await service.findBySubstance('парацетамол');

    expect(qb.where).toHaveBeenCalledWith(
      'LOWER(filter.name) = LOWER(:substance)',
      { substance: 'парацетамол' },
    );
    expect(result).toEqual([{ id: '1' }]);
  });
});

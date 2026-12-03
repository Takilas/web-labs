import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { MedicinesController } from './medicines.controller.js';
import { MedicinesService } from './medicines.service.js';
import { CreateMedicineDto } from './dto/create-medicine.dto.js';

/** Універсальний мок з гнучкою сигнатурою (для тестових підставок). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockFn = (impl?: (...args: any[]) => any) =>
  jest.fn<(...args: any[]) => any>(impl);

describe('MedicinesController (unit)', () => {
  let controller: MedicinesController;
  let service: Record<string, jest.Mock<(...args: any[]) => any>>;

  const dto = {
    title: 'Ібупрофен',
    price: 120,
    dosageMg: 400,
    isPrescriptionRequired: false,
    expirationDate: '2028-02-15',
  } as CreateMedicineDto;

  beforeEach(async () => {
    service = {
      findBySubstance: mockFn().mockResolvedValue([{ id: '1' }]),
      findOne: mockFn().mockResolvedValue({ id: '1', title: 'Ібупрофен' }),
      findAggregate: mockFn(),
      create: mockFn().mockResolvedValue({ id: 'new-id', title: dto.title }),
      createTransactional: mockFn().mockResolvedValue({ id: 'tx-id' }),
      updateFull: mockFn(),
      update: mockFn().mockResolvedValue({ id: '1', price: 99 }),
      remove: mockFn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MedicinesController],
      providers: [
        { provide: MedicinesService, useValue: service },
        { provide: JwtService, useValue: { verifyAsync: mockFn() } },
      ],
    }).compile();

    controller = module.get<MedicinesController>(MedicinesController);
  });

  it('findAll передає обрізаний параметр substance до сервісу', async () => {
    await controller.findAll('  Парацетамол ');

    expect(service.findBySubstance).toHaveBeenCalledWith('Парацетамол');
  });

  it('findAll без substance кидає BadRequestException і не викликає сервіс', () => {
    expect(() => {
      void controller.findAll(undefined);
    }).toThrow(BadRequestException);
    expect(service.findBySubstance).not.toHaveBeenCalled();
  });

  it('findOne викликає сервіс з ID та повертає його результат', async () => {
    const result = await controller.findOne('1');

    expect(service.findOne).toHaveBeenCalledWith('1');
    expect(result).toEqual({ id: '1', title: 'Ібупрофен' });
  });

  it('create делегує створення сервісу', async () => {
    const result = await controller.create(dto);

    expect(service.create).toHaveBeenCalledWith(dto);
    expect(result.id).toBe('new-id');
  });

  it('createTransactional передає simulateFailure=true лише для рядка "true"', async () => {
    await controller.createTransactional(dto, 'true');
    await controller.createTransactional(dto, 'false');

    expect(service.createTransactional).toHaveBeenNthCalledWith(1, dto, true);
    expect(service.createTransactional).toHaveBeenNthCalledWith(2, dto, false);
  });

  it('update передає ID і частковий патч до сервісу', async () => {
    await controller.update('1', { price: 99 });

    expect(service.update).toHaveBeenCalledWith('1', { price: 99 });
  });

  it('remove викликає сервіс видалення з ID', async () => {
    await controller.remove('1');

    expect(service.remove).toHaveBeenCalledWith('1');
  });
});

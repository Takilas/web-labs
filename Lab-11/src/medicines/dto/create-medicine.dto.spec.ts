import { describe, it, expect } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateMedicineDto } from './create-medicine.dto.js';

const valid = {
  title: 'Парацетамол',
  price: 85,
  dosageMg: 500,
  isPrescriptionRequired: false,
  expirationDate: '2028-05-31',
};

const errorsFor = async (overrides: Record<string, unknown>) => {
  const instance = plainToInstance(CreateMedicineDto, {
    ...valid,
    ...overrides,
  });
  const errors = await validate(instance);
  return errors.map((e) => e.property);
};

describe('CreateMedicineDto (граничні випадки варіанта 5)', () => {
  it('приймає коректні дані без помилок', async () => {
    expect(await errorsFor({})).toEqual([]);
  });

  it("відхиляє від'ємну ціну", async () => {
    expect(await errorsFor({ price: -10 })).toContain('price');
  });

  it('відхиляє порожню назву', async () => {
    expect(await errorsFor({ title: '' })).toContain('title');
  });

  it('відхиляє нульове або дробове дозування (невалідний формат дозування)', async () => {
    expect(await errorsFor({ dosageMg: 0 })).toContain('dosageMg');
    expect(await errorsFor({ dosageMg: 12.5 })).toContain('dosageMg');
  });

  it('відхиляє прострочену дату придатності', async () => {
    expect(await errorsFor({ expirationDate: '2020-01-01' })).toContain(
      'expirationDate',
    );
  });

  it('відхиляє дату в неправильному форматі', async () => {
    expect(await errorsFor({ expirationDate: '31.05.2028' })).toContain(
      'expirationDate',
    );
  });
});

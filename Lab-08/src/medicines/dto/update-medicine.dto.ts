import type {
  ActiveSubstanceRefDto,
  StorageConditionDto,
} from './create-medicine.dto.js';

/** DTO часткового оновлення (усі поля опціональні). */
export class UpdateMedicineDto {
  readonly title?: string;
  readonly price?: number;
  readonly dosageMg?: number;
  readonly isPrescriptionRequired?: boolean;
  readonly expirationDate?: string;
  readonly manufacturerId?: string | null;
  readonly activeSubstances?: ActiveSubstanceRefDto[];
  readonly storageCondition?: StorageConditionDto;
}

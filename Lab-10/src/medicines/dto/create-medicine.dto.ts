/** Посилання на діючу речовину: або id існуючої, або назва нової (створиться каскадно). */
export class ActiveSubstanceRefDto {
  readonly id?: string;
  readonly name?: string;
}

/** Умови зберігання (зв'язок 1:1). */
export class StorageConditionDto {
  readonly temperatureMinC: number;
  readonly temperatureMaxC: number;
  readonly lightProtected?: boolean;
}

/** DTO створення лікарського засобу. */
export class CreateMedicineDto {
  readonly title: string;
  readonly price: number;
  readonly dosageMg: number;
  readonly isPrescriptionRequired: boolean;
  readonly expirationDate: string;
  readonly manufacturerId?: string;
  readonly activeSubstances?: ActiveSubstanceRefDto[];
  readonly storageCondition?: StorageConditionDto;
}

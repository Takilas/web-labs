import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const SORTABLE_FIELDS = ['createdAt', 'price', 'title'] as const;
export type SortableField = (typeof SORTABLE_FIELDS)[number];

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  readonly page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  readonly limit: number = 10;

  @IsOptional()
  @IsString()
  readonly search?: string; // пошук за підрядком у title

  @IsOptional()
  @IsIn(SORTABLE_FIELDS)
  readonly sortBy: SortableField = 'createdAt';

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  readonly order: 'ASC' | 'DESC' = 'DESC';
}

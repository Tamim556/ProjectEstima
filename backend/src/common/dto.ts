import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidationOptions } from 'class-validator';

export class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize: number = 20;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  /** Lists show active records unless "all" is asked for. */
  @IsOptional() @IsIn(['active', 'all']) scope: 'active' | 'all' = 'active';
}

export const activeOnly = (q: PageQuery) => (q.scope === 'all' ? undefined : true);

export const paginate = (q: PageQuery) => ({ skip: (q.page - 1) * q.pageSize, take: q.pageSize });

export const IsDay = (options?: ValidationOptions) =>
  Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, { message: '$property must be yyyy-mm-dd', ...options });

export const day = (value?: string | null) => (value ? new Date(`${value}T00:00:00Z`) : value === null ? null : undefined);
export const iso = (value: Date | null | undefined) => (value ? value.toISOString().slice(0, 10) : null);

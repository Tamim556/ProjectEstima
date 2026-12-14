import { PartialType } from '@nestjs/swagger';
import { ExpenseCategory, Recurrence } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';
import { IsDay } from '../common/dto';

export class CreateExpenseDto {
  @IsString() @Length(1, 150) name: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsEnum(ExpenseCategory) category: ExpenseCategory;
  @IsOptional() @IsUUID() developerId?: string | null;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) estimatedHours?: number;
  @IsOptional() @IsNumber() @Min(0) hourlyRate?: number | null;
  @IsOptional() @IsNumber() @Min(0) fixedCost?: number;
  @IsOptional() @IsEnum(Recurrence) recurrence?: Recurrence;
  @IsOptional() @IsDay() startDate?: string | null;
  @IsOptional() @IsDay() expectedDate?: string | null;
}

export class UpdateExpenseDto extends PartialType(CreateExpenseDto) {}

import { PartialType } from '@nestjs/swagger';
import { Priority, ProjectStatus, ProjectType } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsDay, PageQuery } from '../common/dto';

export class CreateProjectDto {
  @IsString() @Length(2, 150) name: string;
  @IsString() @Matches(/^[A-Za-z0-9_-]{2,30}$/, { message: 'code may use letters, numbers, - and _' }) code: string;
  @IsString() @Length(1, 150) clientName: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsEnum(ProjectType, { each: true }) types: ProjectType[];
  @IsOptional() @IsUUID() managerId?: string | null;
  @IsDay() startDate: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsString() @Matches(/^[A-Z]{3}$/, { message: 'currency must be a 3 letter code' }) currency: string;
  @IsOptional() @IsNumber() @Min(0.000001) @Max(1_000_000) exchangeRate?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1e12) clientBudget?: number | null;
  @IsOptional() @IsIn(['PERCENT', 'AMOUNT']) priceAdjustmentMode?: 'PERCENT' | 'AMOUNT' | null;
  @IsOptional() @IsNumber() @Min(-1e12) @Max(1e12) priceAdjustmentValue?: number | null;
  @IsOptional() @IsDay() requestedDeadline?: string | null;
  @IsOptional() @IsDay() quotationValidUntil?: string | null;
  @IsOptional() @IsNumber() @Min(0) @Max(200) contingencyPct?: number | null;
  @IsOptional() @IsNumber() @Min(0) @Max(500) profitPct?: number | null;
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsEnum(ProjectStatus) status?: ProjectStatus;
  @IsOptional() @IsDay() actualCompletionDate?: string | null;
}

export class ProjectQuery extends PageQuery {
  @IsOptional() @Transform(({ value }) => value || undefined) @IsEnum(ProjectStatus) status?: ProjectStatus;
  @IsOptional() @Transform(({ value }) => value || undefined) @IsEnum(ProjectType) type?: ProjectType;
}

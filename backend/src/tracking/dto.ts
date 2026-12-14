import { ActualType } from '@prisma/client';
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { IsDay } from '../common/dto';

export class CreateActualDto {
  @IsEnum(ActualType) type: ActualType;
  @IsDay() date: string;
  @IsOptional() @IsUUID() panelId?: string | null;
  @IsOptional() @IsUUID() developerId?: string | null;
  /** Required for LABOR. */
  @IsOptional() @IsNumber() @Min(0.25) @Max(100000) hours?: number;
  /** Required for EXPENSE, in the project currency. */
  @IsOptional() @IsNumber() @Min(0) amount?: number;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

export class ProgressDto {
  @IsInt() @Min(0) @Max(100) progressPct: number;
}

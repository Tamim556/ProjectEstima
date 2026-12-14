import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsDay } from '../common/dto';

class Levels {
  @IsNumber() @Min(0) @Max(100) LOW: number;
  @IsNumber() @Min(0) @Max(100) MEDIUM: number;
  @IsNumber() @Min(0) @Max(100) HIGH: number;
  @IsNumber() @Min(0) @Max(100) VERY_HIGH: number;
}

class Rates {
  @IsNumber() @Min(0) FRONTEND: number;
  @IsNumber() @Min(0) BACKEND: number;
  @IsNumber() @Min(0) QA: number;
  @IsNumber() @Min(0) DEPLOYMENT: number;
  @IsNumber() @Min(0) API: number;
  @IsNumber() @Min(0) TASK: number;
}

export class CalculationDto {
  @ValidateNested() @Type(() => Levels) complexityMultipliers: Levels;
  @ValidateNested() @Type(() => Levels) databaseOverheadPct: Levels;
  @IsNumber() @Min(0) hoursPerScreen: number;
  @IsNumber() @Min(0) hoursPerCrudModule: number;
  @IsNumber() @Min(0) authHours: number;
  @IsNumber() @Min(0) rbacHours: number;
  @IsNumber() @Min(0) @Max(200) qaOverheadPct: number;
  @IsNumber() @Min(0) @Max(200) pmOverheadPct: number;
  @IsNumber() @Min(0) @Max(200) contingencyPct: number;
  @IsNumber() @Min(0) @Max(500) profitPct: number;
  @IsNumber() @Min(0) @Max(50) communicationOverheadPct: number;
  @ValidateNested() @Type(() => Rates) defaultRates: Rates;
  @IsNumber() @Min(1) @Max(24) dailyHours: number;
  // Seven weekend days would leave no working day at all.
  @IsArray() @ArrayMaxSize(6) @ArrayUnique() @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true })
  weekendDays: number[];
  @IsBoolean() architectureBlocksDevelopment: boolean;
  @IsInt() @Min(30) @Max(3650) maxScheduleDays: number;
}

export class CompanyDto {
  @IsString() @Length(1, 120) name: string;
  @IsOptional() @IsString() @MaxLength(700_000) @Matches(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/, {
    message: 'logo must be a PNG or JPEG image under 500 KB',
  })
  logo?: string | null;
  @IsString() @MaxLength(300) address: string;
  @IsString() @MaxLength(120) email: string;
  @IsString() @MaxLength(50) phone: string;
  @IsString() @MaxLength(5000) terms: string;
}

export class GeneralDto {
  @IsString() @Length(3, 3) currency: string;
  @IsInt() @Min(1) @Max(31) workingDaysPerMonth: number;
  @IsString() defaultPriority: string;
  @IsString() defaultProjectType: string;
  @IsInt() @Min(10) @Max(200) maxAllocationPct: number;
}

export class HolidayDto {
  @IsDay() date: string;
  @IsString() @Length(1, 100) name: string;
}

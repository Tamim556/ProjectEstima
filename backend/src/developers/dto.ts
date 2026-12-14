import { PartialType } from '@nestjs/swagger';
import { AvailabilityStatus, EmploymentType, ExperienceLevel } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsDay, PageQuery } from '../common/dto';

export class CreateDeveloperDto {
  @IsString() @Length(2, 100) fullName: string;
  @IsString() @Length(1, 30) employeeId: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsString() @Length(1, 80) designation: string;
  @IsOptional() @IsUUID() departmentId?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(40) @IsString({ each: true }) skills?: string[];
  @IsEnum(ExperienceLevel) experienceLevel: ExperienceLevel;
  @IsEnum(EmploymentType) employmentType: EmploymentType;
  @IsNumber() @Min(0) @Max(100_000_000) monthlySalary: number;
  @IsInt() @Min(1) @Max(31) workingDaysPerMonth: number;
  @IsNumber() @Min(0.5) @Max(24) workingHoursPerDay: number;
  @IsDay() joiningDate: string;
  @IsOptional() @IsEnum(AvailabilityStatus) availability?: AvailabilityStatus;
}

export class UpdateDeveloperDto extends PartialType(CreateDeveloperDto) {
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class DeveloperQuery extends PageQuery {
  @IsOptional() @IsEnum(ExperienceLevel) experienceLevel?: ExperienceLevel;
  @IsOptional() @IsEnum(AvailabilityStatus) availability?: AvailabilityStatus;
  @IsOptional() @Transform(({ value }) => value || undefined) @IsUUID() departmentId?: string;
}

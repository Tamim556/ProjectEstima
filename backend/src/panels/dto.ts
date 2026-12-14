import { PartialType } from '@nestjs/swagger';
import { Complexity } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';

export class CreatePanelDto {
  @IsString() @Length(1, 120) name: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
  @IsOptional() @IsEnum(Complexity) frontendComplexity?: Complexity;
  @IsOptional() @IsEnum(Complexity) backendComplexity?: Complexity;
  @IsOptional() @IsEnum(Complexity) databaseComplexity?: Complexity;
  @IsOptional() @IsInt() @Min(0) @Max(1000) screens?: number;
  @IsOptional() @IsInt() @Min(0) @Max(1000) crudModules?: number;
  @IsOptional() @IsBoolean() requiresAuth?: boolean;
  @IsOptional() @IsBoolean() requiresRbac?: boolean;
  @IsOptional() @IsString() @MaxLength(2000) integrationRequirements?: string;
  /** null means: derive from screens / CRUD modules (frontend, backend) or QA overhead. */
  @IsOptional() @IsNumber() @Min(0) @Max(100000) frontendHours?: number | null;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) backendHours?: number | null;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) qaHours?: number | null;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) deploymentHours?: number | null;
}

export class UpdatePanelDto extends PartialType(CreatePanelDto) {}

import { PartialType } from '@nestjs/swagger';
import { Complexity } from '@prisma/client';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, IsUrl, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';

export class CreateApiDto {
  @IsString() @Length(1, 120) name: string;
  @IsString() @Length(1, 120) provider: string;
  @IsString() @Length(1, 60) category: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsEnum(Complexity) complexity?: Complexity;
  @IsNumber() @Min(0) @Max(100000) estimatedHours: number;
  @IsNumber() @Min(0) setupCost: number;
  @IsNumber() @Min(0) monthlyCost: number;
  @IsNumber() @Min(0) annualCost: number;
  @IsOptional() @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) documentationUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class UpdateApiDto extends PartialType(CreateApiDto) {
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class AddIntegrationDto {
  @IsUUID() apiId: string;
  @IsOptional() @IsUUID() panelId?: string | null;
  @IsOptional() @IsUUID() developerId?: string | null;
  /** Omitted values are copied from the catalog entry. */
  @IsOptional() @IsNumber() @Min(0) @Max(100000) hours?: number;
  @IsOptional() @IsNumber() @Min(0) setupCost?: number;
  @IsOptional() @IsNumber() @Min(0) monthlyCost?: number;
  @IsOptional() @IsNumber() @Min(0) annualCost?: number;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class UpdateIntegrationDto extends PartialType(AddIntegrationDto) {}

import { DeveloperRole } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class TeamMemberDto {
  @IsUUID() developerId: string;
  @IsEnum(DeveloperRole) role: DeveloperRole;
  @IsInt() @Min(1) @Max(100) allocationPct: number;
}

export class CreateScenarioDto {
  @IsString() @Length(1, 60) name: string;
  /** Omit to capture the project's current assignments. */
  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => TeamMemberDto)
  team?: TeamMemberDto[];
}

export class ApproveScenarioDto {
  /** Replace the project's assignments with the scenario team. */
  @IsOptional() @IsBoolean() applyTeam?: boolean;
}

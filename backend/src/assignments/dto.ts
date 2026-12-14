import { PartialType } from '@nestjs/swagger';
import { AssignmentStatus, DeveloperRole } from '@prisma/client';
import { IsEnum, IsInt, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { IsDay } from '../common/dto';

export class CreateAssignmentDto {
  @IsUUID() panelId: string;
  @IsUUID() developerId: string;
  @IsEnum(DeveloperRole) role: DeveloperRole;
  /** null: share the panel's remaining hours by allocation. */
  @IsOptional() @IsNumber() @Min(0.25) @Max(100000) assignedHours?: number | null;
  @IsInt() @Min(1) @Max(100) allocationPct: number;
  @IsDay() startDate: string;
  @IsDay() expectedEndDate: string;
  @IsOptional() @IsEnum(AssignmentStatus) status?: AssignmentStatus;
}

export class UpdateAssignmentDto extends PartialType(CreateAssignmentDto) {}

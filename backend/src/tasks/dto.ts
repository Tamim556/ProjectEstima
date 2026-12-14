import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreateDependencyDto {
  @IsUUID() predecessorId: string;
  @IsUUID() successorId: string;
  @IsOptional() @IsInt() @Min(0) @Max(365) lagDays?: number;
}

import { IsOptional, IsString, MaxLength } from 'class-validator';
import { IsDay } from '../common/dto';

export class CreateEstimateDto {
  @IsOptional() @IsString() @MaxLength(100) label?: string;
}

export class PreviewQuery {
  /** What-if start date; nothing is saved. */
  @IsOptional() @IsDay() startDate?: string;
}

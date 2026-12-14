import { ReportFormat } from '@prisma/client';
import { IsEnum, IsUUID } from 'class-validator';

export class CreateReportDto {
  @IsUUID() estimateId: string;
  @IsEnum(ReportFormat) format: ReportFormat;
}

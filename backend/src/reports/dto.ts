import { ReportFormat } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsUUID } from 'class-validator';

export class CreateReportDto {
  @IsUUID() estimateId: string;
  @IsEnum(ReportFormat) format: ReportFormat;
  /** QUOTATION = the price document for the client; ESTIMATION = the internal report. */
  @IsOptional() @IsIn(['ESTIMATION', 'QUOTATION']) kind?: 'ESTIMATION' | 'QUOTATION';
}

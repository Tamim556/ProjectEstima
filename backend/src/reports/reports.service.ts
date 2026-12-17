import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { Prisma, ReportFormat } from '@prisma/client';
import { AuthUser, projectScope } from '../common/auth';
import { PageQuery, activeOnly, paginate } from '../common/dto';
import { Paged } from '../common/http';
import { Snapshot } from '../estimation/snapshot.service';
import { EstimateResult } from '../estimation/types';
import { PrismaService } from '../prisma/prisma.module';
import { renderCsv, renderPdf, renderXlsx } from './renderers';
import { buildQuotation, buildReport } from './report-data';

const TYPES: Record<ReportFormat, string> = {
  PDF: 'application/pdf',
  XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  CSV: 'text/csv; charset=utf-8',
};

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async list(user: AuthUser, q: PageQuery) {
    const where: Prisma.ProjectReportWhereInput = {
      project: {
        deletedAt: null,
        isActive: activeOnly(q),
        ...projectScope(user),
        ...(q.search && {
          OR: [
            { name: { contains: q.search, mode: 'insensitive' } },
            { code: { contains: q.search, mode: 'insensitive' } },
          ],
        }),
      },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.projectReport.findMany({
        where,
        include: {
          project: { select: { name: true, code: true } },
          estimate: { select: { version: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...paginate(q),
      }),
      this.prisma.projectReport.count({ where }),
    ]);
    return new Paged(items, total, q.page, q.pageSize);
  }

  async create(
    user: AuthUser,
    estimateId: string,
    format: ReportFormat,
    kind: 'ESTIMATION' | 'QUOTATION' = 'ESTIMATION',
  ) {
    const estimate = await this.prisma.projectEstimate.findFirst({
      where: {
        id: estimateId,
        project: { deletedAt: null, ...projectScope(user) },
      },
    });
    if (!estimate) throw new NotFoundException('Estimate not found');
    const report = await this.prisma.projectReport.create({
      data: {
        projectId: estimate.projectId,
        estimateId,
        format,
        kind,
        generatedBy: user.name,
      },
    });
    return { id: report.id };
  }

  /** Files are rebuilt from the frozen estimate, so nothing needs to be stored on disk. */
  async download(user: AuthUser, id: string) {
    const report = await this.prisma.projectReport.findFirst({
      where: { id, project: { deletedAt: null, ...projectScope(user) } },
      include: { estimate: { include: { project: true } } },
    });
    if (!report) throw new NotFoundException('Report not found');
    const { estimate } = report;
    const snapshot = estimate.inputSnapshot as unknown as Snapshot;
    const result = estimate.result as unknown as EstimateResult;
    const project = estimate.project;
    const model =
      report.kind === 'QUOTATION'
        ? buildQuotation(snapshot, result, {
            number: project.quotationNumber ?? snapshot.engine.project.code,
            revision: estimate.version,
            validUntil: project.quotationValidUntil?.toISOString().slice(0, 10) ?? null,
            clientBudget: project.clientBudget === null ? null : Number(project.clientBudget),
            requestedDeadline: project.requestedDeadline?.toISOString().slice(0, 10) ?? null,
            generatedAt: report.createdAt,
            generatedBy: report.generatedBy,
            approvedAt: estimate.approvedAt,
          })
        : buildReport(snapshot, result, {
            version: estimate.version,
            status: estimate.status,
            approvedBy: estimate.approvedByName,
            approvedAt: estimate.approvedAt,
            generatedAt: report.createdAt,
            generatedBy: report.generatedBy,
          });
    const render = { PDF: renderPdf, XLSX: renderXlsx, CSV: renderCsv }[report.format];
    const buffer = await render(model);
    const label =
      report.kind === 'QUOTATION'
        ? `${project.quotationNumber ?? snapshot.engine.project.code}-quotation-rev${estimate.version}`
        : `${snapshot.engine.project.code}-estimate-v${estimate.version}`;
    const name = `${label}.${report.format.toLowerCase()}`;
    return new StreamableFile(buffer, {
      type: TYPES[report.format],
      disposition: `attachment; filename="${name}"`,
      length: buffer.length,
    });
  }
}

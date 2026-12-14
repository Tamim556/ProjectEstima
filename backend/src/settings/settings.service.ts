import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { day, iso } from '../common/dto';
import { PrismaService } from '../prisma/prisma.module';
import { DEFAULT_SETTINGS, Settings } from './defaults';

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async all(): Promise<Settings> {
    const rows = await this.prisma.systemSetting.findMany();
    const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [key, { ...fallback, ...((stored[key] as object) ?? {}) }]),
    ) as Settings;
  }

  async save(key: keyof Settings, value: object) {
    const json = JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
    await this.prisma.systemSetting.upsert({ where: { key }, create: { key, value: json }, update: { value: json } });
    return (await this.all())[key];
  }

  async holidays() {
    const rows = await this.prisma.projectHoliday.findMany({ where: { projectId: null }, orderBy: { date: 'asc' } });
    return rows.map((h) => ({ id: h.id, name: h.name, date: iso(h.date) }));
  }

  async addHoliday(dto: { date: string; name: string }) {
    // PostgreSQL treats NULL projectId values as distinct, so uniqueness is checked here.
    const date = day(dto.date)!;
    if (await this.prisma.projectHoliday.findFirst({ where: { projectId: null, date } }))
      throw new ConflictException('A holiday already exists on that date');
    return this.prisma.projectHoliday.create({ data: { date, name: dto.name } });
  }

  async updateHoliday(id: string, dto: { date: string; name: string }) {
    const date = day(dto.date)!;
    if (await this.prisma.projectHoliday.findFirst({ where: { projectId: null, date, id: { not: id } } }))
      throw new ConflictException('A holiday already exists on that date');
    return this.prisma.projectHoliday.update({ where: { id, projectId: null }, data: { date, name: dto.name } });
  }

  async removeHoliday(id: string) {
    await this.prisma.projectHoliday.delete({ where: { id, projectId: null } });
    return { id };
  }
}

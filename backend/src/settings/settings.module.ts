import { Body, Controller, Delete, Get, Global, Module, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { CalculationDto, CompanyDto, GeneralDto, HolidayDto } from './dto';
import { SettingsService } from './settings.service';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private settings: SettingsService) {}

  /** Rates and overheads drive cost, so they are hidden from roles without estimate access. */
  @Get()
  async get(@CurrentUser() user: AuthUser) {
    const all = await this.settings.all();
    if (user.permissions.includes('estimates:read')) return all;
    return { company: all.company, general: all.general };
  }

  @Put('company') @Permissions('settings:write')
  company(@Body() dto: CompanyDto) {
    return this.settings.save('company', { ...dto, logo: dto.logo ?? null });
  }

  @Put('calculation') @Permissions('settings:write')
  calculation(@Body() dto: CalculationDto) {
    return this.settings.save('calculation', dto);
  }

  @Put('general') @Permissions('settings:write')
  general(@Body() dto: GeneralDto) {
    return this.settings.save('general', dto);
  }

  @Get('holidays')
  holidays() {
    return this.settings.holidays();
  }

  @Post('holidays') @Permissions('settings:write')
  addHoliday(@Body() dto: HolidayDto) {
    return this.settings.addHoliday(dto);
  }

  @Patch('holidays/:id') @Permissions('settings:write')
  updateHoliday(@Param('id', ParseUUIDPipe) id: string, @Body() dto: HolidayDto) {
    return this.settings.updateHoliday(id, dto);
  }

  @Delete('holidays/:id') @Permissions('settings:write')
  removeHoliday(@Param('id', ParseUUIDPipe) id: string) {
    return this.settings.removeHoliday(id);
  }
}

@Global()
@Module({ controllers: [SettingsController], providers: [SettingsService], exports: [SettingsService] })
export class SettingsModule {}

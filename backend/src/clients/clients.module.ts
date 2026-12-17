import { Body, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../common/auth';
import { PageQuery } from '../common/dto';
import { ClientsService } from './clients.service';
import { CreateClientDto, UpdateClientDto } from './dto';

@ApiTags('clients')
@ApiBearerAuth()
@Controller('clients')
export class ClientsController {
  constructor(private clients: ClientsService) {}

  @Get() @Permissions('projects:read')
  list(@Query() q: PageQuery) {
    return this.clients.list(q);
  }

  @Get('options') @Permissions('projects:read')
  options() {
    return this.clients.options();
  }

  @Post() @Permissions('projects:write')
  create(@Body() dto: CreateClientDto) {
    return this.clients.create(dto);
  }

  @Patch(':id') @Permissions('projects:write')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateClientDto) {
    return this.clients.update(id, dto);
  }

  @Delete(':id') @Permissions('projects:delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.clients.remove(id);
  }
}

@Module({ controllers: [ClientsController], providers: [ClientsService] })
export class ClientsModule {}

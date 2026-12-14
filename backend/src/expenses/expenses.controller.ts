import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Permissions } from '../common/auth';
import { CreateExpenseDto, UpdateExpenseDto } from './dto';
import { ExpensesService } from './expenses.service';

@ApiTags('expenses')
@ApiBearerAuth()
@Controller('projects/:projectId/expenses')
@Permissions('projects:read')
export class ExpensesController {
  constructor(private expenses: ExpensesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.expenses.list(user, projectId);
  }

  @Post() @Permissions('projects:write', 'estimates:read')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.expenses.create(user, projectId, dto);
  }

  @Patch(':id') @Permissions('projects:write', 'estimates:read')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expenses.update(user, projectId, id, dto);
  }

  @Delete(':id') @Permissions('projects:write', 'estimates:read')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.expenses.remove(user, projectId, id);
  }
}

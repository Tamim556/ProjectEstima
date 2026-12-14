import { Module } from '@nestjs/common';
import { AssignmentsModule } from '../assignments/assignments.module';
import { ScenariosController } from './scenarios.controller';
import { ScenariosService } from './scenarios.service';

@Module({ imports: [AssignmentsModule], controllers: [ScenariosController], providers: [ScenariosService] })
export class ScenariosModule {}

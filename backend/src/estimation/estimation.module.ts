import { Global, Module } from '@nestjs/common';
import { EstimationController } from './estimation.controller';
import { EstimationService } from './estimation.service';
import { SnapshotService } from './snapshot.service';

@Global()
@Module({
  controllers: [EstimationController],
  providers: [EstimationService, SnapshotService],
  exports: [EstimationService, SnapshotService],
})
export class EstimationModule {}

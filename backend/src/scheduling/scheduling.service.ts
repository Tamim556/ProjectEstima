import { Injectable } from '@nestjs/common';
import { AuthUser } from '../common/auth';
import { EstimationService } from '../estimation/estimation.service';

@Injectable()
export class SchedulingService {
  constructor(private estimation: EstimationService) {}

  async schedule(user: AuthUser, projectId: string, startDate?: string) {
    const { schedule, warnings } = await this.estimation.preview(user, projectId, startDate);
    return { ...schedule, warnings };
  }
}

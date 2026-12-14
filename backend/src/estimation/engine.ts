import { calculateSchedule } from '../deadline-engine/schedule-engine';
import { calculateCost } from './cost-engine';
import { EngineInput, EstimateResult } from './types';
import { buildWorkPlan } from './work-plan';

/** The single entry point: deterministic for a given snapshot. */
export function runEstimate(input: EngineInput): EstimateResult {
  const { chunks, warnings } = buildWorkPlan(input);
  return { cost: calculateCost(input, chunks), schedule: calculateSchedule(input, chunks), warnings };
}

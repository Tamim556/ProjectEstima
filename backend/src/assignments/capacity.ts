export interface Allocation {
  startDate: string;
  endDate: string;
  pct: number;
  label?: string;
}

/**
 * Highest combined allocation reached anywhere inside [start, end].
 * Load only rises where an allocation begins, so checking those points is sufficient.
 */
export function peakAllocation(
  start: string,
  end: string,
  allocations: Allocation[],
): { peak: number; date: string; labels: string[] } {
  const overlapping = allocations.filter((a) => a.startDate <= end && a.endDate >= start);
  const points = [start, ...overlapping.map((a) => a.startDate).filter((d) => d > start)];
  let result = { peak: 0, date: start, labels: [] as string[] };
  for (const date of points) {
    const active = overlapping.filter((a) => a.startDate <= date && a.endDate >= date);
    const peak = active.reduce((t, a) => t + a.pct, 0);
    if (peak > result.peak) result = { peak, date, labels: active.map((a) => a.label ?? '') };
  }
  return result;
}

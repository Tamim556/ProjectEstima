/** Decimal-safe rounding: corrects binary float artefacts such as 1.005 -> 1.00. */
export function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round((value + Math.sign(value) * Number.EPSILON) * factor) / factor;
}

/** Sum already-rounded money values in integer cents. */
export function sum(values: number[]): number {
  return values.reduce((total, v) => total + Math.round(v * 100), 0) / 100;
}

export function hourlyRate(monthlySalary: number, workingDaysPerMonth: number, workingHoursPerDay: number): number {
  const hours = workingDaysPerMonth * workingHoursPerDay;
  if (hours <= 0) throw new Error('Working days and hours must be positive');
  return round(monthlySalary / hours, 4);
}

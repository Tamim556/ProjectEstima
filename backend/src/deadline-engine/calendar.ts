/** All dates are ISO yyyy-mm-dd strings handled in UTC, so results never depend on server time zone. */
const DAY = 86_400_000;

export const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);
export const addDays = (iso: string, days: number) => toIso(toTime(iso) + days * DAY);
export const calendarDaysInclusive = (from: string, to: string) => Math.round((toTime(to) - toTime(from)) / DAY) + 1;

export function makeCalendar(weekendDays: number[], holidays: string[]) {
  const weekend = new Set(weekendDays);
  const off = new Set(holidays);
  const isWorkingDay = (iso: string) => !weekend.has(new Date(toTime(iso)).getUTCDay()) && !off.has(iso);
  return {
    isWorkingDay,
    workingDaysBetween(from: string, to: string): number {
      let count = 0;
      for (let d = from; d <= to; d = addDays(d, 1)) if (isWorkingDay(d)) count++;
      return count;
    },
  };
}

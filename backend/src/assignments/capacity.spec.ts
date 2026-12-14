import { calculateVariance } from '../tracking/variance';
import { peakAllocation } from './capacity';

const a = (startDate: string, endDate: string, pct: number) => ({ startDate, endDate, pct });

describe('developer capacity', () => {
  it('adds only allocations that overlap at the same moment', () => {
    const booked = [a('2027-01-01', '2027-01-10', 60), a('2027-01-11', '2027-01-20', 60)];
    expect(peakAllocation('2027-01-01', '2027-01-20', booked).peak).toBe(60);
  });

  it('finds a peak that starts inside the requested window', () => {
    const booked = [a('2027-01-01', '2027-01-31', 50), a('2027-01-15', '2027-01-20', 40)];
    expect(peakAllocation('2027-01-05', '2027-02-05', booked)).toMatchObject({ peak: 90, date: '2027-01-15' });
  });

  it('counts shared boundary days', () => {
    expect(peakAllocation('2027-01-10', '2027-01-12', [a('2027-01-01', '2027-01-10', 100)]).peak).toBe(100);
  });
});

describe('variance', () => {
  it('compares actuals with the estimate', () => {
    const result = calculateVariance({
      estimatedCost: 1000,
      estimatedHours: 100,
      panels: [
        { id: 'x', name: 'X', estimatedHours: 60, progressPct: 100 },
        { id: 'y', name: 'Y', estimatedHours: 40, progressPct: 0 },
      ],
      developers: [{ id: 'd', name: 'D', estimatedByPanel: { x: 60, y: 40 } }],
      actuals: [
        { type: 'LABOR', developerId: 'd', developerName: 'D', hours: 75, amount: 750 },
        { type: 'EXPENSE', developerId: null, developerName: null, hours: 0, amount: 350 },
      ],
    });
    expect(result).toMatchObject({
      actualCost: 1100,
      budgetVariance: 100,
      costOverrun: 100,
      progressPct: 60,
      forecastAtCompletion: 1833.33,
      hoursVariance: -25,
      completedPanels: 1,
      pendingPanels: 1,
    });
    expect(result.developers[0].productivity).toBe(0.8);
  });
});

# Estimation formulas and scheduling assumptions

This document is the contract for `backend/src/estimation/cost-engine.ts` and
`backend/src/deadline-engine/schedule-engine.ts`. Both are pure functions of an
`EngineInput` snapshot: no database, clock or settings access. A saved estimate
stores that snapshot, so it can be replayed exactly after salaries or settings change.

Every number named *setting* below is editable in **Settings**.

## 1. Rates and currency

- `hourlyRate = monthlySalary / (workingDaysPerMonth x workingHoursPerDay)`, 4 decimals.
- Salaries, default rates, API fees and expenses are entered in the company base currency.
  Each project has an `exchangeRate` (project currency per 1 base unit). Every money
  line is converted and rounded to 2 decimals; totals are sums of rounded lines.

## 2. Effective panel hours

`m(level)` is the *complexity multiplier* setting.

| Work | Effective hours |
|---|---|
| Frontend | `base x m(frontendComplexity)` |
| Backend | `(base x m(backendComplexity)) x (1 + databaseOverheadPct(dbComplexity)/100) + authHours + rbacHours` |
| QA | entered value, else `(Frontend + Backend) x qaOverheadPct/100` |
| Deployment | entered value, else 0 |

- `base` is the entered hours. If left empty: frontend `screens x hoursPerScreen`,
  backend `crudModules x hoursPerCrudModule`.
- `authHours` / `rbacHours` apply only when the panel requires them.
- Entered QA and deployment hours are not multiplied.

## 3. Who does the work (no double counting)

Panel hours are the demand. Assignments supply it; they never add a second copy.

1. Role to discipline: Frontend to Frontend; Backend to Backend; Full Stack to
   Frontend and Backend; QA to QA; DevOps to Deployment. UI/UX and Project Manager
   cover no panel discipline, so they need explicit hours and are extra work.
2. Assignments **with** `assignedHours` take demand first (specialists before full
   stack). Hours beyond the remaining demand are still costed, as assigned, and raise
   a warning.
3. Demand left over is split between assignments **without** hours, in proportion to
   their allocation percentage.
4. Demand nobody covers is costed at the *default hourly rate* of that discipline
   and raises a warning.

## 4. Cost

```
Assignment cost        = hours x developer hourly rate
Panel development cost = sum of assignment and unassigned lines on panels
API development cost   = integration hours x (assigned developer rate, else default API rate)
Additional task cost   = hours x (task rate, else developer rate, else default rate)

Base development cost  = panel + API development + additional task cost
PM overhead            = base development cost x pmOverheadPct/100
                         (only when no Project Management hours are entered)
Base project cost      = base development cost + API one-time setup
                         + infrastructure + other expenses (includes PM overhead)
Contingency            = base project cost x contingencyPct/100
Profit margin          = (base project cost + contingency) x profitPct/100
Client quotation       = base project cost + contingency + profit margin
```

- Fixed one-time expenses: Server, Hosting and DevOps categories are
  *infrastructure*; everything else is *other*.
- Recurring items never enter the quotation:
  `monthly = sum(monthly) + sum(annual)/12`, `annual = sum(monthly) x 12 + sum(annual)`.
- **Internal development cost** shown in the UI is the base project cost.

## 5. Scheduling

A serial, priority-based, resource-constrained scheduler simulates the calendar one
working day at a time.

**Work items.** Per panel: Frontend and Backend (parallel), then QA (after both and
the panel's API integrations), then Deployment (after QA). API integrations are
backend work. Additional tasks are phased by category:

| Phase | Categories | Starts |
|---|---|---|
| Before | UI/UX, database architecture, system architecture | immediately; blocks panel development when *architectureBlocksDevelopment* is on |
| Parallel | DevOps, server, documentation, project management, custom | immediately |
| Testing | security testing, QA testing | after all panel development and QA |
| Release | deployment | after all QA and testing |
| Excluded | maintenance | costed, not scheduled |

Extra dependencies between panel tasks are finish-to-start with a lag in working days.

**Capacity per day**

- Working day = not a *weekend day*, not a company or project holiday.
- One assignment: `dailyHours x allocation%` per day. API work on the same panel shares it.
- Additional tasks and project-wide API work are limited to the developer's highest
  allocation on the project (full day if they have no assignment).
- One developer across the project: `dailyHours x (100 - allocation on other
  Approved / In Progress projects that day)%`.
- A developer contributes nothing before their joining date, before the assignment
  start date, or while marked Unavailable.
- Ready work is served in order of the longest remaining downstream chain, so the
  critical work goes first.

**Assumptions**

- A successor starts no earlier than the working day *after* its predecessor finishes.
- Unassigned work is scheduled on a placeholder resource (one per discipline, full
  day) and reported as a risk: the date is optimistic until someone is assigned.
- *communicationOverheadPct* (default 0) inflates panel hours by that percentage per
  developer beyond the first, to model coordination cost in scenarios.
- Individual leave calendars are not modelled.
- **Critical path** is traced backwards from the last finishing item, following
  whichever constraint set each start date: a dependency or a busy developer.
- Total working days and calendar days are inclusive of start and finish.
- If work cannot finish within `maxScheduleDays` (setting), the estimate is marked
  unschedulable and no completion date is given.

## 6. Actual tracking

- Labour actual = `hours x rate at time of logging`.
- Progress = panel completion weighted by estimated hours.
- Budget variance = `actual cost - estimated base project cost`;
  cost overrun = `max(0, variance)`; forecast at completion = `actual / progress`.
- Time variance = working days between estimated and actual completion.
- Developer productivity = `earned hours / actual hours`, where earned hours are the
  developer's estimated hours x panel progress.

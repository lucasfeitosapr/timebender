// Shared calendar view state: the visible month and today's date.
// Not saved: the calendar always opens on the current month.
import { shiftMonth, todayIso, type YearMonth } from "../domain/dates";

function currentMonth(): YearMonth {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

export const calendar: { month: YearMonth; today: string } = $state({
  month: currentMonth(),
  today: todayIso(),
});

export function showMonth(delta: number): void {
  calendar.month = shiftMonth(calendar.month, delta);
}

export function showToday(): void {
  calendar.today = todayIso();
  calendar.month = currentMonth();
}

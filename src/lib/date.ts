import { formatCalendarDate, getLocalDateString } from '../utils/dateUtils';

export function getTodayISO(): string {
  return getLocalDateString(0);
}

export function addDaysISO(days: number, fromDate = new Date()): string {
  return getLocalDateString(days, fromDate);
}

export function isSunday(date = new Date()): boolean {
  return date.getDay() === 0;
}

export function formatShortDate(isoDate: string | null): string {
  return formatCalendarDate(isoDate, false);
}

export function getRevisionStatus(
  nextRevisionDate: string | null,
  comfortLevel: string,
): 'mastered' | 'overdue' | 'due_today' | 'tomorrow' | 'due_soon' | 'scheduled' {
  if (comfortLevel === 'mastered' || !nextRevisionDate) return 'mastered';
  const today = getLocalDateString(0);
  const tomorrow = getLocalDateString(1);
  if (nextRevisionDate < today) return 'overdue';
  if (nextRevisionDate === today) return 'due_today';
  if (nextRevisionDate === tomorrow) return 'tomorrow';
  const twoDaysOut = getLocalDateString(2);
  if (nextRevisionDate <= twoDaysOut) return 'due_soon';
  return 'scheduled';
}

export function formatTimer(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

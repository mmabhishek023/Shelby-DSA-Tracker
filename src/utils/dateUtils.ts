import { useEffect, useState } from 'react';

export function getLocalDateString(offsetDays = 0, baseDate = new Date()): string {
  const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCalendarDate(isoDate: string | null, includeWeekday = false): string {
  if (!isoDate) return 'Mastered';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    ...(includeWeekday ? { weekday: 'short' } : {}),
    month: 'short',
    day: 'numeric',
  });
}

export function getDaysUntilNextSunday(baseDate = new Date()): number {
  const day = baseDate.getDay(); // 0 = Sunday
  return day === 0 ? 0 : 7 - day;
}

export interface LocalClockState {
  todayStr: string;
  tomorrowStr: string;
  isSundayNow: boolean;
  daysUntilSunday: number;
}

function readLocalClock(): LocalClockState {
  const now = new Date();
  return {
    todayStr: getLocalDateString(0, now),
    tomorrowStr: getLocalDateString(1, now),
    isSundayNow: now.getDay() === 0,
    daysUntilSunday: getDaysUntilNextSunday(now),
  };
}

export function useLocalClock(): LocalClockState {
  const [clock, setClock] = useState<LocalClockState>(readLocalClock);

  useEffect(() => {
    const sync = () => {
      const next = readLocalClock();
      setClock((prev) =>
        prev.todayStr === next.todayStr &&
        prev.tomorrowStr === next.tomorrowStr &&
        prev.isSundayNow === next.isSundayNow
          ? prev
          : next,
      );
    };

    const intervalId = window.setInterval(sync, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return clock;
}

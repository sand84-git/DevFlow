import { useMemo } from 'react';
import { useScheduleStore } from '@/lib/store';
import { isHoliday, getHolidays } from './holidays';
import type { Holiday } from '@/types';

export function useHolidayForDate(): Holiday | null {
  const selectedDate = useScheduleStore((s) => s.selectedDate);

  return useMemo(() => isHoliday(selectedDate), [selectedDate]);
}

export function useHolidaysForYear(year: number): Holiday[] {
  return useMemo(() => getHolidays(year), [year]);
}

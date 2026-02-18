'use client';

import { useState, useMemo } from 'react';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
  format,
  getDay,
} from 'date-fns';
import { ko } from 'date-fns/locale';
import { useScheduleStore } from '@/lib/store';
import { getHolidays } from '@/lib/calendar';
import type { Holiday } from '@/types';

const WEEK_DAYS = ['일', '월', '화', '수', '목', '금', '토'];

interface MiniCalendarProps {
  onSelectDate?: () => void;
}

export default function MiniCalendar({ onSelectDate }: MiniCalendarProps) {
  const selectedDate = useScheduleStore((s) => s.selectedDate);
  const loadSchedules = useScheduleStore((s) => s.loadSchedules);
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(selectedDate));

  const holidays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const all = getHolidays(year);
    // Also get adjacent year holidays if month is Jan or Dec
    const month = viewMonth.getMonth();
    if (month === 0) {
      return [...getHolidays(year - 1), ...all];
    }
    if (month === 11) {
      return [...all, ...getHolidays(year + 1)];
    }
    return all;
  }, [viewMonth]);

  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    for (const h of holidays) {
      map.set(h.date, h);
    }
    return map;
  }, [holidays]);

  const days = useMemo(() => {
    const monthStart = startOfMonth(viewMonth);
    const monthEnd = endOfMonth(viewMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [viewMonth]);

  const handleSelectDate = (date: Date) => {
    loadSchedules(date);
    onSelectDate?.();
  };

  return (
    <div className="w-64 p-3">
      {/* Month navigation */}
      <div className="mb-2 flex items-center justify-between">
        <button
          className="rounded-sm p-1 text-[var(--muted)] hover:text-[var(--foreground)]"
          onClick={() => setViewMonth((m) => subMonths(m, 1))}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="text-sm font-medium">
          {format(viewMonth, 'yyyy년 M월', { locale: ko })}
        </span>
        <button
          className="rounded-sm p-1 text-[var(--muted)] hover:text-[var(--foreground)]"
          onClick={() => setViewMonth((m) => addMonths(m, 1))}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Week day headers */}
      <div className="mb-1 grid grid-cols-7 text-center">
        {WEEK_DAYS.map((d, i) => (
          <span
            className={`text-[10px] font-medium ${
              i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-[var(--muted)]'
            }`}
            key={d}
          >
            {d}
          </span>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const inMonth = isSameMonth(day, viewMonth);
          const selected = isSameDay(day, selectedDate);
          const today = isToday(day);
          const dow = getDay(day);
          const isSunday = dow === 0;
          const isSaturday = dow === 6;
          const holiday = holidayMap.get(format(day, 'yyyy-MM-dd'));

          let textColor = 'text-[var(--foreground)]';
          if (!inMonth) {
            textColor = 'text-[var(--muted)] opacity-40';
          } else if (selected) {
            textColor = 'text-white';
          } else if (holiday || isSunday) {
            textColor = 'text-red-500';
          } else if (isSaturday) {
            textColor = 'text-blue-500';
          } else if (today) {
            textColor = 'text-primary-600 dark:text-primary-400';
          }

          return (
            <button
              className={`relative flex h-8 w-full items-center justify-center rounded-sm text-xs transition-colors ${textColor} ${
                selected
                  ? 'bg-primary-500'
                  : 'hover:bg-[var(--surface-alt)]'
              }`}
              key={day.toISOString()}
              onClick={() => handleSelectDate(day)}
            >
              {day.getDate()}
              {holiday && inMonth && !selected && (
                <span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-red-500" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

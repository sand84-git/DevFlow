'use client';

import { useEffect, useMemo } from 'react';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  format,
  isSameMonth,
  isSameDay,
  isToday,
  getDay,
} from 'date-fns';
import { useScheduleStore, useUIStore } from '@/lib/store';
import { isHoliday } from '@/lib/calendar';
import type { Schedule, Holiday } from '@/types';

const CATEGORY_BORDER_COLOR: Record<string, string> = {
  '개발': 'bg-blue-500',
  '회의': 'bg-orange-500',
  '개인': 'bg-green-500',
  '리뷰': 'bg-purple-500',
};

const MAX_VISIBLE_SCHEDULES = 3;

const DAY_HEADERS = ['일', '월', '화', '수', '목', '금', '토'];

export default function MonthTimeline() {
  const schedules = useScheduleStore((s) => s.schedules);
  const selectedDate = useScheduleStore((s) => s.selectedDate);
  const loadSchedulesForRange = useScheduleStore((s) => s.loadSchedulesForRange);
  const setSelectedDate = useScheduleStore((s) => s.setSelectedDate);
  const loadSchedules = useScheduleStore((s) => s.loadSchedules);
  const setView = useUIStore((s) => s.setView);
  const openEditModal = useUIStore((s) => s.openEditModal);

  const monthStart = useMemo(() => startOfMonth(selectedDate), [selectedDate]);
  const monthEnd = useMemo(() => endOfMonth(selectedDate), [selectedDate]);

  // Grid starts on the Sunday before the month start
  const gridStart = useMemo(
    () => startOfWeek(monthStart, { weekStartsOn: 0 }),
    [monthStart],
  );
  const gridEnd = useMemo(
    () => endOfWeek(monthEnd, { weekStartsOn: 0 }),
    [monthEnd],
  );

  // All days in the grid
  const gridDays = useMemo(() => {
    const days: Date[] = [];
    let current = gridStart;
    while (current <= gridEnd) {
      days.push(current);
      current = addDays(current, 1);
    }
    return days;
  }, [gridStart, gridEnd]);

  // Holiday map
  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    for (const day of gridDays) {
      const h = isHoliday(day);
      if (h) map.set(format(day, 'yyyy-MM-dd'), h);
    }
    return map;
  }, [gridDays]);

  // Load schedules for the visible range
  useEffect(() => {
    loadSchedulesForRange(gridStart, addDays(gridEnd, 1));
  }, [gridStart, gridEnd, loadSchedulesForRange]);

  // Group schedules by date
  const schedulesByDate = useMemo(() => {
    const map = new Map<string, Schedule[]>();
    for (const s of schedules) {
      const key = format(new Date(s.startTime), 'yyyy-MM-dd');
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [schedules]);

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    loadSchedules(date);
    setView('day');
  };

  // Split grid into weeks
  const weeks: Date[][] = [];
  for (let i = 0; i < gridDays.length; i += 7) {
    weeks.push(gridDays.slice(i, i + 7));
  }

  return (
    <div className="flex h-full flex-col">
      {/* Day-of-week header */}
      <div className="grid grid-cols-7 border-b">
        {DAY_HEADERS.map((label, i) => (
          <div
            className={`py-2 text-center text-xs font-medium ${
              i === 0
                ? 'text-red-500'
                : i === 6
                  ? 'text-blue-500'
                  : 'text-[var(--muted)]'
            }`}
            key={label}
          >
            {label}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        {weeks.map((week, wi) => (
          <div className="grid min-h-[100px] flex-1 grid-cols-7 border-b last:border-b-0" key={wi}>
            {week.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const holiday = holidayMap.get(key);
              const dayOfWeek = getDay(day);
              const isSunday = dayOfWeek === 0;
              const isSaturday = dayOfWeek === 6;
              const inMonth = isSameMonth(day, selectedDate);
              const today = isToday(day);
              const selected = isSameDay(day, selectedDate);
              const daySchedules = schedulesByDate.get(key) ?? [];
              const visibleSchedules = daySchedules.slice(0, MAX_VISIBLE_SCHEDULES);
              const overflowCount = daySchedules.length - MAX_VISIBLE_SCHEDULES;

              return (
                <div
                  className={`flex flex-col border-r p-1 last:border-r-0 ${
                    !inMonth ? 'bg-[var(--surface-alt)] opacity-50' : ''
                  } ${today ? 'bg-primary-50/30 dark:bg-primary-950/10' : ''}`}
                  key={key}
                >
                  {/* Date number */}
                  <button
                    className={`mb-0.5 flex items-center gap-1 self-start rounded-sm px-1 py-0.5 transition-colors hover:bg-[var(--surface-alt)] ${
                      selected ? 'bg-[var(--surface-alt)]' : ''
                    }`}
                    onClick={() => handleDateClick(day)}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ${
                        today
                          ? 'bg-primary-500 text-white'
                          : holiday || isSunday
                            ? 'text-red-500'
                            : isSaturday
                              ? 'text-blue-500'
                              : 'text-[var(--foreground)]'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                    {holiday && (
                      <span className="truncate text-[9px] font-medium text-red-500">
                        {holiday.name}
                      </span>
                    )}
                  </button>

                  {/* Schedule items */}
                  <div className="flex flex-1 flex-col gap-px overflow-hidden">
                    {visibleSchedules.map((schedule) => {
                      const barColor =
                        CATEGORY_BORDER_COLOR[schedule.category] ?? 'bg-gray-400';
                      return (
                        <button
                          className="flex items-center gap-1 rounded-sm px-1 py-0.5 text-left transition-colors hover:bg-[var(--surface-alt)]"
                          key={schedule.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(schedule);
                          }}
                        >
                          <div
                            className={`h-2.5 w-0.5 flex-shrink-0 rounded-full ${barColor}`}
                          />
                          <span className="truncate text-[10px] text-[var(--foreground)]">
                            {schedule.title}
                          </span>
                        </button>
                      );
                    })}
                    {overflowCount > 0 && (
                      <button
                        className="px-1 text-left text-[10px] text-[var(--muted)] hover:text-[var(--foreground)]"
                        onClick={() => handleDateClick(day)}
                      >
                        +{overflowCount}개 더보기
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

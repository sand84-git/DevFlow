'use client';

import { useRef, useEffect, useMemo } from 'react';
import {
  startOfWeek,
  addDays,
  format,
  isSameDay,
  isToday,
  getDay,
} from 'date-fns';
import { useScheduleStore, useUIStore } from '@/lib/store';
import { isHoliday } from '@/lib/calendar';
import ScheduleBlock from '@/components/Schedule/ScheduleBlock';
import CurrentTimeIndicator from './CurrentTimeIndicator';
import type { Schedule, Holiday } from '@/types';

const SLOT_HEIGHT = 60;
const TOTAL_SLOTS = 48;

interface TimeSlotDef {
  hour: number;
  minute: number;
  label: string;
}

function generateTimeSlots(): TimeSlotDef[] {
  return Array.from({ length: TOTAL_SLOTS }, (_, i) => {
    const hour = Math.floor(i / 2);
    const minute = (i % 2) * 30;
    return {
      hour,
      minute,
      label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    };
  });
}

const timeSlots = generateTimeSlots();

const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

export default function WeekTimeline() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const schedules = useScheduleStore((s) => s.schedules);
  const selectedDate = useScheduleStore((s) => s.selectedDate);
  const loadSchedulesForRange = useScheduleStore((s) => s.loadSchedulesForRange);
  const setSelectedDate = useScheduleStore((s) => s.setSelectedDate);
  const setView = useUIStore((s) => s.setView);
  const loadSchedules = useScheduleStore((s) => s.loadSchedules);

  // Week starts on Monday
  const weekStart = useMemo(
    () => startOfWeek(selectedDate, { weekStartsOn: 1 }),
    [selectedDate],
  );

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    for (const day of weekDays) {
      const h = isHoliday(day);
      if (h) map.set(format(day, 'yyyy-MM-dd'), h);
    }
    return map;
  }, [weekDays]);

  // Load schedules for the week range
  useEffect(() => {
    const weekEnd = addDays(weekStart, 7);
    loadSchedulesForRange(weekStart, weekEnd);
  }, [weekStart, loadSchedulesForRange]);

  // Auto-scroll to current time
  useEffect(() => {
    if (!scrollRef.current) return;
    const now = new Date();
    const minutesSinceMidnight = now.getHours() * 60 + now.getMinutes();
    const scrollTarget = (minutesSinceMidnight / 30) * SLOT_HEIGHT - 200;
    scrollRef.current.scrollTop = Math.max(0, scrollTarget);
  }, []);

  // Group schedules by date key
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

  return (
    <div className="flex h-full flex-col">
      {/* Day headers */}
      <div className="flex border-b">
        {/* Time label spacer */}
        <div className="w-12 flex-shrink-0 sm:w-14 md:w-16" />
        {weekDays.map((day, i) => {
          const key = format(day, 'yyyy-MM-dd');
          const holiday = holidayMap.get(key);
          const dayOfWeek = getDay(day);
          const isSunday = dayOfWeek === 0;
          const isSaturday = dayOfWeek === 6;
          const today = isToday(day);
          const selected = isSameDay(day, selectedDate);

          return (
            <button
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 transition-colors hover:bg-[var(--surface-alt)] ${
                selected ? 'bg-[var(--surface-alt)]' : ''
              }`}
              key={key}
              onClick={() => handleDateClick(day)}
            >
              <span
                className={`text-[10px] font-medium ${
                  holiday || isSunday
                    ? 'text-red-500'
                    : isSaturday
                      ? 'text-blue-500'
                      : 'text-[var(--muted)]'
                }`}
              >
                {DAY_LABELS[i]}
              </span>
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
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
                <span className="max-w-full truncate text-[9px] font-medium text-red-500">
                  {holiday.name}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable grid */}
      <div className="scrollbar-thin flex-1 overflow-y-auto" ref={scrollRef}>
        <div
          className="relative flex"
          style={{ height: TOTAL_SLOTS * SLOT_HEIGHT }}
        >
          {/* Time labels */}
          <div className="sticky left-0 z-[5] w-12 flex-shrink-0 bg-[var(--background)] sm:w-14 md:w-16">
            {timeSlots.map((slot, i) => {
              const isHourMark = slot.minute === 0;
              return (
                <div
                  className="absolute flex items-start justify-end pr-2"
                  key={slot.label}
                  style={{ top: i * SLOT_HEIGHT, height: SLOT_HEIGHT }}
                >
                  <span
                    className={`-translate-y-1/2 tabular-nums ${
                      isHourMark
                        ? 'text-[10px] font-medium text-[var(--foreground)] sm:text-xs'
                        : 'text-[9px] text-[var(--muted)] opacity-50 sm:text-[10px]'
                    }`}
                  >
                    {slot.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Day columns */}
          {weekDays.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const holiday = holidayMap.get(key);
            const dayOfWeek = getDay(day);
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
            const today = isToday(day);
            const daySchedules = schedulesByDate.get(key) ?? [];

            return (
              <div className="relative flex-1 border-l first:border-l-0" key={key}>
                {/* Grid lines */}
                {timeSlots.map((slot, i) => {
                  const isHourMark = slot.minute === 0;
                  return (
                    <div
                      className={`absolute left-0 right-0 ${
                        isHourMark
                          ? 'border-t border-gray-200 dark:border-gray-800'
                          : 'border-t border-gray-100 dark:border-gray-900'
                      }`}
                      key={`grid-${slot.label}`}
                      style={{
                        top: i * SLOT_HEIGHT,
                        height: SLOT_HEIGHT,
                        backgroundColor:
                          holiday || isWeekend
                            ? 'color-mix(in srgb, #ef4444 3%, transparent)'
                            : undefined,
                      }}
                    />
                  );
                })}

                {/* Today highlight */}
                {today && (
                  <div className="pointer-events-none absolute inset-0 z-0 bg-primary-50/30 dark:bg-primary-950/10" />
                )}

                {/* Schedule blocks (relative container) */}
                <div className="absolute inset-0">
                  {daySchedules.map((schedule) => (
                    <ScheduleBlock key={schedule.id} schedule={schedule} />
                  ))}
                </div>

                {/* Current time indicator (only for today) */}
                {today && <CurrentTimeIndicator />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

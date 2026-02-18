'use client';

import { useRef, useEffect } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useScheduleStore, useUIStore } from '@/lib/store';
import { useHolidayForDate } from '@/lib/calendar';
import HolidayBanner from './HolidayBanner';
import CurrentTimeIndicator from './CurrentTimeIndicator';
import DraggableScheduleBlock from './DraggableScheduleBlock';

export const SLOT_HEIGHT = 60;
export const PX_PER_MIN = 2;
const TOTAL_SLOTS = 48;
const WORKING_START = 18;
const WORKING_END = 36;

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

interface TimelineProps {
  dragHighlight?: { startSlot: number; endSlot: number } | null;
  gridRef?: React.RefObject<HTMLDivElement | null>;
}

export default function Timeline({ dragHighlight = null, gridRef }: TimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const schedules = useScheduleStore((s) => s.schedules);
  const selectedDate = useScheduleStore((s) => s.selectedDate);
  const openCreateModal = useUIStore((s) => s.openCreateModal);
  const holiday = useHolidayForDate();

  const { setNodeRef } = useDroppable({ id: 'timeline-grid' });

  // Combine refs for droppable + gridRef
  const setRefs = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    if (gridRef && 'current' in gridRef) {
      (gridRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
    }
  };

  const scrollToTime = useUIStore((s) => s.scrollToTime);
  const setScrollToTime = useUIStore((s) => s.setScrollToTime);

  // Auto-scroll to current time
  useEffect(() => {
    if (!scrollRef.current) return;
    const now = new Date();
    const minutesSinceMidnight = now.getHours() * 60 + now.getMinutes();
    const scrollTarget = (minutesSinceMidnight / 30) * SLOT_HEIGHT - 200;
    scrollRef.current.scrollTop = Math.max(0, scrollTarget);
  }, []);

  // Scroll to time when triggered externally
  useEffect(() => {
    if (!scrollToTime || !scrollRef.current) return;
    const hours = scrollToTime.getHours();
    const minutes = scrollToTime.getMinutes();
    const top = Math.max(0, (hours * 60 + minutes) * PX_PER_MIN - 100);
    const ref = scrollRef.current;
    setScrollToTime(null);
    // Use double-rAF to ensure DOM is fully settled after re-renders
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        ref.scrollTo({ top, behavior: 'smooth' });
      });
    });
  }, [scrollToTime, setScrollToTime]);

  return (
    <div className="flex h-full flex-col">
      <HolidayBanner />
      <div className="scrollbar-thin flex-1 overflow-y-auto" ref={scrollRef}>
      <div className="relative flex" style={{ height: TOTAL_SLOTS * SLOT_HEIGHT }}>
        {/* Time labels */}
        <div className="sticky left-0 z-[5] w-12 flex-shrink-0 bg-[var(--background)] sm:w-14 md:w-16">
          {timeSlots.map((slot, i) => {
            const isHighlighted =
              dragHighlight !== null && i >= dragHighlight.startSlot && i < dragHighlight.endSlot;
            const isWorkingHour = i >= WORKING_START && i < WORKING_END;
            const isHourMark = slot.minute === 0;
            return (
              <div
                className="absolute flex items-start justify-end pr-2"
                key={slot.label}
                style={{ top: i * SLOT_HEIGHT, height: SLOT_HEIGHT }}
              >
                <span
                  className={`-translate-y-1/2 tabular-nums transition-colors ${
                    isHighlighted
                      ? 'text-[10px] font-medium text-primary-500 sm:text-xs'
                      : `${
                          isHourMark
                            ? 'text-[10px] font-medium sm:text-xs'
                            : 'text-[9px] sm:text-[10px]'
                        } ${
                          isWorkingHour
                            ? isHourMark
                              ? 'text-[var(--foreground)]'
                              : 'text-[var(--muted)]'
                            : 'text-[var(--muted)] opacity-50'
                        }`
                  }`}
                >
                  {slot.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Grid area */}
        <div className="relative flex-1" ref={setRefs}>
          {/* Grid lines */}
          {timeSlots.map((slot, i) => {
            const isHighlighted =
              dragHighlight !== null && i >= dragHighlight.startSlot && i < dragHighlight.endSlot;
            const isWorkingHour = i >= WORKING_START && i < WORKING_END;
            const isHourMark = slot.minute === 0;
            return (
              <div
                aria-label={`${slot.label} 일정 추가`}
                className={`absolute left-0 right-0 cursor-pointer ${
                  isHighlighted
                    ? 'border-t border-primary-300 dark:border-primary-800'
                    : `hover:bg-primary-50/50 dark:hover:bg-primary-950/20 ${
                        isHourMark
                          ? 'border-t border-gray-200 dark:border-gray-800'
                          : 'border-t border-gray-100 dark:border-gray-900'
                      }`
                }`}
                key={`grid-${slot.label}`}
                role="button"
                style={{
                  top: i * SLOT_HEIGHT,
                  height: SLOT_HEIGHT,
                  backgroundColor: isHighlighted
                    ? 'color-mix(in srgb, var(--foreground) 4%, transparent)'
                    : holiday
                      ? isWorkingHour
                        ? 'color-mix(in srgb, #ef4444 4%, transparent)'
                        : 'color-mix(in srgb, #ef4444 6%, var(--surface-alt))'
                      : isWorkingHour
                        ? undefined
                        : 'var(--surface-alt)',
                }}
                tabIndex={isWorkingHour && isHourMark ? 0 : -1}
                onClick={() => {
                  const time = new Date(selectedDate);
                  time.setHours(slot.hour, slot.minute, 0, 0);
                  openCreateModal(time);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const time = new Date(selectedDate);
                    time.setHours(slot.hour, slot.minute, 0, 0);
                    openCreateModal(time);
                  }
                }}
              />
            );
          })}

          {/* Schedule blocks */}
          {schedules.map((schedule) => (
            <DraggableScheduleBlock key={schedule.id} schedule={schedule} />
          ))}

          {/* Current time indicator */}
          <CurrentTimeIndicator />
        </div>
      </div>
    </div>
    </div>
  );
}

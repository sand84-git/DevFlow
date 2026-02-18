'use client';

import { memo } from 'react';
import { format } from 'date-fns';
import { useUIStore } from '@/lib/store';
import type { Schedule } from '@/types';

const CATEGORY_BORDER: Record<string, string> = {
  '개발': 'border-l-blue-500',
  '회의': 'border-l-orange-500',
  '개인': 'border-l-green-500',
  '리뷰': 'border-l-purple-500',
};

const CATEGORY_BG: Record<string, string> = {
  '개발': 'bg-blue-50 dark:bg-blue-950/30',
  '회의': 'bg-orange-50 dark:bg-orange-950/30',
  '개인': 'bg-green-50 dark:bg-green-950/30',
  '리뷰': 'bg-purple-50 dark:bg-purple-950/30',
};

const PX_PER_MIN = 2; // 30min = 60px → 1min = 2px

interface ScheduleBlockProps {
  schedule: Schedule;
}

export default memo(function ScheduleBlock({ schedule }: ScheduleBlockProps) {
  const openEditModal = useUIStore((s) => s.openEditModal);

  const startTime = new Date(schedule.startTime);
  const endTime = new Date(schedule.endTime);

  const startMin = startTime.getHours() * 60 + startTime.getMinutes();
  const endMin = endTime.getHours() * 60 + endTime.getMinutes();
  const top = startMin * PX_PER_MIN;
  const height = Math.max((endMin - startMin) * PX_PER_MIN, 24);

  const borderColor = CATEGORY_BORDER[schedule.category] ?? 'border-l-gray-400';
  const bgColor = CATEGORY_BG[schedule.category] ?? 'bg-gray-50 dark:bg-gray-900/30';

  return (
    <button
      aria-label={`${schedule.title} (${format(startTime, 'HH:mm')} - ${format(endTime, 'HH:mm')})`}
      className={`absolute left-1 right-1 z-[1] cursor-pointer overflow-hidden rounded-[2px] border border-l-2 px-2 py-1 text-left transition-shadow hover:shadow-[0_1px_3px_rgba(0,0,0,0.08)] ${borderColor} ${bgColor}`}
      style={{ top, height }}
      onClick={() => openEditModal(schedule)}
    >
      <p className="truncate text-xs font-medium text-[var(--foreground)]">{schedule.title}</p>
      {height >= 40 && (
        <p className="mt-0.5 text-[10px] text-[var(--muted)]">
          {format(startTime, 'HH:mm')} - {format(endTime, 'HH:mm')}
        </p>
      )}
      {height >= 56 && (
        <p className="mt-0.5 text-[10px] text-[var(--muted)]">{schedule.category}</p>
      )}
    </button>
  );
});

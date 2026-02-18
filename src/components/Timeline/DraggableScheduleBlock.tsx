'use client';

import { useDraggable } from '@dnd-kit/core';
import { format } from 'date-fns';
import { useUIStore, useTodoStore } from '@/lib/store';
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

const PX_PER_MIN = 2;
const SLOT_PX = 60;

interface Props {
  schedule: Schedule;
}

export default function DraggableScheduleBlock({ schedule }: Props) {
  const openEditModal = useUIStore((s) => s.openEditModal);
  const todos = useTodoStore((s) => s.todos);
  const linkedTodo = todos.find((t) => t.scheduledSlot === schedule.id);
  const isDone = linkedTodo?.done ?? false;

  const startTime = new Date(schedule.startTime);
  const endTime = new Date(schedule.endTime);
  const startMin = startTime.getHours() * 60 + startTime.getMinutes();
  const endMin = endTime.getHours() * 60 + endTime.getMinutes();
  const top = startMin * PX_PER_MIN;
  const height = Math.max((endMin - startMin) * PX_PER_MIN, SLOT_PX);

  // Move drag
  const {
    attributes: moveAttrs,
    listeners: moveListeners,
    setNodeRef: setMoveRef,
    transform: moveTransform,
    isDragging: isMoving,
  } = useDraggable({
    id: `move-${schedule.id}`,
    data: { type: 'move', schedule },
  });

  // Resize drag
  const {
    attributes: resizeAttrs,
    listeners: resizeListeners,
    setNodeRef: setResizeRef,
    transform: resizeTransform,
    isDragging: isResizing,
  } = useDraggable({
    id: `resize-${schedule.id}`,
    data: { type: 'resize', schedule },
  });

  const snappedMoveY = moveTransform ? Math.round(moveTransform.y / SLOT_PX) * SLOT_PX : 0;
  const snappedResizeY = resizeTransform ? Math.round(resizeTransform.y / SLOT_PX) * SLOT_PX : 0;
  const displayHeight = isResizing ? Math.max(height + snappedResizeY, SLOT_PX) : height;

  // Compute displayed time labels
  const moveMinDelta = isMoving ? snappedMoveY / PX_PER_MIN : 0;
  const resizeMinDelta = isResizing ? snappedResizeY / PX_PER_MIN : 0;
  const dispStart = new Date(startTime.getTime() + moveMinDelta * 60_000);
  const dispEnd = new Date(endTime.getTime() + (moveMinDelta + resizeMinDelta) * 60_000);
  const timeLabel = `${format(dispStart, 'HH:mm')} - ${format(dispEnd, 'HH:mm')}`;

  const borderColor = CATEGORY_BORDER[schedule.category] ?? 'border-l-gray-400';
  const bgColor = CATEGORY_BG[schedule.category] ?? 'bg-gray-50 dark:bg-gray-900/30';
  const isDragging = isMoving || isResizing;

  return (
    <div
      className={`absolute left-1 right-1 overflow-hidden rounded-[2px] border border-l-2 transition-shadow ${borderColor} ${bgColor} ${
        isDragging ? 'z-50 shadow-md ring-1 ring-primary-400/60' : 'z-[1]'
      } ${isDone ? 'opacity-50' : ''}`}
      style={{
        top,
        height: displayHeight,
        transform: isMoving ? `translateY(${snappedMoveY}px)` : undefined,
        opacity: isMoving ? 0.85 : 1,
      }}
    >
      {/* Move handle */}
      <div
        {...moveAttrs}
        {...moveListeners}
        aria-roledescription="드래그 가능한 일정"
        className="cursor-grab px-2 py-1 active:cursor-grabbing"
        ref={setMoveRef}
        style={{ height: Math.max(displayHeight - 10, 16) }}
        onClick={() => openEditModal(schedule)}
      >
        <p className={`truncate text-xs font-medium text-[var(--foreground)] ${isDone ? 'line-through' : ''}`}>
          {schedule.title}
        </p>
        {displayHeight >= 40 && (
          <p className="mt-0.5 text-[10px] tabular-nums text-[var(--muted)]">{timeLabel}</p>
        )}
        {displayHeight >= 56 && !isDragging && (
          <p className="mt-0.5 text-[10px] text-[var(--muted)]">
            {schedule.category}
            {isDone && <span className="ml-1.5 text-green-600 dark:text-green-400">완료</span>}
          </p>
        )}
      </div>

      {/* Resize handle */}
      <div
        {...resizeAttrs}
        {...resizeListeners}
        aria-roledescription="크기 조절 핸들"
        className="absolute bottom-0 left-0 right-0 flex h-2.5 cursor-s-resize items-end justify-center pb-0.5"
        ref={setResizeRef}
      >
        <div className="h-0.5 w-6 rounded-full bg-current opacity-20" />
      </div>
    </div>
  );
}

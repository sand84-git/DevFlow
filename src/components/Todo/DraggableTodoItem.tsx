'use client';

import { memo, useState, useRef, useEffect } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { differenceInCalendarDays, format } from 'date-fns';
import { useTodoStore, useScheduleStore } from '@/lib/store';
import type { Todo, TodoDragData } from '@/types';

const PRIORITY_CLASS: Record<string, string> = {
  high: 'priority-high',
  medium: 'priority-medium',
  low: 'priority-low',
};

interface Props {
  todo: Todo;
}

export default memo(function DraggableTodoItem({ todo }: Props) {
  const updateTodo = useTodoStore((s) => s.updateTodo);
  const toggleDone = useTodoStore((s) => s.toggleDone);
  const deleteTodo = useTodoStore((s) => s.deleteTodo);
  const schedules = useScheduleStore((s) => s.schedules);
  const deleteSchedule = useScheduleStore((s) => s.deleteSchedule);
  const updateSchedule = useScheduleStore((s) => s.updateSchedule);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(todo.title);
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const dragData: TodoDragData = { type: 'todo-to-timeline', todo };

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: `todo-${todo.id}`,
    data: dragData,
    disabled: todo.done,
  });

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const linkedSchedule = todo.scheduledSlot
    ? schedules.find((s) => s.id === todo.scheduledSlot)
    : null;

  const dDayLabel = todo.dueDate
    ? (() => {
        const diff = differenceInCalendarDays(new Date(todo.dueDate), new Date());
        if (diff === 0) return 'D-Day';
        if (diff > 0) return `D-${diff}`;
        return `D+${Math.abs(diff)}`;
      })()
    : null;

  const handleTitleSave = () => {
    setEditing(false);
    const trimmed = editTitle.trim();
    if (trimmed && trimmed !== todo.title) {
      updateTodo(todo.id, { title: trimmed });
      if (todo.scheduledSlot) {
        updateSchedule(todo.scheduledSlot, { title: trimmed });
      }
    } else {
      setEditTitle(todo.title);
    }
  };

  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)` }
    : undefined;

  return (
    <div
      {...attributes}
      {...listeners}
      className={`todo-item group ${todo.done ? 'todo-item-done' : ''} ${isDragging ? 'z-50 shadow-md opacity-80' : ''}`}
      ref={setNodeRef}
      style={style}
    >
      {/* Checkbox */}
      <input
        aria-label={`${todo.title} 완료 여부`}
        checked={todo.done}
        className="h-3.5 w-3.5 flex-shrink-0 cursor-pointer rounded-sm border-gray-300 text-primary-600 focus:ring-primary-500 dark:border-gray-600"
        type="checkbox"
        onChange={() => toggleDone(todo.id)}
        onPointerDown={(e) => e.stopPropagation()}
      />

      {/* Priority dot */}
      <span className={`priority-dot ${PRIORITY_CLASS[todo.priority]}`} />

      {/* Title / Edit */}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {editing ? (
          <input
            className="w-full border-b border-primary-400 bg-transparent text-sm outline-none"
            ref={inputRef}
            value={editTitle}
            onBlur={handleTitleSave}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleTitleSave();
              if (e.key === 'Escape') {
                setEditTitle(todo.title);
                setEditing(false);
              }
            }}
            onPointerDown={(e) => e.stopPropagation()}
          />
        ) : (
          <span
            className={`truncate cursor-text text-sm ${todo.done ? 'line-through' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              if (!todo.done) setEditing(true);
            }}
            onPointerDown={(e) => {
              if (!todo.done) e.stopPropagation();
            }}
          >
            {todo.title}
          </span>
        )}

        {/* Meta row */}
        <div className="flex items-center gap-1.5">
          {todo.estimatedMin > 0 && (
            <span className="text-[10px] text-[var(--muted)]">{todo.estimatedMin}분</span>
          )}
          {dDayLabel && (
            <span className={`text-[10px] font-medium ${
              dDayLabel.startsWith('D+') ? 'text-red-500' : 'text-[var(--muted)]'
            }`}>
              {dDayLabel}
            </span>
          )}
          {linkedSchedule && (
            <span className="scheduled-tag">
              배치됨 {format(new Date(linkedSchedule.startTime), 'HH:mm')}
            </span>
          )}
        </div>
      </div>

      {/* Menu */}
      <div className="relative flex-shrink-0">
        <button
          className="invisible flex h-5 w-5 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--surface-alt)] group-hover:visible"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(!menuOpen);
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          ...
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-6 z-50 rounded border bg-[var(--surface)] py-1 shadow-md">
            <button
              className="block w-full px-3 py-1 text-left text-xs text-red-500 hover:bg-[var(--surface-alt)]"
              onClick={async (e) => {
                e.stopPropagation();
                if (todo.scheduledSlot) {
                  await deleteSchedule(todo.scheduledSlot);
                }
                await deleteTodo(todo.id);
                setMenuOpen(false);
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              삭제
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

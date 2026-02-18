'use client';

import { useEffect, useMemo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useTodoStore } from '@/lib/store';
import type { Priority } from '@/types';
import DraggableTodoItem from './DraggableTodoItem';
import TodoInlineAdd from './TodoInlineAdd';

const PRIORITY_ORDER: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export default function TodoSidebar() {
  const todos = useTodoStore((s) => s.todos);
  const loadAllTodos = useTodoStore((s) => s.loadAllTodos);

  const { setNodeRef, isOver } = useDroppable({ id: 'todo-sidebar' });

  useEffect(() => {
    loadAllTodos();
  }, [loadAllTodos]);

  const sortedTodos = useMemo(() => {
    const undone = todos
      .filter((t) => !t.done)
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    const done = todos.filter((t) => t.done);
    return [...undone, ...done];
  }, [todos]);

  return (
    <div
      className={`flex h-full flex-col ${isOver ? 'drop-zone-active' : ''}`}
      ref={setNodeRef}
    >
      {/* Header with progress */}
      <div className="border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-[var(--foreground)]">할 일</h2>
          <span className="text-xs text-[var(--muted)]">
            {todos.filter((t) => t.done).length}/{todos.length} 완료
          </span>
        </div>
        {todos.length > 0 && (
          <div
            aria-label="할 일 진행률"
            aria-valuemax={todos.length}
            aria-valuemin={0}
            aria-valuenow={todos.filter((t) => t.done).length}
            className="mt-2 h-0.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"
            role="progressbar"
          >
            <div
              className="h-full bg-primary-500 transition-all"
              style={{ width: `${(todos.filter((t) => t.done).length / todos.length) * 100}%` }}
            />
          </div>
        )}
      </div>

      {/* Todo list */}
      <div className="scrollbar-thin flex-1 overflow-y-auto p-2">
        {sortedTodos.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-xs text-[var(--muted)]">아직 할 일이 없습니다</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {sortedTodos.map((todo) => (
              <DraggableTodoItem key={todo.id} todo={todo} />
            ))}
          </div>
        )}
      </div>

      {/* Inline add */}
      <TodoInlineAdd />
    </div>
  );
}

'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  pointerWithin,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useScheduleStore, useTodoStore, useUIStore } from '@/lib/store';
import Header from '@/components/common/Header';
import Timeline, { SLOT_HEIGHT, PX_PER_MIN } from '@/components/Timeline/Timeline';
import TodoSidebar from '@/components/Todo/TodoSidebar';
import NotificationManager from '@/components/common/NotificationManager';
import type { Schedule, DragData, Todo } from '@/types';

const WeekTimeline = dynamic(() => import('@/components/Timeline/WeekTimeline'), { ssr: false });
const MonthTimeline = dynamic(() => import('@/components/Timeline/MonthTimeline'), { ssr: false });
const ScheduleModal = dynamic(() => import('@/components/Schedule/ScheduleModal'), { ssr: false });

function createDummySchedules(): Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'>[] {
  const today = new Date();
  const time = (hour: number, minute: number) => {
    const d = new Date(today);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  return [
    {
      title: '팀 스탠드업',
      startTime: time(9, 0),
      endTime: time(9, 30),
      type: 'meeting',
      category: '회의',
      repeat: null,
      alerts: [],
      source: '매일 9시 팀 스탠드업',
      isAllDay: false,
      color: '',
    },
    {
      title: '프론트엔드 개발',
      startTime: time(10, 0),
      endTime: time(12, 0),
      type: 'focus',
      category: '개발',
      repeat: null,
      alerts: [],
      source: '10시부터 12시까지 프론트엔드 개발',
      isAllDay: false,
      color: '',
    },
    {
      title: 'PR 코드 리뷰',
      startTime: time(14, 0),
      endTime: time(15, 0),
      type: 'task',
      category: '리뷰',
      repeat: null,
      alerts: [],
      source: '2시에 PR 코드 리뷰',
      isAllDay: false,
      color: '',
    },
    {
      title: '산책 & 휴식',
      startTime: time(16, 0),
      endTime: time(16, 30),
      type: 'break',
      category: '개인',
      repeat: null,
      alerts: [],
      source: '4시에 산책',
      isAllDay: false,
      color: '',
    },
  ];
}

function findNearestFreeSlot(
  intendedStartMin: number,
  durationMin: number,
  schedules: Schedule[],
  excludeId?: string,
): number {
  const occupied = schedules
    .filter((s) => s.id !== excludeId && !s.isAllDay)
    .map((s) => {
      const st = new Date(s.startTime);
      const et = new Date(s.endTime);
      return {
        start: st.getHours() * 60 + st.getMinutes(),
        end: et.getHours() * 60 + et.getMinutes(),
      };
    })
    .sort((a, b) => a.start - b.start);

  const isFree = (startMin: number) => {
    const endMin = startMin + durationMin;
    if (startMin < 0 || endMin > 24 * 60) return false;
    return !occupied.some((o) => startMin < o.end && endMin > o.start);
  };

  if (isFree(intendedStartMin)) return intendedStartMin;

  // Search outward from intended position in 30-min steps
  for (let offset = 30; offset < 24 * 60; offset += 30) {
    if (isFree(intendedStartMin + offset)) return intendedStartMin + offset;
    if (isFree(intendedStartMin - offset)) return intendedStartMin - offset;
  }

  return intendedStartMin;
}

export default function Home() {
  const loadSchedules = useScheduleStore((s) => s.loadSchedules);
  const addSchedule = useScheduleStore((s) => s.addSchedule);
  const updateSchedule = useScheduleStore((s) => s.updateSchedule);
  const deleteSchedule = useScheduleStore((s) => s.deleteSchedule);
  const selectedDate = useScheduleStore((s) => s.selectedDate);
  const addTodo = useTodoStore((s) => s.addTodo);
  const updateTodo = useTodoStore((s) => s.updateTodo);
  const currentView = useUIStore((s) => s.currentView);
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const setScrollToTime = useUIStore((s) => s.setScrollToTime);
  const initialized = useRef(false);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const pointerPosRef = useRef({ x: 0, y: 0 });

  const [dragHighlight, setDragHighlight] = useState<{
    startSlot: number;
    endSlot: number;
  } | null>(null);
  const highlightRef = useRef(dragHighlight);
  highlightRef.current = dragHighlight;

  const [activeTodo, setActiveTodo] = useState<Todo | null>(null);

  // Track real-time pointer position for accurate DnD calculations
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointermove', onPointerMove);
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const init = async () => {
      await loadSchedules(new Date());
      const { schedules } = useScheduleStore.getState();
      if (schedules.length === 0) {
        const dummies = createDummySchedules();
        for (const s of dummies) {
          const created = await addSchedule(s);
          const durationMin = Math.round(
            (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60_000,
          );
          await addTodo({
            title: s.title,
            done: false,
            estimatedMin: durationMin,
            priority: 'medium',
            scheduledSlot: created.id,
            dueDate: s.startTime instanceof Date ? s.startTime : new Date(s.startTime),
          });
        }
      }
    };
    init();
  }, [loadSchedules, addSchedule, addTodo]);

  // ─── DnD Sensors ──────────────────────────────────────

  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: { distance: 5 },
  });

  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 200, tolerance: 5 },
  });

  const keyboardSensor = useSensor(KeyboardSensor, {
    coordinateGetter(event, { currentCoordinates }) {
      switch (event.code) {
        case 'ArrowUp':
          return { x: currentCoordinates.x, y: currentCoordinates.y - SLOT_HEIGHT };
        case 'ArrowDown':
          return { x: currentCoordinates.x, y: currentCoordinates.y + SLOT_HEIGHT };
        default:
          return undefined;
      }
    },
  });

  const sensors = useSensors(mouseSensor, touchSensor, keyboardSensor);

  // ─── DnD Handlers ─────────────────────────────────────

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current as DragData | undefined;
    if (data?.type === 'todo-to-timeline') {
      setActiveTodo(data.todo);
    }
  }, []);

  const handleDragMove = useCallback((event: DragMoveEvent) => {
    const data = event.active.data.current as DragData | undefined;
    if (!data) return;

    if (data.type === 'move' || data.type === 'resize') {
      const snappedSlots = Math.round(event.delta.y / SLOT_HEIGHT);
      const st = new Date(data.schedule.startTime);
      const et = new Date(data.schedule.endTime);
      const ss = st.getHours() * 2 + Math.floor(st.getMinutes() / 30);
      const es = et.getHours() * 2 + Math.floor(et.getMinutes() / 30);

      const newStart = data.type === 'move' ? ss + snappedSlots : ss;
      const newEnd = data.type === 'move' ? es + snappedSlots : Math.max(es + snappedSlots, ss + 1);

      const prev = highlightRef.current;
      if (prev && prev.startSlot === newStart && prev.endSlot === newEnd) return;
      setDragHighlight({ startSlot: newStart, endSlot: newEnd });
    }

    if (data.type === 'todo-to-timeline') {
      if (event.over?.id === 'timeline-grid') {
        const gridEl = gridRef.current;
        if (!gridEl) return;
        const gridRect = gridEl.getBoundingClientRect();

        const relativeY = pointerPosRef.current.y - gridRect.top;
        const dropMinutes = relativeY / PX_PER_MIN;
        const snappedMinutes = Math.round(dropMinutes / 30) * 30;
        const durationMin = data.todo.estimatedMin || 30;
        const clampedMinutes = Math.max(0, Math.min(snappedMinutes, 24 * 60 - durationMin));

        // Show highlight at the resolved position (with conflict avoidance)
        const { schedules: currentSchedules } = useScheduleStore.getState();
        const adjustedMinutes = findNearestFreeSlot(
          clampedMinutes,
          durationMin,
          currentSchedules,
          data.todo.scheduledSlot ?? undefined,
        );

        const startSlot = Math.floor(adjustedMinutes / 30);
        const endSlot = Math.min(startSlot + Math.ceil(durationMin / 30), 48);

        const prev = highlightRef.current;
        if (prev && prev.startSlot === startSlot && prev.endSlot === endSlot) return;
        setDragHighlight({ startSlot, endSlot });
      } else {
        if (highlightRef.current) setDragHighlight(null);
      }
    }
  }, []);

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      setDragHighlight(null);
      setActiveTodo(null);

      const data = event.active.data.current as DragData | undefined;
      if (!data) return;

      const overId = event.over?.id as string | undefined;

      // ─── Schedule move/resize ────────────────────────
      if (data.type === 'move' || data.type === 'resize') {
        // Drag schedule to sidebar → unlink and delete
        if (overId === 'todo-sidebar') {
          deleteSchedule(data.schedule.id);
          return;
        }

        const snappedDeltaY = Math.round(event.delta.y / SLOT_HEIGHT) * SLOT_HEIGHT;
        const deltaMinutes = (snappedDeltaY / SLOT_HEIGHT) * 30;
        if (deltaMinutes === 0) return;

        const startTime = new Date(data.schedule.startTime);
        const endTime = new Date(data.schedule.endTime);

        if (data.type === 'move') {
          const newStart = new Date(startTime.getTime() + deltaMinutes * 60_000);
          const newEnd = new Date(endTime.getTime() + deltaMinutes * 60_000);
          const newStartMin = newStart.getHours() * 60 + newStart.getMinutes();
          const newEndMin = newEnd.getHours() * 60 + newEnd.getMinutes();
          if (newStartMin < 0 || newEndMin > 24 * 60) return;
          updateSchedule(data.schedule.id, { startTime: newStart, endTime: newEnd });
          setScrollToTime(newStart);
        } else {
          const newEnd = new Date(endTime.getTime() + deltaMinutes * 60_000);
          const duration = (newEnd.getTime() - startTime.getTime()) / 60_000;
          if (duration < 30) return;
          updateSchedule(data.schedule.id, { endTime: newEnd });
        }
        return;
      }

      // ─── Todo to timeline ────────────────────────────
      if (data.type === 'todo-to-timeline' && overId === 'timeline-grid') {
        const gridEl = gridRef.current;
        if (!gridEl) return;

        // Calculate drop position in minutes
        // getBoundingClientRect() already accounts for scroll, so no scrollTop needed
        const gridRect = gridEl.getBoundingClientRect();
        const scrollContainer = gridEl.closest('.overflow-y-auto') as HTMLElement | null;
        const relativeY = pointerPosRef.current.y - gridRect.top;

        const dropMinutes = relativeY / PX_PER_MIN;
        // Snap to 30-min grid
        const snappedMinutes = Math.round(dropMinutes / 30) * 30;
        const durationMin = data.todo.estimatedMin || 30;
        const clampedMinutes = Math.max(0, Math.min(snappedMinutes, 24 * 60 - durationMin));

        // Find nearest free slot if the target conflicts with existing schedules
        const { schedules: currentSchedules } = useScheduleStore.getState();
        const adjustedMinutes = findNearestFreeSlot(
          clampedMinutes,
          durationMin,
          currentSchedules,
          data.todo.scheduledSlot ?? undefined,
        );

        const startTime = new Date(selectedDate);
        startTime.setHours(Math.floor(adjustedMinutes / 60), adjustedMinutes % 60, 0, 0);
        const endTime = new Date(startTime.getTime() + durationMin * 60_000);

        // Save scroll position before async ops (re-renders may reset it)
        const savedScrollTop = scrollContainer?.scrollTop ?? 0;

        if (data.todo.scheduledSlot) {
          // Already placed — move existing schedule instead of creating duplicate
          await updateSchedule(data.todo.scheduledSlot, { startTime, endTime });
        } else {
          // Create new schedule from todo
          const created = await addSchedule({
            title: data.todo.title,
            startTime,
            endTime,
            type: 'task',
            category: '개발',
            repeat: null,
            alerts: [],
            source: data.todo.title,
            isAllDay: false,
            color: '',
          });
          // Link todo to the schedule
          await updateTodo(data.todo.id, { scheduledSlot: created.id });
        }

        // Restore scroll position, then smooth-scroll to placed schedule
        if (scrollContainer) {
          scrollContainer.scrollTop = savedScrollTop;
          const targetTop = Math.max(0, adjustedMinutes * PX_PER_MIN - 100);
          requestAnimationFrame(() => {
            scrollContainer.scrollTo({ top: targetTop, behavior: 'smooth' });
          });
        }
      }
    },
    [selectedDate, addSchedule, updateSchedule, deleteSchedule, updateTodo, setScrollToTime],
  );

  const handleDragCancel = useCallback(() => {
    setDragHighlight(null);
    setActiveTodo(null);
  }, []);

  const renderMainContent = () => {
    switch (currentView) {
      case 'week':
        return <WeekTimeline />;
      case 'month':
        return <MonthTimeline />;
      default:
        return <Timeline dragHighlight={dragHighlight} gridRef={gridRef} />;
    }
  };

  const isDayView = currentView === 'day';

  return (
    <div className="flex h-screen flex-col">
      <Header />

      {isDayView ? (
        <DndContext
          collisionDetection={pointerWithin}
          sensors={sensors}
          onDragCancel={handleDragCancel}
          onDragEnd={handleDragEnd}
          onDragMove={handleDragMove}
          onDragStart={handleDragStart}
        >
          <div className="flex flex-1 overflow-hidden">
            <main className="flex-1 overflow-hidden">
              {renderMainContent()}
            </main>

            {/* Desktop sidebar */}
            <aside className="hidden w-[30%] min-w-[280px] border-l lg:block">
              <TodoSidebar />
            </aside>
          </div>

          {/* Mobile sidebar overlay */}
          {sidebarOpen && (
            <>
              <div
                className="fixed inset-0 z-20 bg-black/20 lg:hidden"
                role="presentation"
                onClick={toggleSidebar}
              />
              <aside className="fixed bottom-0 right-0 top-12 z-30 w-80 border-l bg-[var(--background)] lg:hidden">
                <TodoSidebar />
              </aside>
            </>
          )}

          {/* DragOverlay for todo items */}
          <DragOverlay>
            {activeTodo && (
              <div className="rounded-[2px] border border-primary-400 bg-[var(--surface)] px-3 py-2 text-sm shadow-lg">
                <span className="font-medium">{activeTodo.title}</span>
                {activeTodo.estimatedMin > 0 && (
                  <span className="ml-2 text-xs text-[var(--muted)]">{activeTodo.estimatedMin}분</span>
                )}
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 overflow-hidden">
            {renderMainContent()}
          </main>

          {/* Desktop sidebar */}
          <aside className="hidden w-[30%] min-w-[280px] border-l lg:block">
            <TodoSidebar />
          </aside>

          {/* Mobile sidebar overlay */}
          {sidebarOpen && (
            <>
              <div
                className="fixed inset-0 z-20 bg-black/20 lg:hidden"
                role="presentation"
                onClick={toggleSidebar}
              />
              <aside className="fixed bottom-0 right-0 top-12 z-30 w-80 border-l bg-[var(--background)] lg:hidden">
                <TodoSidebar />
              </aside>
            </>
          )}
        </div>
      )}

      <ScheduleModal />
      <NotificationManager />
    </div>
  );
}

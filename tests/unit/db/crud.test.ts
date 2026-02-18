import { describe, it, expect, beforeEach } from 'vitest';
import {
  db,
  addSchedule,
  getSchedule,
  updateSchedule,
  deleteSchedule,
  getSchedulesByDate,
  addTodo,
  getTodo,
  updateTodo,
  deleteTodo,
  getTodosByDate,
  getAllTodos,
  getSetting,
  setSetting,
} from '@/lib/db';

// ─── Setup ──────────────────────────────────────────────

beforeEach(async () => {
  await db.schedules.clear();
  await db.todos.clear();
  await db.settings.clear();
});

// ─── Schedule CRUD ──────────────────────────────────────

describe('Schedule CRUD', () => {
  const baseSchedule = {
    title: '테스트 일정',
    startTime: new Date(2026, 1, 18, 10, 0),
    endTime: new Date(2026, 1, 18, 11, 0),
    type: 'meeting' as const,
    category: '회의',
    repeat: null,
    alerts: [],
    source: '10시 회의',
    isAllDay: false,
    color: '',
  };

  it('addSchedule → id, createdAt, updatedAt 자동 생성', async () => {
    const record = await addSchedule(baseSchedule);
    expect(record.id).toBeDefined();
    expect(record.id.length).toBeGreaterThan(0);
    expect(record.createdAt).toBeInstanceOf(Date);
    expect(record.updatedAt).toBeInstanceOf(Date);
    expect(record.title).toBe('테스트 일정');
  });

  it('getSchedule → 저장된 데이터 조회', async () => {
    const created = await addSchedule(baseSchedule);
    const fetched = await getSchedule(created.id);
    expect(fetched).toBeDefined();
    expect(fetched!.id).toBe(created.id);
    expect(fetched!.title).toBe('테스트 일정');
  });

  it('getSchedule → 없는 id는 undefined', async () => {
    const fetched = await getSchedule('nonexistent');
    expect(fetched).toBeUndefined();
  });

  it('updateSchedule → 제목 변경', async () => {
    const created = await addSchedule(baseSchedule);
    await updateSchedule(created.id, { title: '수정된 일정' });
    const fetched = await getSchedule(created.id);
    expect(fetched!.title).toBe('수정된 일정');
    expect(fetched!.updatedAt.getTime()).toBeGreaterThanOrEqual(
      created.updatedAt.getTime(),
    );
  });

  it('deleteSchedule → 삭제 후 조회 불가', async () => {
    const created = await addSchedule(baseSchedule);
    await deleteSchedule(created.id);
    const fetched = await getSchedule(created.id);
    expect(fetched).toBeUndefined();
  });

  it('getSchedulesByDate → 해당 날짜만 조회', async () => {
    await addSchedule(baseSchedule);
    await addSchedule({
      ...baseSchedule,
      title: '다른 날 일정',
      startTime: new Date(2026, 1, 19, 10, 0),
      endTime: new Date(2026, 1, 19, 11, 0),
    });

    const results = await getSchedulesByDate(new Date(2026, 1, 18));
    expect(results.length).toBe(1);
    expect(results[0].title).toBe('테스트 일정');
  });

  it('getSchedulesByDate → 시간순 정렬', async () => {
    await addSchedule({
      ...baseSchedule,
      title: '오후 일정',
      startTime: new Date(2026, 1, 18, 14, 0),
      endTime: new Date(2026, 1, 18, 15, 0),
    });
    await addSchedule(baseSchedule); // 10시

    const results = await getSchedulesByDate(new Date(2026, 1, 18));
    expect(results.length).toBe(2);
    expect(results[0].title).toBe('테스트 일정'); // 10시 먼저
    expect(results[1].title).toBe('오후 일정');
  });
});

// ─── Todo CRUD ──────────────────────────────────────────

describe('Todo CRUD', () => {
  const baseTodo = {
    title: '테스트 할일',
    done: false,
    estimatedMin: 60,
    priority: 'medium' as const,
    scheduledSlot: null,
    dueDate: new Date(2026, 1, 18),
  };

  it('addTodo → id, createdAt 자동 생성', async () => {
    const record = await addTodo(baseTodo);
    expect(record.id).toBeDefined();
    expect(record.createdAt).toBeInstanceOf(Date);
    expect(record.title).toBe('테스트 할일');
  });

  it('getTodo → 저장된 데이터 조회', async () => {
    const created = await addTodo(baseTodo);
    const fetched = await getTodo(created.id);
    expect(fetched).toBeDefined();
    expect(fetched!.priority).toBe('medium');
  });

  it('updateTodo → done 토글', async () => {
    const created = await addTodo(baseTodo);
    await updateTodo(created.id, { done: true });
    const fetched = await getTodo(created.id);
    expect(fetched!.done).toBe(true);
  });

  it('deleteTodo → 삭제', async () => {
    const created = await addTodo(baseTodo);
    await deleteTodo(created.id);
    const fetched = await getTodo(created.id);
    expect(fetched).toBeUndefined();
  });

  it('getTodosByDate → 해당 날짜만 조회', async () => {
    await addTodo(baseTodo);
    await addTodo({
      ...baseTodo,
      title: '다른 날 할일',
      dueDate: new Date(2026, 1, 20),
    });

    const results = await getTodosByDate(new Date(2026, 1, 18));
    expect(results.length).toBe(1);
    expect(results[0].title).toBe('테스트 할일');
  });

  it('getTodosByDate(null) → dueDate null인 항목', async () => {
    await addTodo({ ...baseTodo, dueDate: null, title: '날짜없음' });
    await addTodo(baseTodo);

    const results = await getTodosByDate(null);
    expect(results.length).toBe(1);
    expect(results[0].title).toBe('날짜없음');
  });

  it('getAllTodos → 전체 조회', async () => {
    await addTodo(baseTodo);
    await addTodo({ ...baseTodo, title: '두번째' });
    await addTodo({ ...baseTodo, title: '세번째' });

    const all = await getAllTodos();
    expect(all.length).toBe(3);
  });
});

// ─── Settings CRUD ──────────────────────────────────────

describe('Settings CRUD', () => {
  it('setSetting + getSetting → 값 저장/조회', async () => {
    await setSetting('theme', 'dark');
    const value = await getSetting<string>('theme');
    expect(value).toBe('dark');
  });

  it('getSetting → 없는 키는 undefined', async () => {
    const value = await getSetting('nonexistent');
    expect(value).toBeUndefined();
  });

  it('setSetting → 덮어쓰기 (put)', async () => {
    await setSetting('theme', 'light');
    await setSetting('theme', 'dark');
    const value = await getSetting<string>('theme');
    expect(value).toBe('dark');
  });

  it('복잡한 객체 저장', async () => {
    const workingHours = { start: '09:00', end: '18:00' };
    await setSetting('workingHours', workingHours);
    const value = await getSetting<{ start: string; end: string }>('workingHours');
    expect(value).toEqual(workingHours);
  });
});

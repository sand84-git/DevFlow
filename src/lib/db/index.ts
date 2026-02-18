import Dexie, { type Table } from 'dexie';
import { startOfDay, endOfDay } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import type { Schedule, Todo } from '@/types';

// ─── Setting Record ─────────────────────────────────────

export interface SettingRecord<T = unknown> {
  key: string;
  value: T;
}

// ─── Database ───────────────────────────────────────────

class DevFlowDB extends Dexie {
  schedules!: Table<Schedule, string>;
  todos!: Table<Todo, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super('DevFlowDB');

    this.version(1).stores({
      schedules: 'id, startTime, category',
      todos: 'id, done, priority',
      settings: 'key',
    });
  }
}

export const db = new DevFlowDB();

// ─── Schedule CRUD ──────────────────────────────────────

export async function addSchedule(
  schedule: Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Schedule> {
  const now = new Date();
  const record: Schedule = {
    ...schedule,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };
  await db.schedules.add(record);
  return record;
}

export async function getSchedule(id: string): Promise<Schedule | undefined> {
  return db.schedules.get(id);
}

export async function updateSchedule(
  id: string,
  changes: Partial<Omit<Schedule, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.schedules.update(id, {
    ...changes,
    updatedAt: new Date(),
  });
}

export async function deleteSchedule(id: string): Promise<void> {
  await db.schedules.delete(id);
}

export async function getSchedulesByDate(date: Date): Promise<Schedule[]> {
  const dayStart = startOfDay(date);
  const dayEnd = endOfDay(date);

  return db.schedules
    .where('startTime')
    .between(dayStart, dayEnd, true, true)
    .sortBy('startTime');
}

export async function getSchedulesByRange(
  start: Date,
  end: Date,
): Promise<Schedule[]> {
  return db.schedules
    .where('startTime')
    .between(start, end, true, true)
    .sortBy('startTime');
}

// ─── Todo CRUD ──────────────────────────────────────────

export async function addTodo(
  todo: Omit<Todo, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Todo> {
  const now = new Date();
  const record: Todo = {
    ...todo,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };
  await db.todos.add(record);
  return record;
}

export async function getTodo(id: string): Promise<Todo | undefined> {
  return db.todos.get(id);
}

export async function updateTodo(
  id: string,
  changes: Partial<Omit<Todo, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.todos.update(id, {
    ...changes,
    updatedAt: new Date(),
  });
}

export async function deleteTodo(id: string): Promise<void> {
  await db.todos.delete(id);
}

export async function getTodosByDate(date: Date | null): Promise<Todo[]> {
  if (date === null) {
    return db.todos.filter((todo) => todo.dueDate === null).toArray();
  }

  const dayStart = startOfDay(date);
  const dayEnd = endOfDay(date);

  return db.todos
    .filter((todo) => {
      if (!todo.dueDate) return false;
      const due = new Date(todo.dueDate);
      return due >= dayStart && due <= dayEnd;
    })
    .toArray();
}

export async function getAllTodos(): Promise<Todo[]> {
  return db.todos.toArray();
}

// ─── Settings CRUD ──────────────────────────────────────

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const record = await db.settings.get(key);
  return record?.value as T | undefined;
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}

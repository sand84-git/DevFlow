import { create } from 'zustand';
import { startOfDay } from 'date-fns';
import type { Schedule } from '@/types';
import * as db from '@/lib/db';
import { useTodoStore } from './todoStore';

interface ScheduleState {
  schedules: Schedule[];
  selectedDate: Date;
  isLoading: boolean;

  loadSchedules: (date: Date) => Promise<void>;
  loadSchedulesForRange: (start: Date, end: Date) => Promise<void>;
  addSchedule: (schedule: Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Schedule>;
  updateSchedule: (id: string, changes: Partial<Omit<Schedule, 'id' | 'createdAt'>>) => Promise<void>;
  deleteSchedule: (id: string) => Promise<void>;
  setSelectedDate: (date: Date) => void;
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  schedules: [],
  selectedDate: startOfDay(new Date()),
  isLoading: false,

  loadSchedules: async (date: Date) => {
    set({ isLoading: true });
    const schedules = await db.getSchedulesByDate(date);
    set({ schedules, selectedDate: startOfDay(date), isLoading: false });
  },

  loadSchedulesForRange: async (start: Date, end: Date) => {
    set({ isLoading: true });
    const schedules = await db.getSchedulesByRange(start, end);
    set({ schedules, isLoading: false });
  },

  addSchedule: async (schedule) => {
    const created = await db.addSchedule(schedule);
    const { selectedDate } = get();
    const schedules = await db.getSchedulesByDate(selectedDate);
    set({ schedules });
    return created;
  },

  updateSchedule: async (id, changes) => {
    await db.updateSchedule(id, changes);
    const { selectedDate } = get();
    const schedules = await db.getSchedulesByDate(selectedDate);
    set({ schedules });
  },

  deleteSchedule: async (id) => {
    // Unlink connected todo before deleting
    const { todos, updateTodo } = useTodoStore.getState();
    const linkedTodo = todos.find((t) => t.scheduledSlot === id);
    if (linkedTodo) {
      await updateTodo(linkedTodo.id, { scheduledSlot: null });
    }

    await db.deleteSchedule(id);
    const { selectedDate } = get();
    const schedules = await db.getSchedulesByDate(selectedDate);
    set({ schedules });
  },

  setSelectedDate: (date: Date) => {
    set({ selectedDate: startOfDay(date) });
  },
}));

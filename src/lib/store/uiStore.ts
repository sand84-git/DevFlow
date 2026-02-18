import { create } from 'zustand';
import type { ThemeMode, Schedule } from '@/types';

type CurrentView = 'day' | 'week' | 'month';

interface UIState {
  sidebarOpen: boolean;
  currentView: CurrentView;
  inputFocused: boolean;
  theme: ThemeMode;

  scheduleModalOpen: boolean;
  editingSchedule: Schedule | null;
  defaultStartTime: Date | null;

  scrollToTime: Date | null;

  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setView: (view: CurrentView) => void;
  setInputFocused: (focused: boolean) => void;
  setTheme: (theme: ThemeMode) => void;

  setScrollToTime: (time: Date | null) => void;

  openCreateModal: (startTime?: Date) => void;
  openEditModal: (schedule: Schedule) => void;
  closeScheduleModal: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: false,
  currentView: 'day',
  inputFocused: false,
  theme: 'system',

  scheduleModalOpen: false,
  editingSchedule: null,
  defaultStartTime: null,

  scrollToTime: null,

  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setView: (view) => set({ currentView: view }),
  setInputFocused: (focused) => set({ inputFocused: focused }),
  setTheme: (theme) => set({ theme }),

  setScrollToTime: (time) => set({ scrollToTime: time }),

  openCreateModal: (startTime) =>
    set({ scheduleModalOpen: true, editingSchedule: null, defaultStartTime: startTime ?? null }),
  openEditModal: (schedule) =>
    set({ scheduleModalOpen: true, editingSchedule: schedule, defaultStartTime: null }),
  closeScheduleModal: () =>
    set({ scheduleModalOpen: false, editingSchedule: null, defaultStartTime: null }),
}));

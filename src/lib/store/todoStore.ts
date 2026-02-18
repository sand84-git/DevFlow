import { create } from 'zustand';
import type { Todo } from '@/types';
import * as db from '@/lib/db';

interface TodoState {
  todos: Todo[];
  isLoading: boolean;

  loadTodos: (date?: Date | null) => Promise<void>;
  loadAllTodos: () => Promise<void>;
  addTodo: (todo: Omit<Todo, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Todo>;
  updateTodo: (id: string, changes: Partial<Omit<Todo, 'id' | 'createdAt'>>) => Promise<void>;
  deleteTodo: (id: string) => Promise<void>;
  toggleDone: (id: string) => Promise<void>;
}

export const useTodoStore = create<TodoState>((set, get) => ({
  todos: [],
  isLoading: false,

  loadTodos: async (date: Date | null = null) => {
    set({ isLoading: true });
    const todos = await db.getTodosByDate(date);
    set({ todos, isLoading: false });
  },

  loadAllTodos: async () => {
    set({ isLoading: true });
    const todos = await db.getAllTodos();
    set({ todos, isLoading: false });
  },

  addTodo: async (todo) => {
    const created = await db.addTodo(todo);
    set((state) => ({ todos: [...state.todos, created] }));
    return created;
  },

  updateTodo: async (id, changes) => {
    await db.updateTodo(id, changes);
    set((state) => ({
      todos: state.todos.map((t) =>
        t.id === id ? { ...t, ...changes, updatedAt: new Date() } : t,
      ),
    }));
  },

  deleteTodo: async (id) => {
    await db.deleteTodo(id);
    set((state) => ({ todos: state.todos.filter((t) => t.id !== id) }));
  },

  toggleDone: async (id) => {
    const todo = get().todos.find((t) => t.id === id);
    if (!todo) return;
    const done = !todo.done;
    await db.updateTodo(id, { done });
    set((state) => ({
      todos: state.todos.map((t) =>
        t.id === id ? { ...t, done, updatedAt: new Date() } : t,
      ),
    }));
  },
}));

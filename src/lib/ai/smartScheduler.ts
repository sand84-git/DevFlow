import { startOfDay, addMinutes, isAfter, isBefore, max, min } from 'date-fns';
import type {
  Schedule,
  Todo,
  WorkingHours,
  FreeSlot,
  FindFreeSlotsOptions,
  PlacementSuggestion,
  SuggestPlacementOptions,
  SmartScheduleResult,
} from '@/types';

// ─── Helpers ────────────────────────────────────────────

function timeToDate(base: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = startOfDay(base);
  return addMinutes(d, h * 60 + m);
}

function minutesBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 60_000;
}

interface OccupiedBlock {
  start: Date;
  end: Date;
}

// ─── findFreeSlots ──────────────────────────────────────

export function findFreeSlots(
  schedules: Schedule[],
  workingHours: WorkingHours,
  options?: FindFreeSlotsOptions,
): FreeSlot[] {
  const excludeLunch = options?.excludeLunch ?? true;
  const meetingBuffer = options?.meetingBuffer ?? 15;

  // Determine base date from schedules or today
  const baseDate = schedules.length > 0
    ? startOfDay(new Date(schedules[0].startTime))
    : startOfDay(new Date());

  const workStart = timeToDate(baseDate, workingHours.start);
  const workEnd = timeToDate(baseDate, workingHours.end);

  // Build occupied blocks from schedules
  const occupied: OccupiedBlock[] = schedules.map((s) => {
    const start = new Date(s.startTime);
    const end = new Date(s.endTime);
    // Add buffer after meetings
    const bufferedEnd = s.type === 'meeting'
      ? addMinutes(end, meetingBuffer)
      : end;
    return { start, end: bufferedEnd };
  });

  // Add lunch block if excluded
  if (excludeLunch) {
    occupied.push({
      start: timeToDate(baseDate, '12:00'),
      end: timeToDate(baseDate, '13:00'),
    });
  }

  // Sort by start time
  occupied.sort((a, b) => a.start.getTime() - b.start.getTime());

  // Merge overlapping blocks
  const merged: OccupiedBlock[] = [];
  for (const block of occupied) {
    const last = merged[merged.length - 1];
    if (last && !isAfter(block.start, last.end)) {
      last.end = max([last.end, block.end]);
    } else {
      merged.push({ start: block.start, end: block.end });
    }
  }

  // Find gaps within working hours
  const slots: FreeSlot[] = [];
  let cursor = workStart;

  for (const block of merged) {
    const blockStart = max([block.start, workStart]);
    const blockEnd = min([block.end, workEnd]);

    if (isAfter(blockStart, cursor)) {
      const gapEnd = min([blockStart, workEnd]);
      const dur = minutesBetween(cursor, gapEnd);
      if (dur >= 15) {
        slots.push({ start: new Date(cursor), end: new Date(gapEnd), durationMin: dur });
      }
    }
    cursor = max([cursor, blockEnd]);
  }

  // Gap after last occupied block
  if (isBefore(cursor, workEnd)) {
    const dur = minutesBetween(cursor, workEnd);
    if (dur >= 15) {
      slots.push({ start: new Date(cursor), end: new Date(workEnd), durationMin: dur });
    }
  }

  return slots;
}

// ─── suggestTodoPlacement ───────────────────────────────

const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

export function suggestTodoPlacement(
  todos: Todo[],
  freeSlots: FreeSlot[],
  options?: SuggestPlacementOptions,
): SmartScheduleResult {
  const focusPref = options?.focusTimePreference ?? 'morning';

  // Filter: not done, not already scheduled
  const candidates = todos
    .filter((t) => !t.done && !t.scheduledSlot)
    .sort((a, b) => {
      const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (pDiff !== 0) return pDiff;
      return b.estimatedMin - a.estimatedMin; // larger first within same priority
    });

  // Mutable slot tracking
  const slotState = freeSlots.map((s) => ({
    ...s,
    remainingMin: s.durationMin,
    nextStart: new Date(s.start),
  }));

  const placements: PlacementSuggestion[] = [];
  const unplaced: Todo[] = [];

  for (const todo of candidates) {
    const duration = todo.estimatedMin || 30;
    const placed = tryPlace(todo, duration, slotState, focusPref, placements);
    if (!placed) {
      unplaced.push(todo);
    }
  }

  return { placements, unplaced };
}

interface MutableSlot {
  start: Date;
  end: Date;
  durationMin: number;
  remainingMin: number;
  nextStart: Date;
}

function tryPlace(
  todo: Todo,
  duration: number,
  slots: MutableSlot[],
  focusPref: string,
  placements: PlacementSuggestion[],
): boolean {
  // Strategy 1: High priority → morning slot (before 12:00)
  if (todo.priority === 'high' && focusPref !== 'none') {
    const preferMorning = focusPref === 'morning';
    const cutoffHour = preferMorning ? 12 : 17;
    const morningSlot = slots.find(
      (s) => s.remainingMin >= duration && s.nextStart.getHours() < cutoffHour,
    );
    if (morningSlot) {
      place(todo, morningSlot, duration, placements, '높은 우선순위 - 오전 집중 시간 배치');
      return true;
    }
  }

  // Strategy 2: Long tasks (120min+) → longest continuous slot
  if (duration >= 120) {
    const sorted = [...slots].filter((s) => s.remainingMin >= duration)
      .sort((a, b) => b.remainingMin - a.remainingMin);
    if (sorted.length > 0) {
      place(todo, sorted[0], duration, placements, '장시간 작업 - 가장 긴 연속 시간에 배치');
      return true;
    }
  }

  // Strategy 3: Short tasks (≤30min) → prefer short gaps (≤60min)
  if (duration <= 30) {
    const shortGap = slots.find(
      (s) => s.remainingMin >= duration && s.remainingMin <= 60,
    );
    if (shortGap) {
      place(todo, shortGap, duration, placements, '짧은 작업 - 틈새 시간 활용');
      return true;
    }
  }

  // Strategy 4: First fit (greedy)
  const fit = slots.find((s) => s.remainingMin >= duration);
  if (fit) {
    const reason = todo.priority === 'high'
      ? '높은 우선순위 - 가용 시간 배치'
      : todo.priority === 'low'
        ? '낮은 우선순위 - 남은 시간 배치'
        : '빈 시간에 순서대로 배치';
    place(todo, fit, duration, placements, reason);
    return true;
  }

  return false;
}

function place(
  todo: Todo,
  slot: MutableSlot,
  duration: number,
  placements: PlacementSuggestion[],
  reason: string,
): void {
  const startTime = new Date(slot.nextStart);
  const endTime = addMinutes(startTime, duration);

  placements.push({ todo, startTime, endTime, reason });

  slot.nextStart = endTime;
  slot.remainingMin -= duration;
}

// ─── findConflicts ──────────────────────────────────────

export function findConflicts(
  newStart: Date,
  newEnd: Date,
  existing: Schedule[],
): Schedule[] {
  return existing.filter((s) => {
    const sStart = new Date(s.startTime);
    const sEnd = new Date(s.endTime);
    return isBefore(sStart, newEnd) && isAfter(sEnd, newStart);
  });
}

// ─── suggestAlternatives ────────────────────────────────

export function suggestAlternatives(
  durationMin: number,
  schedules: Schedule[],
  workingHours: WorkingHours,
  count = 3,
): { start: Date; end: Date }[] {
  const slots = findFreeSlots(schedules, workingHours, {
    excludeLunch: true,
    meetingBuffer: 0,
  });

  const now = new Date();

  return slots
    .filter((s) => s.durationMin >= durationMin)
    .sort((a, b) => {
      const aDist = Math.abs(a.start.getTime() - now.getTime());
      const bDist = Math.abs(b.start.getTime() - now.getTime());
      return aDist - bDist;
    })
    .slice(0, count)
    .map((s) => ({ start: s.start, end: addMinutes(s.start, durationMin) }));
}

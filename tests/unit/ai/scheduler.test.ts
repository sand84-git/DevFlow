import { describe, it, expect } from 'vitest';
import {
  findFreeSlots,
  suggestTodoPlacement,
  findConflicts,
  suggestAlternatives,
} from '@/lib/ai/smartScheduler';
import type { Schedule, Todo, WorkingHours, FreeSlot } from '@/types';

// ─── Helpers ────────────────────────────────────────────

const WORKING_HOURS: WorkingHours = { start: '09:00', end: '18:00' };

function makeDate(hour: number, minute = 0): Date {
  const d = new Date(2026, 1, 18); // 2026-02-18
  d.setHours(hour, minute, 0, 0);
  return d;
}

function makeSchedule(
  startHour: number,
  endHour: number,
  overrides?: Partial<Schedule>,
): Schedule {
  return {
    id: `s-${startHour}-${endHour}`,
    title: `일정 ${startHour}-${endHour}`,
    startTime: makeDate(startHour),
    endTime: makeDate(endHour),
    type: 'task',
    category: '개발',
    repeat: null,
    alerts: [],
    source: '',
    isAllDay: false,
    color: '',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeTodo(
  title: string,
  estimatedMin: number,
  priority: 'high' | 'medium' | 'low' = 'medium',
): Todo {
  return {
    id: `t-${title}`,
    title,
    done: false,
    estimatedMin,
    priority,
    scheduledSlot: null,
    dueDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

// ─── findFreeSlots ──────────────────────────────────────

describe('findFreeSlots', () => {
  it('빈 일정 → 점심 제외 전체 워킹아워', () => {
    const slots = findFreeSlots([], WORKING_HOURS);
    // 09:00~12:00 + 13:00~18:00
    expect(slots.length).toBe(2);
    const totalMin = slots.reduce((sum, s) => sum + s.durationMin, 0);
    expect(totalMin).toBe(480); // 8시간 = 480분 (점심 제외)
  });

  it('점심 포함 옵션', () => {
    const slots = findFreeSlots([], WORKING_HOURS, { excludeLunch: false });
    expect(slots.length).toBe(1);
    expect(slots[0].durationMin).toBe(540); // 9시간 = 540분
  });

  it('일정 사이 빈 슬롯 찾기', () => {
    const schedules = [
      makeSchedule(10, 11),
      makeSchedule(14, 16),
    ];
    const slots = findFreeSlots(schedules, WORKING_HOURS);
    // 09:00~10:00, 11:00~12:00, 13:00~14:00, 16:00~18:00
    expect(slots.length).toBe(4);
  });

  it('미팅 후 버퍼 적용', () => {
    const schedules = [
      makeSchedule(10, 11, { type: 'meeting' }),
    ];
    const slots = findFreeSlots(schedules, WORKING_HOURS, { meetingBuffer: 15 });
    // 09:00~10:00, 11:15~12:00, 13:00~18:00
    const secondSlot = slots.find(
      (s) => s.start.getHours() === 11,
    );
    expect(secondSlot).toBeDefined();
    expect(secondSlot!.start.getMinutes()).toBe(15);
  });

  it('겹치는 일정 병합', () => {
    const schedules = [
      makeSchedule(10, 12),
      makeSchedule(11, 13), // 겹침
    ];
    const slots = findFreeSlots(schedules, WORKING_HOURS);
    // 09:00~10:00, 14:00~18:00 (점심+병합 일정)
    const noSlotAt11 = slots.every(
      (s) => !(s.start.getHours() >= 10 && s.start.getHours() < 13),
    );
    expect(noSlotAt11).toBe(true);
  });

  it('15분 미만 슬롯 제외', () => {
    const schedules = [
      makeSchedule(9, 12),
      // 점심 12:00~13:00
      makeSchedule(13, 18),
    ];
    const slots = findFreeSlots(schedules, WORKING_HOURS);
    expect(slots.length).toBe(0);
  });
});

// ─── suggestTodoPlacement ───────────────────────────────

describe('suggestTodoPlacement', () => {
  const baseSlots: FreeSlot[] = [
    { start: makeDate(9), end: makeDate(12), durationMin: 180 },
    { start: makeDate(13), end: makeDate(18), durationMin: 300 },
  ];

  it('우선순위 높은 것 먼저 배치', () => {
    const todos = [
      makeTodo('낮은 우선순위', 60, 'low'),
      makeTodo('높은 우선순위', 60, 'high'),
    ];
    const result = suggestTodoPlacement(todos, baseSlots);
    expect(result.placements.length).toBe(2);
    expect(result.placements[0].todo.title).toBe('높은 우선순위');
  });

  it('높은 우선순위 → 오전 슬롯 배치', () => {
    const todos = [makeTodo('긴급 작업', 60, 'high')];
    const result = suggestTodoPlacement(todos, baseSlots, {
      focusTimePreference: 'morning',
    });
    expect(result.placements.length).toBe(1);
    expect(result.placements[0].startTime.getHours()).toBeLessThan(12);
  });

  it('장시간 작업 → 가장 긴 슬롯', () => {
    const todos = [makeTodo('장시간 개발', 150, 'medium')];
    const result = suggestTodoPlacement(todos, baseSlots);
    expect(result.placements.length).toBe(1);
    // 300분 슬롯(13:00~18:00)에 배치
    expect(result.placements[0].startTime.getHours()).toBe(13);
  });

  it('짧은 작업 → 짧은 갭 활용', () => {
    const shortSlots: FreeSlot[] = [
      { start: makeDate(9), end: makeDate(9, 45), durationMin: 45 },
      { start: makeDate(13), end: makeDate(18), durationMin: 300 },
    ];
    const todos = [makeTodo('짧은 작업', 30, 'medium')];
    const result = suggestTodoPlacement(todos, shortSlots);
    expect(result.placements.length).toBe(1);
    // 45분 짧은 갭에 우선 배치
    expect(result.placements[0].startTime.getHours()).toBe(9);
  });

  it('슬롯 부족 시 unplaced 반환', () => {
    const tinySlots: FreeSlot[] = [
      { start: makeDate(9), end: makeDate(9, 30), durationMin: 30 },
    ];
    const todos = [
      makeTodo('작업1', 20, 'high'),
      makeTodo('작업2', 60, 'medium'),
    ];
    const result = suggestTodoPlacement(todos, tinySlots);
    expect(result.placements.length).toBe(1);
    expect(result.unplaced.length).toBe(1);
  });

  it('완료된 todo 제외', () => {
    const todos: Todo[] = [
      { ...makeTodo('완료됨', 60), done: true },
      makeTodo('미완료', 60),
    ];
    const result = suggestTodoPlacement(todos, baseSlots);
    expect(result.placements.length).toBe(1);
    expect(result.placements[0].todo.title).toBe('미완료');
  });

  it('이미 배치된 todo 제외', () => {
    const todos: Todo[] = [
      { ...makeTodo('이미 배치', 60), scheduledSlot: 'some-id' },
      makeTodo('미배치', 60),
    ];
    const result = suggestTodoPlacement(todos, baseSlots);
    expect(result.placements.length).toBe(1);
    expect(result.placements[0].todo.title).toBe('미배치');
  });
});

// ─── findConflicts ──────────────────────────────────────

describe('findConflicts', () => {
  it('겹치는 일정 감지', () => {
    const existing = [
      makeSchedule(10, 12),
      makeSchedule(14, 16),
    ];
    const conflicts = findConflicts(makeDate(11), makeDate(15), existing);
    expect(conflicts.length).toBe(2);
  });

  it('겹치지 않으면 빈 배열', () => {
    const existing = [makeSchedule(10, 12)];
    const conflicts = findConflicts(makeDate(13), makeDate(14), existing);
    expect(conflicts.length).toBe(0);
  });

  it('경계값 - 끝나는 시간과 시작 시간 같으면 겹치지 않음', () => {
    const existing = [makeSchedule(10, 12)];
    const conflicts = findConflicts(makeDate(12), makeDate(13), existing);
    expect(conflicts.length).toBe(0);
  });

  it('부분 겹침 감지', () => {
    const existing = [makeSchedule(10, 12)];
    const conflicts = findConflicts(makeDate(11), makeDate(13), existing);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].id).toBe('s-10-12');
  });
});

// ─── suggestAlternatives ────────────────────────────────

describe('suggestAlternatives', () => {
  it('빈 슬롯에서 대안 시간 제안', () => {
    const schedules = [makeSchedule(10, 12)];
    const alternatives = suggestAlternatives(60, schedules, WORKING_HOURS);
    expect(alternatives.length).toBeGreaterThan(0);
    alternatives.forEach((alt) => {
      expect(alt.end.getTime() - alt.start.getTime()).toBe(60 * 60_000);
    });
  });

  it('최대 count개 반환', () => {
    const alternatives = suggestAlternatives(30, [], WORKING_HOURS, 2);
    expect(alternatives.length).toBeLessThanOrEqual(2);
  });

  it('요청 시간보다 짧은 슬롯 제외', () => {
    const schedules = [
      makeSchedule(9, 12),
      makeSchedule(13, 17, { type: 'meeting' }),
    ];
    // 버퍼 0, 점심 제외 → 12:00~13:00 없음(점심), 17:00~18:00(60분)
    const alternatives = suggestAlternatives(120, schedules, WORKING_HOURS);
    // 120분 필요한데 남은 슬롯이 60분 밖에 없으므로
    alternatives.forEach((alt) => {
      const dur = (alt.end.getTime() - alt.start.getTime()) / 60_000;
      expect(dur).toBe(120);
    });
  });
});

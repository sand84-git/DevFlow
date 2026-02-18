import { describe, it, expect } from 'vitest';
import { fallbackParse } from '@/lib/ai/fallbackParser';
import type { Schedule, Todo } from '@/types';

const BASE_DATE = '2026-02-18'; // 수요일

function parse(input: string, date = BASE_DATE) {
  return fallbackParse({ input, date });
}

describe('fallbackParser', () => {
  // ─── 시간 파싱 ────────────────────────────────────────

  describe('시간 파싱', () => {
    it('오후 2시 → 14:00', () => {
      const r = parse('오후 2시 코드리뷰');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(14);
    });

    it('오전 10시 → 10:00', () => {
      const r = parse('오전 10시 스탠드업');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(10);
    });

    it('14시 → 14:00 (24시간 형식)', () => {
      const r = parse('14시 회의');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(14);
    });

    it('2시 → 14:00 (근무시간 추론, 1-6시는 PM)', () => {
      const r = parse('2시 코드리뷰');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(14);
    });

    it('2시반 → 14:30', () => {
      const r = parse('2시반 미팅');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(14);
      expect(new Date(data.startTime!).getMinutes()).toBe(30);
    });

    it('10시 30분 → 10:30', () => {
      const r = parse('10시 30분 스크럼');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(10);
      expect(new Date(data.startTime!).getMinutes()).toBe(30);
    });

    it('점심 후 → 13:00', () => {
      const r = parse('점심 후 코드리뷰');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(13);
    });

    it('bare 오전 → 09:00', () => {
      const r = parse('오전에 디버깅');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(9);
    });

    it('bare 오후 → 14:00', () => {
      const r = parse('오후에 JIRA-1234 버그픽스 2시간');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(14);
    });
  });

  // ─── 시간 범위 & 소요시간 ─────────────────────────────

  describe('시간 범위 & 소요시간', () => {
    it('2시부터 4시까지 → 14:00~16:00', () => {
      const r = parse('2시부터 4시까지 집중 개발');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(14);
      expect(new Date(data.endTime!).getHours()).toBe(16);
    });

    it('2시간 소요 → duration 120분', () => {
      const r = parse('오후 3시 디버깅 2시간');
      const data = r.data as Partial<Schedule>;
      const start = new Date(data.startTime!);
      const end = new Date(data.endTime!);
      expect(end.getTime() - start.getTime()).toBe(120 * 60_000);
    });

    it('2시간 반 → 150분', () => {
      const r = parse('10시 개발 2시간 반');
      const data = r.data as Partial<Schedule>;
      const start = new Date(data.startTime!);
      const end = new Date(data.endTime!);
      expect(end.getTime() - start.getTime()).toBe(150 * 60_000);
    });

    it('30분 → duration 30분', () => {
      const r = parse('3시 커피 30분');
      const data = r.data as Partial<Schedule>;
      const start = new Date(data.startTime!);
      const end = new Date(data.endTime!);
      expect(end.getTime() - start.getTime()).toBe(30 * 60_000);
    });
  });

  // ─── 날짜 파싱 ────────────────────────────────────────

  describe('날짜 파싱', () => {
    it('내일 → baseDate + 1', () => {
      const r = parse('내일 2시 코드리뷰');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getDate()).toBe(19);
    });

    it('모레 → baseDate + 2', () => {
      const r = parse('모레 10시 미팅');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getDate()).toBe(20);
    });

    it('글피 → baseDate + 3', () => {
      const r = parse('글피 3시 배포');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getDate()).toBe(21);
    });

    it('다음주 금요일', () => {
      // 2026-02-18은 수요일. 다음주 금 = 2/27
      const r = parse('다음주 금요일 2시 코드리뷰');
      const data = r.data as Partial<Schedule>;
      const d = new Date(data.startTime!);
      expect(d.getDay()).toBe(5); // 금요일
      expect(d.getDate()).toBe(27);
    });

    it('2/20 → 2월 20일', () => {
      const r = parse('2/20 10시 회의');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getDate()).toBe(20);
      expect(new Date(data.startTime!).getMonth()).toBe(1); // 0-indexed
    });
  });

  // ─── 반복 패턴 ────────────────────────────────────────

  describe('반복 패턴', () => {
    it('매주 월 10시 스탠드업', () => {
      const r = parse('매주 월 10시 스탠드업');
      const data = r.data as Partial<Schedule>;
      expect(data.repeat).not.toBeNull();
      expect(data.repeat!.frequency).toBe('weekly');
      expect(data.repeat!.daysOfWeek).toContain(1); // 월=1
    });

    it('매일 → daily', () => {
      const r = parse('매일 9시 데일리 스크럼');
      const data = r.data as Partial<Schedule>;
      expect(data.repeat!.frequency).toBe('daily');
    });

    it('매주 월수금 → daysOfWeek [1,3,5]', () => {
      const r = parse('매주 월수금 10시 스탠드업');
      const data = r.data as Partial<Schedule>;
      expect(data.repeat!.frequency).toBe('weekly');
      expect(data.repeat!.daysOfWeek).toEqual([1, 3, 5]);
    });

    it('매월 15일 → monthly', () => {
      const r = parse('매월 15일 10시 월간 회의');
      const data = r.data as Partial<Schedule>;
      expect(data.repeat!.frequency).toBe('monthly');
      expect(data.repeat!.dayOfMonth).toBe(15);
    });
  });

  // ─── 개발 용어 매칭 ──────────────────────────────────

  describe('개발 용어 매칭', () => {
    it('코드리뷰 → meeting, 리뷰, 60분', () => {
      const r = parse('2시 코드리뷰');
      const data = r.data as Partial<Schedule>;
      expect(data.type).toBe('meeting');
      expect(data.category).toBe('리뷰');
      const dur = new Date(data.endTime!).getTime() - new Date(data.startTime!).getTime();
      expect(dur).toBe(60 * 60_000);
    });

    it('스탠드업 → meeting, 회의, 15분', () => {
      const r = parse('10시 스탠드업');
      const data = r.data as Partial<Schedule>;
      expect(data.type).toBe('meeting');
      expect(data.category).toBe('회의');
      const dur = new Date(data.endTime!).getTime() - new Date(data.startTime!).getTime();
      expect(dur).toBe(15 * 60_000);
    });

    it('디버깅 → focus, 개발, 120분', () => {
      const r = parse('3시 디버깅');
      const data = r.data as Partial<Schedule>;
      expect(data.type).toBe('focus');
      expect(data.category).toBe('개발');
    });

    it('점심 → break, 개인, 60분', () => {
      const r = parse('12시 점심');
      const data = r.data as Partial<Schedule>;
      expect(data.type).toBe('break');
      expect(data.category).toBe('개인');
    });
  });

  // ─── Todo 판정 ────────────────────────────────────────

  describe('Todo 판정', () => {
    it('금요일까지 API 문서 작성 해야됨 → todo', () => {
      const r = parse('금요일까지 API 문서 작성 해야됨');
      expect(r.type).toBe('todo');
      const data = r.data as Partial<Todo>;
      expect(data.done).toBe(false);
    });

    it('시간 없는 단순 작업 → todo', () => {
      const r = parse('JIRA-1234 버그 수정');
      expect(r.type).toBe('todo');
    });

    it('해야할 패턴 → todo', () => {
      const r = parse('리팩토링 해야함');
      expect(r.type).toBe('todo');
    });

    it('시간 있으면 → schedule', () => {
      const r = parse('3시 코드리뷰');
      expect(r.type).toBe('schedule');
    });
  });

  // ─── 티켓 번호 ────────────────────────────────────────

  describe('티켓 번호', () => {
    it('JIRA-1234 → 제목에 포함', () => {
      const r = parse('오후에 JIRA-1234 버그픽스 2시간');
      const data = r.data as Partial<Schedule>;
      expect(data.title).toContain('JIRA-1234');
    });

    it('FE-999 → 대문자 변환', () => {
      const r = parse('fe-999 버그 수정');
      const data = r.data as Partial<Todo>;
      expect(data.title).toContain('FE-999');
    });
  });

  // ─── Confidence ───────────────────────────────────────

  describe('confidence', () => {
    it('최대 0.6 이하', () => {
      const r = parse('내일 2시 코드리뷰');
      expect(r.confidence).toBeLessThanOrEqual(0.6);
    });

    it('날짜 정보 없으면 더 낮은 confidence', () => {
      const r = parse('코드리뷰');
      expect(r.confidence).toBeLessThan(0.5);
    });

    it('fieldConfidence 존재', () => {
      const r = parse('내일 2시 코드리뷰');
      expect(r.fieldConfidence).toBeDefined();
      expect(r.fieldConfidence.title).toBeDefined();
      expect(r.fieldConfidence.date).toBeDefined();
    });
  });

  // ─── 우선순위 ─────────────────────────────────────────

  describe('우선순위', () => {
    it('긴급 → high', () => {
      const r = parse('긴급 배포 준비');
      const data = r.data as Partial<Todo>;
      expect(data.priority).toBe('high');
    });

    it('천천히 → low', () => {
      const r = parse('천천히 문서 정리');
      const data = r.data as Partial<Todo>;
      expect(data.priority).toBe('low');
    });
  });

  // ─── 복합 케이스 ──────────────────────────────────────

  describe('복합 입력 케이스', () => {
    it('내일 2시 코드리뷰', () => {
      const r = parse('내일 2시 코드리뷰');
      expect(r.type).toBe('schedule');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getDate()).toBe(19);
      expect(new Date(data.startTime!).getHours()).toBe(14);
      expect(data.type).toBe('meeting');
    });

    it('매주 월 10시 스탠드업', () => {
      const r = parse('매주 월 10시 스탠드업');
      expect(r.type).toBe('schedule');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(10);
      expect(data.repeat!.frequency).toBe('weekly');
      expect(data.type).toBe('meeting');
    });

    it('오후에 JIRA-1234 버그픽스 2시간', () => {
      const r = parse('오후에 JIRA-1234 버그픽스 2시간');
      expect(r.type).toBe('schedule');
      const data = r.data as Partial<Schedule>;
      expect(new Date(data.startTime!).getHours()).toBe(14);
      expect(data.title).toContain('JIRA-1234');
      expect(data.type).toBe('focus');
      const dur = new Date(data.endTime!).getTime() - new Date(data.startTime!).getTime();
      expect(dur).toBe(120 * 60_000);
    });

    it('금요일까지 API 문서 작성 해야됨', () => {
      const r = parse('금요일까지 API 문서 작성 해야됨');
      expect(r.type).toBe('todo');
      const data = r.data as Partial<Todo>;
      expect(data.dueDate).toBeDefined();
      expect(new Date(data.dueDate!).getDay()).toBe(5); // 금요일
    });

    it('시간 없는 작업 → todo, 기본 소요시간 적용', () => {
      const r = parse('디버깅');
      expect(r.type).toBe('todo');
      const data = r.data as Partial<Todo>;
      expect(data.estimatedMin).toBe(120); // 디버깅 defaultMin
    });
  });
});

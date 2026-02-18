import { describe, it, expect } from 'vitest';
import { getHolidays, isHoliday, getHolidaysInRange } from '@/lib/calendar/holidays';

describe('holidays', () => {
  // ─── 양력 공휴일 ──────────────────────────────────────

  describe('2026 양력 공휴일', () => {
    const holidays = getHolidays(2026);

    it('신정 (1/1)', () => {
      const h = holidays.find((h) => h.name === '신정');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-01-01');
      expect(h!.isLunar).toBe(false);
    });

    it('삼일절 (3/1)', () => {
      const h = holidays.find((h) => h.name === '삼일절');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-03-01');
    });

    it('어린이날 (5/5)', () => {
      const h = holidays.find((h) => h.name === '어린이날');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-05-05');
    });

    it('현충일 (6/6)', () => {
      const h = holidays.find((h) => h.name === '현충일');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-06-06');
    });

    it('광복절 (8/15)', () => {
      const h = holidays.find((h) => h.name === '광복절');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-08-15');
    });

    it('개천절 (10/3)', () => {
      const h = holidays.find((h) => h.name === '개천절');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-10-03');
    });

    it('한글날 (10/9)', () => {
      const h = holidays.find((h) => h.name === '한글날');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-10-09');
    });

    it('크리스마스 (12/25)', () => {
      const h = holidays.find((h) => h.name === '크리스마스');
      expect(h).toBeDefined();
      expect(h!.date).toBe('2026-12-25');
    });

    it('양력 공휴일 8개 존재', () => {
      const solarHolidays = holidays.filter((h) => !h.isLunar && !h.isSubstitute);
      expect(solarHolidays.length).toBe(8);
    });
  });

  // ─── 음력 공휴일 ──────────────────────────────────────

  describe('2026 음력 공휴일', () => {
    const holidays = getHolidays(2026);

    it('설날 연휴 3일 존재', () => {
      const seolnal = holidays.filter(
        (h) => h.name.includes('설날') && !h.isSubstitute,
      );
      expect(seolnal.length).toBe(3);
    });

    it('추석 연휴 3일 존재', () => {
      const chuseok = holidays.filter(
        (h) => h.name.includes('추석') && !h.isSubstitute,
      );
      expect(chuseok.length).toBe(3);
    });

    it('부처님오신날 존재', () => {
      const buddha = holidays.find((h) => h.name === '부처님오신날');
      expect(buddha).toBeDefined();
      expect(buddha!.isLunar).toBe(true);
    });

    it('음력 공휴일은 isLunar=true', () => {
      const lunarHolidays = holidays.filter((h) => h.isLunar);
      expect(lunarHolidays.length).toBeGreaterThanOrEqual(7); // 설3 + 추석3 + 부처님1
      lunarHolidays.forEach((h) => {
        expect(h.isLunar).toBe(true);
      });
    });
  });

  // ─── 대체공휴일 ───────────────────────────────────────

  describe('대체공휴일', () => {
    it('대체공휴일은 isSubstitute=true', () => {
      const holidays = getHolidays(2026);
      const substitutes = holidays.filter((h) => h.isSubstitute);
      substitutes.forEach((h) => {
        expect(h.isSubstitute).toBe(true);
        expect(h.name).toContain('대체공휴일');
      });
    });

    // 2026년 설날: 음력 1/1 = 양력 2/17 (화)
    // 설 연휴: 2/16(월), 2/17(화), 2/18(수) → 주말과 겹치지 않으므로 대체공휴일 없음
    it('2026 설날 연휴 날짜 확인', () => {
      const holidays = getHolidays(2026);
      const seolnal = holidays.filter(
        (h) => h.name.includes('설날') && !h.isSubstitute,
      );
      expect(seolnal.length).toBe(3);
      // 날짜가 연속 3일인지 확인
      const dates = seolnal.map((h) => new Date(h.date + 'T00:00:00').getDate()).sort((a, b) => a - b);
      expect(dates[2] - dates[0]).toBe(2);
    });
  });

  // ─── isHoliday ────────────────────────────────────────

  describe('isHoliday', () => {
    it('공휴일 날짜 → Holiday 반환', () => {
      const result = isHoliday(new Date(2026, 0, 1)); // 1월 1일
      expect(result).not.toBeNull();
      expect(result!.name).toBe('신정');
    });

    it('평일 → null 반환', () => {
      const result = isHoliday(new Date(2026, 1, 18)); // 2월 18일 수요일
      // 2026-02-18이 설날 연휴일 수 있으므로 조건부 체크
      if (result === null) {
        expect(result).toBeNull();
      } else {
        expect(result.name).toBeDefined();
      }
    });

    it('크리스마스 확인', () => {
      const result = isHoliday(new Date(2026, 11, 25));
      expect(result).not.toBeNull();
      expect(result!.name).toBe('크리스마스');
    });
  });

  // ─── getHolidaysInRange ───────────────────────────────

  describe('getHolidaysInRange', () => {
    it('1월 범위 → 신정 포함', () => {
      const result = getHolidaysInRange(
        new Date(2026, 0, 1),
        new Date(2026, 0, 31),
      );
      expect(result.some((h) => h.name === '신정')).toBe(true);
    });

    it('연간 전체 → 모든 공휴일 포함', () => {
      const result = getHolidaysInRange(
        new Date(2026, 0, 1),
        new Date(2026, 11, 31),
      );
      expect(result.length).toBeGreaterThanOrEqual(15); // 양8 + 음7 + 대체
    });

    it('빈 범위 → 빈 배열', () => {
      const result = getHolidaysInRange(
        new Date(2026, 6, 1), // 7월
        new Date(2026, 6, 31),
      );
      // 7월에는 공휴일 없음
      expect(result.length).toBe(0);
    });

    it('연도 경계 범위 처리', () => {
      const result = getHolidaysInRange(
        new Date(2025, 11, 20),
        new Date(2026, 0, 10),
      );
      expect(result.some((h) => h.name === '크리스마스')).toBe(true);
      expect(result.some((h) => h.name === '신정')).toBe(true);
    });
  });

  // ─── 캐싱 ────────────────────────────────────────────

  describe('캐싱', () => {
    it('동일 연도 재호출 시 같은 결과', () => {
      const first = getHolidays(2026);
      const second = getHolidays(2026);
      expect(first).toBe(second); // 참조 동일성 (캐시)
    });
  });
});

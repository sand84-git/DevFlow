import KoreanLunarCalendar from 'korean-lunar-calendar';
import { format, getDay, addDays } from 'date-fns';
import type { Holiday } from '@/types';

// ─── Solar holidays (양력) ──────────────────────────────

interface SolarHolidayDef {
  month: number;
  day: number;
  name: string;
}

const SOLAR_HOLIDAYS: SolarHolidayDef[] = [
  { month: 1, day: 1, name: '신정' },
  { month: 3, day: 1, name: '삼일절' },
  { month: 5, day: 5, name: '어린이날' },
  { month: 6, day: 6, name: '현충일' },
  { month: 8, day: 15, name: '광복절' },
  { month: 10, day: 3, name: '개천절' },
  { month: 10, day: 9, name: '한글날' },
  { month: 12, day: 25, name: '크리스마스' },
];

// ─── Lunar holidays (음력) ──────────────────────────────

interface LunarHolidayDef {
  month: number;
  day: number;
  name: string;
  /** Offset days to also mark as holiday (e.g. [-1, 0, 1] for 설날/추석) */
  offsets: number[];
  /** Eligible for substitute holiday */
  substituteEligible: boolean;
}

const LUNAR_HOLIDAYS: LunarHolidayDef[] = [
  { month: 1, day: 1, name: '설날', offsets: [-1, 0, 1], substituteEligible: true },
  { month: 4, day: 8, name: '부처님오신날', offsets: [0], substituteEligible: false },
  { month: 8, day: 15, name: '추석', offsets: [-1, 0, 1], substituteEligible: true },
];

const LUNAR_OFFSET_NAMES: Record<string, Record<number, string>> = {
  설날: { [-1]: '설날 연휴', 0: '설날', 1: '설날 연휴' },
  추석: { [-1]: '추석 연휴', 0: '추석', 1: '추석 연휴' },
};

// ─── Helpers ────────────────────────────────────────────

function lunarToSolar(year: number, month: number, day: number): Date {
  const cal = new KoreanLunarCalendar();
  cal.setLunarDate(year, month, day, false);
  const solar = cal.getSolarCalendar();
  return new Date(solar.year, solar.month - 1, solar.day);
}

function toKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function isWeekend(date: Date): boolean {
  const dow = getDay(date);
  return dow === 0 || dow === 6;
}

// ─── Substitute holiday (대체공휴일) ────────────────────

function computeSubstituteHolidays(
  holidays: Holiday[],
  lunarDef: LunarHolidayDef,
  baseDate: Date,
): Holiday[] {
  if (!lunarDef.substituteEligible) return [];

  const holidayDates = lunarDef.offsets.map((o) => addDays(baseDate, o));
  const existingKeys = new Set(holidays.map((h) => h.date));

  const hasWeekendOverlap = holidayDates.some((d) => isWeekend(d));
  if (!hasWeekendOverlap) return [];

  // Find the next business day after the last holiday that is not already a holiday
  let candidate = addDays(holidayDates[holidayDates.length - 1], 1);
  while (isWeekend(candidate) || existingKeys.has(toKey(candidate))) {
    candidate = addDays(candidate, 1);
  }

  return [
    {
      date: toKey(candidate),
      name: `${lunarDef.name} 대체공휴일`,
      isLunar: false,
      isSubstitute: true,
    },
  ];
}

// Also handle 어린이날 substitute holiday (since 2014)
function computeChildrensDaySubstitute(holidays: Holiday[], childrensDayDate: Date): Holiday[] {
  const existingKeys = new Set(holidays.map((h) => h.date));

  if (!isWeekend(childrensDayDate) && !existingKeys.has(toKey(childrensDayDate))) {
    return [];
  }

  // If 어린이날 falls on weekend or overlaps with another holiday
  const needsSubstitute = isWeekend(childrensDayDate);
  if (!needsSubstitute) return [];

  let candidate = addDays(childrensDayDate, 1);
  while (isWeekend(candidate) || existingKeys.has(toKey(candidate))) {
    candidate = addDays(candidate, 1);
  }

  return [
    {
      date: toKey(candidate),
      name: '어린이날 대체공휴일',
      isLunar: false,
      isSubstitute: true,
    },
  ];
}

// ─── Main computation ───────────────────────────────────

const cache = new Map<number, Holiday[]>();

export function getHolidays(year: number): Holiday[] {
  const cached = cache.get(year);
  if (cached) return cached;

  const holidays: Holiday[] = [];

  // Solar holidays
  for (const def of SOLAR_HOLIDAYS) {
    holidays.push({
      date: format(new Date(year, def.month - 1, def.day), 'yyyy-MM-dd'),
      name: def.name,
      isLunar: false,
      isSubstitute: false,
    });
  }

  // Lunar holidays
  for (const def of LUNAR_HOLIDAYS) {
    const baseDate = lunarToSolar(year, def.month, def.day);

    for (const offset of def.offsets) {
      const date = addDays(baseDate, offset);
      const names = LUNAR_OFFSET_NAMES[def.name];
      holidays.push({
        date: toKey(date),
        name: names ? names[offset] : def.name,
        isLunar: true,
        isSubstitute: false,
      });
    }

    // Substitute holidays for lunar
    const subs = computeSubstituteHolidays(holidays, def, baseDate);
    holidays.push(...subs);
  }

  // Substitute holiday for 어린이날
  const childrensDayDate = new Date(year, 4, 5);
  const childrensSubs = computeChildrensDaySubstitute(holidays, childrensDayDate);
  holidays.push(...childrensSubs);

  cache.set(year, holidays);
  return holidays;
}

export function isHoliday(date: Date): Holiday | null {
  const year = date.getFullYear();
  const holidays = getHolidays(year);
  const key = format(date, 'yyyy-MM-dd');
  return holidays.find((h) => h.date === key) ?? null;
}

export function getHolidaysInRange(start: Date, end: Date): Holiday[] {
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();
  const result: Holiday[] = [];

  for (let y = startYear; y <= endYear; y++) {
    const holidays = getHolidays(y);
    for (const h of holidays) {
      const hDate = new Date(h.date + 'T00:00:00');
      if (hDate >= start && hDate <= end) {
        // Avoid duplicates across year boundaries
        if (!result.some((r) => r.date === h.date)) {
          result.push(h);
        }
      }
    }
  }

  return result;
}

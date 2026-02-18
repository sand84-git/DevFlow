import {
  addDays,
  addMonths,
  startOfDay,
  nextMonday,
  nextTuesday,
  nextWednesday,
  nextThursday,
  nextFriday,
  nextSaturday,
  nextSunday,
  getDay,
  addWeeks,
} from 'date-fns';
import type {
  ParseRequest,
  ParseResult,
  ParseFieldKey,
  ScheduleType,
  Priority,
  RepeatRule,
} from '@/types';

// ─── Constants ──────────────────────────────────────────

/** Fallback 파서의 최대 confidence (항상 0.6 이하) */
const MAX_CONFIDENCE = 0.6;

// ─── 개발 용어 → type / category / 기본 소요시간(분) ────

interface DevTermMapping {
  type: ScheduleType;
  category: string;
  defaultMin: number;
}

const DEV_TERM_MAP: Record<string, DevTermMapping> = {
  '코드리뷰': { type: 'meeting', category: '리뷰', defaultMin: 60 },
  'PR 리뷰': { type: 'meeting', category: '리뷰', defaultMin: 60 },
  'MR 리뷰': { type: 'meeting', category: '리뷰', defaultMin: 60 },
  '코드 리뷰': { type: 'meeting', category: '리뷰', defaultMin: 60 },
  '스탠드업': { type: 'meeting', category: '회의', defaultMin: 15 },
  '데일리': { type: 'meeting', category: '회의', defaultMin: 15 },
  '데일리 스크럼': { type: 'meeting', category: '회의', defaultMin: 15 },
  '스프린트 플래닝': { type: 'meeting', category: '회의', defaultMin: 60 },
  '플래닝': { type: 'meeting', category: '회의', defaultMin: 60 },
  '레트로': { type: 'meeting', category: '회의', defaultMin: 60 },
  '회고': { type: 'meeting', category: '회의', defaultMin: 60 },
  '스프린트 회고': { type: 'meeting', category: '회의', defaultMin: 60 },
  '1on1': { type: 'meeting', category: '회의', defaultMin: 30 },
  '원온원': { type: 'meeting', category: '회의', defaultMin: 30 },
  '1:1': { type: 'meeting', category: '회의', defaultMin: 30 },
  '배포': { type: 'task', category: '개발', defaultMin: 60 },
  '릴리즈': { type: 'task', category: '개발', defaultMin: 60 },
  '디플로이': { type: 'task', category: '개발', defaultMin: 60 },
  '디버깅': { type: 'focus', category: '개발', defaultMin: 120 },
  '버그픽스': { type: 'focus', category: '개발', defaultMin: 120 },
  '핫픽스': { type: 'focus', category: '개발', defaultMin: 120 },
  '버그 수정': { type: 'focus', category: '개발', defaultMin: 120 },
  '개발': { type: 'focus', category: '개발', defaultMin: 120 },
  '코딩': { type: 'focus', category: '개발', defaultMin: 120 },
  '구현': { type: 'focus', category: '개발', defaultMin: 120 },
  '프로그래밍': { type: 'focus', category: '개발', defaultMin: 120 },
  '미팅': { type: 'meeting', category: '회의', defaultMin: 60 },
  '회의': { type: 'meeting', category: '회의', defaultMin: 60 },
  '싱크': { type: 'meeting', category: '회의', defaultMin: 60 },
  'sync': { type: 'meeting', category: '회의', defaultMin: 60 },
  '테스트': { type: 'task', category: '개발', defaultMin: 60 },
  'QA': { type: 'task', category: '개발', defaultMin: 60 },
  '문서': { type: 'task', category: '기타', defaultMin: 60 },
  '문서화': { type: 'task', category: '기타', defaultMin: 60 },
  '정리': { type: 'task', category: '기타', defaultMin: 60 },
  '학습': { type: 'focus', category: '학습', defaultMin: 120 },
  '공부': { type: 'focus', category: '학습', defaultMin: 120 },
  '스터디': { type: 'focus', category: '학습', defaultMin: 120 },
  '점심': { type: 'break', category: '개인', defaultMin: 60 },
  '식사': { type: 'break', category: '개인', defaultMin: 60 },
  '커피': { type: 'break', category: '개인', defaultMin: 30 },
  '산책': { type: 'break', category: '개인', defaultMin: 30 },
  '운동': { type: 'break', category: '개인', defaultMin: 60 },
  '휴식': { type: 'break', category: '개인', defaultMin: 30 },
};

/** 긴 키워드 → 짧은 키워드 순서로 정렬 (longest match first) */
const DEV_TERMS_SORTED = Object.keys(DEV_TERM_MAP).sort(
  (a, b) => b.length - a.length,
);

const TODO_PATTERNS = /해야됨|해야함|해야해|할\s*것|할것|해야\s*할|해야\s*될/;

const CATEGORY_FALLBACK: Record<string, string[]> = {
  '회의': ['회의', '미팅', 'meeting'],
  '개발': ['개발', '코딩', 'coding', '구현'],
  '리뷰': ['리뷰', 'review', 'PR'],
  '개인': ['개인', '산책', '운동', '점심', '식사', '휴식'],
  '학습': ['학습', '공부', '스터디', 'study'],
};

// ─── 요일 헬퍼 ─────────────────────────────────────────

type NextDayFn = (d: Date) => Date;

const NEXT_DAY_FNS: Record<string, NextDayFn> = {
  '월': nextMonday, '월요일': nextMonday,
  '화': nextTuesday, '화요일': nextTuesday,
  '수': nextWednesday, '수요일': nextWednesday,
  '목': nextThursday, '목요일': nextThursday,
  '금': nextFriday, '금요일': nextFriday,
  '토': nextSaturday, '토요일': nextSaturday,
  '일': nextSunday, '일요일': nextSunday,
};

const DAY_NAME_TO_INDEX: Record<string, number> = {
  '일': 0, '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6,
};

// ─── 시간 파싱 ─────────────────────────────────────────

interface HourMinute {
  hour: number;
  minute: number;
}

function parseTime(input: string): HourMinute | null {
  const hasPM = /오후|PM|pm/.test(input);
  const hasAM = /오전|AM|am/.test(input);

  // "2시반" → { 2, 30 }
  const halfMatch = input.match(/(\d{1,2})\s*시\s*반/);
  if (halfMatch) {
    let h = parseInt(halfMatch[1], 10);
    if (hasPM && h < 12) h += 12;
    else if (hasAM && h === 12) h = 0;
    else if (!hasPM && !hasAM && h >= 1 && h <= 6) h += 12; // 근무시간 추론
    return { hour: h, minute: 30 };
  }

  // "2시 30분", "14시", "2시"
  const timeMatch = input.match(/(\d{1,2})\s*[시:]\s*(\d{1,2})?\s*분?/);
  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    if (hasPM && h < 12) h += 12;
    else if (hasAM && h === 12) h = 0;
    else if (!hasPM && !hasAM && h >= 1 && h <= 6) h += 12; // 근무시간 추론
    return { hour: h, minute: m };
  }

  // "점심 후" / "점심후" → 13:00
  if (/점심\s*후/.test(input)) return { hour: 13, minute: 0 };

  // Bare "오전" / "오후" (시간 숫자 없이 단독)
  if (hasAM && !input.match(/\d{1,2}\s*[시:]/)) return { hour: 9, minute: 0 };
  if (hasPM && !input.match(/\d{1,2}\s*[시:]/)) return { hour: 14, minute: 0 };

  return null;
}

interface TimeRangeResult {
  start: HourMinute | null;
  end: HourMinute | null;
  durationMin: number | null;
}

function parseTimeRange(input: string): TimeRangeResult {
  // "2시부터 4시까지", "2시~4시", "2시에서 4시"
  const rangeRx = /(\d{1,2}\s*시\s*(?:\d{1,2}\s*분)?(?:\s*반)?)\s*(?:부터|에서|~|-)\s*(오[전후]\s*)?(\d{1,2}\s*시\s*(?:\d{1,2}\s*분)?(?:\s*반)?)\s*(?:까지)?/;
  const rangeMatch = input.match(rangeRx);
  if (rangeMatch) {
    const startStr = rangeMatch[1];
    const pmAmPrefix = rangeMatch[2] || '';
    const endStr = pmAmPrefix + rangeMatch[3];
    return { start: parseTime(startStr), end: parseTime(endStr), durationMin: null };
  }

  // "2시간 반", "2시간반"
  const halfDurMatch = input.match(/(\d+)\s*시간\s*반/);
  if (halfDurMatch) {
    const hours = parseInt(halfDurMatch[1], 10);
    return { start: null, end: null, durationMin: hours * 60 + 30 };
  }

  // "2시간", "1시간 30분", "30분"
  const durHourMatch = input.match(/(\d+)\s*시간\s*(?:(\d+)\s*분)?/);
  if (durHourMatch) {
    const hours = parseInt(durHourMatch[1], 10);
    const mins = durHourMatch[2] ? parseInt(durHourMatch[2], 10) : 0;
    return { start: null, end: null, durationMin: hours * 60 + mins };
  }

  const durMinMatch = input.match(/(\d+)\s*분/);
  if (durMinMatch && !input.match(/\d+\s*시/)) {
    return { start: null, end: null, durationMin: parseInt(durMinMatch[1], 10) };
  }

  return { start: null, end: null, durationMin: null };
}

// ─── 날짜 파싱 ─────────────────────────────────────────

interface DateResult {
  date: Date;
  confidence: number;
}

function parseDate(input: string, baseDate: Date): DateResult {
  const today = startOfDay(baseDate);

  // 상대적 날짜
  if (input.includes('오늘')) return { date: today, confidence: 0.6 };
  if (input.includes('내일모레') || input.includes('모레')) return { date: addDays(today, 2), confidence: 0.6 };
  if (input.includes('내일')) return { date: addDays(today, 1), confidence: 0.6 };
  if (input.includes('글피')) return { date: addDays(today, 3), confidence: 0.55 };

  // "다음달 1일", "다음달 15일"
  const nextMonthMatch = input.match(/다음\s*달\s*(\d{1,2})\s*일/);
  if (nextMonthMatch) {
    const day = parseInt(nextMonthMatch[1], 10);
    const nextMonth = addMonths(today, 1);
    const d = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), day);
    return { date: d, confidence: 0.55 };
  }

  // "이번주 월요일" / "다음주 금요일"
  const weekDayMatch = input.match(/(이번\s*주|다음\s*주)\s*([월화수목금토일])요?일?/);
  if (weekDayMatch) {
    const isNext = weekDayMatch[1].includes('다음');
    const dayChar = weekDayMatch[2];

    const fn = NEXT_DAY_FNS[dayChar];
    if (fn) {
      let target = fn(today);
      // "이번주" 인데 이미 지난 요일이면 이번주 해당 요일로 계산
      if (!isNext) {
        const targetDayIdx = DAY_NAME_TO_INDEX[dayChar];
        const todayIdx = getDay(today);
        if (targetDayIdx !== undefined && targetDayIdx > todayIdx) {
          // 이번주 아직 오지 않은 요일 → nextXXX가 올바름
        } else if (targetDayIdx !== undefined && targetDayIdx <= todayIdx) {
          // 이번주 이미 지난 요일 → 이번주의 그 날로 복원
          const diff = targetDayIdx - todayIdx;
          target = addDays(today, diff);
        }
      } else {
        // "다음주" → nextXXX 결과에서 +7 보정 필요한지 확인
        const targetDayIdx = DAY_NAME_TO_INDEX[dayChar];
        const todayIdx = getDay(today);
        if (targetDayIdx !== undefined && targetDayIdx > todayIdx) {
          // nextXXX가 이번주를 가리킴 → +7
          target = addWeeks(target, 1);
        }
      }
      return { date: startOfDay(target), confidence: 0.55 };
    }
  }

  // 단독 요일: "월요일", "금요일" → 다가오는 해당 요일
  const singleDayMatch = input.match(/([월화수목금토일])요?일/);
  if (singleDayMatch && !weekDayMatch) {
    const fn = NEXT_DAY_FNS[singleDayMatch[1]];
    if (fn) return { date: startOfDay(fn(today)), confidence: 0.5 };
  }

  // "0219" (4자리 MMDD)
  const compactMatch = input.match(/(?<!\d)(\d{2})(\d{2})(?!\d)/);
  if (compactMatch) {
    const m = parseInt(compactMatch[1], 10);
    const d = parseInt(compactMatch[2], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const candidate = new Date(today.getFullYear(), m - 1, d);
      if (candidate < today) candidate.setFullYear(candidate.getFullYear() + 1);
      return { date: startOfDay(candidate), confidence: 0.45 };
    }
  }

  // "2/19", "2월 19일", "02월19일"
  const dateSlashMatch = input.match(/(\d{1,2})\s*[월/]\s*(\d{1,2})\s*일?/);
  if (dateSlashMatch) {
    const m = parseInt(dateSlashMatch[1], 10) - 1;
    const d = parseInt(dateSlashMatch[2], 10);
    const candidate = new Date(today.getFullYear(), m, d);
    if (candidate < today) candidate.setFullYear(candidate.getFullYear() + 1);
    return { date: startOfDay(candidate), confidence: 0.6 };
  }

  // 날짜 정보 없음 → 기준 날짜 사용
  return { date: today, confidence: 0.3 };
}

// ─── 반복 패턴 파싱 ────────────────────────────────────

function parseRepeat(input: string): RepeatRule | null {
  // "매주 월수금"
  const weeklyMultiMatch = input.match(/매주\s*([월화수목금토일]{2,})/);
  if (weeklyMultiMatch) {
    const chars = weeklyMultiMatch[1].split('');
    const days = chars
      .map((c) => DAY_NAME_TO_INDEX[c])
      .filter((v): v is number => v !== undefined);
    if (days.length > 0) {
      return { frequency: 'weekly', interval: 1, daysOfWeek: days };
    }
  }

  // "매주 월요일"
  const weeklyMatch = input.match(/매주\s*([월화수목금토일])요?일?/);
  if (weeklyMatch) {
    const dayIdx = DAY_NAME_TO_INDEX[weeklyMatch[1]];
    if (dayIdx !== undefined) {
      return { frequency: 'weekly', interval: 1, daysOfWeek: [dayIdx] };
    }
  }

  // "매일"
  if (/매일/.test(input)) {
    return { frequency: 'daily', interval: 1 };
  }

  // "매주" (요일 미지정)
  if (/매주/.test(input) && !weeklyMatch && !weeklyMultiMatch) {
    return { frequency: 'weekly', interval: 1 };
  }

  // "매월", "매달"
  const monthlyMatch = input.match(/매월\s*(\d{1,2})\s*일/);
  if (monthlyMatch) {
    return {
      frequency: 'monthly',
      interval: 1,
      dayOfMonth: parseInt(monthlyMatch[1], 10),
    };
  }
  if (/매월|매달/.test(input)) {
    return { frequency: 'monthly', interval: 1 };
  }

  return null;
}

// ─── 개발 용어 매칭 ────────────────────────────────────

function matchDevTerm(input: string): DevTermMapping | null {
  const lower = input.toLowerCase();
  for (const term of DEV_TERMS_SORTED) {
    if (lower.includes(term.toLowerCase())) {
      return DEV_TERM_MAP[term];
    }
  }
  return null;
}

// ─── 카테고리 Fallback ─────────────────────────────────

function matchCategory(input: string): { category: string; confidence: number } {
  for (const [cat, keywords] of Object.entries(CATEGORY_FALLBACK)) {
    if (keywords.some((kw) => input.includes(kw))) {
      return { category: cat, confidence: 0.55 };
    }
  }
  return { category: '기타', confidence: 0.3 };
}

// ─── 우선순위 ──────────────────────────────────────────

function matchPriority(input: string): { priority: Priority; confidence: number } {
  if (/급한|긴급|중요|ASAP|asap|급함/.test(input)) return { priority: 'high', confidence: 0.55 };
  if (/낮은|여유|나중에|천천히/.test(input)) return { priority: 'low', confidence: 0.55 };
  return { priority: 'medium', confidence: 0.3 };
}

// ─── 티켓 번호 추출 ────────────────────────────────────

function extractTicket(input: string): string | null {
  const match = input.match(/(?:JIRA|FE|BE|IOS|AOS|QA|DEV|OPS|INFRA)-\d+/i);
  return match ? match[0].toUpperCase() : null;
}

// ─── 제목 추출 ─────────────────────────────────────────

function extractTitle(input: string): string {
  return input
    // 날짜 관련 제거
    .replace(/오늘|내일|모레|글피/g, '')
    .replace(/다음\s*달\s*\d{1,2}\s*일/g, '')
    .replace(/(이번|다음)\s*주?\s*[월화수목금토일]요?일?/g, '')
    .replace(/[월화수목금토일]요일/g, '')
    .replace(/\d{1,2}\s*[월/]\s*\d{1,2}\s*일?/g, '')
    // 시간 관련 제거
    .replace(/오[전후]\s*/g, '')
    .replace(/\d{1,2}\s*시\s*(?:\d{1,2}\s*분)?\s*(?:반)?/g, '')
    .replace(/점심\s*후/g, '')
    .replace(/부터|까지|에서|~|-/g, '')
    .replace(/\d+\s*시간\s*(?:\d+\s*분)?(?:\s*반)?/g, '')
    .replace(/\d+\s*분/g, '')
    // 반복 관련 제거
    .replace(/매일|매주|매월|매달/g, '')
    // Todo 패턴 제거
    .replace(/해야됨|해야함|해야해|할\s*것|할것/g, '')
    // 정리
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Todo 판정 ─────────────────────────────────────────

function isTodoInput(input: string, hasTime: boolean): boolean {
  if (TODO_PATTERNS.test(input)) return true;
  // "~까지" + 시간 없음 → todo
  if (input.includes('까지') && !hasTime) return true;
  // 시간 정보 전혀 없는 단순 작업
  if (!hasTime) return true;
  return false;
}

// ─── 평균 confidence 계산 ──────────────────────────────

function avgConfidence(fc: Partial<Record<ParseFieldKey, number>>): number {
  const vals = Object.values(fc).filter((v): v is number => v !== undefined);
  if (vals.length === 0) return 0.3;
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return Math.min(avg, MAX_CONFIDENCE);
}

// ─── Public API ────────────────────────────────────────

export function fallbackParse(request: ParseRequest): ParseResult {
  const { input, date: dateStr } = request;
  const baseDate = new Date(dateStr);

  const firstTime = parseTime(input);
  const timeRange = parseTimeRange(input);
  const dateResult = parseDate(input, baseDate);
  const devTerm = matchDevTerm(input);
  const ticket = extractTicket(input);
  const repeat = parseRepeat(input);
  const rawTitle = extractTitle(input);
  const title = ticket
    ? (rawTitle ? `${ticket} ${rawTitle}` : ticket)
    : (rawTitle || input);

  const hasTime = firstTime !== null || timeRange.start !== null;
  const isTodo = isTodoInput(input, hasTime);

  // ─── Todo ────────────────────────────────────────

  if (isTodo && !hasTime) {
    const { priority, confidence: priConf } = matchPriority(input);
    const { category, confidence: catConf } = devTerm
      ? { category: devTerm.category, confidence: 0.55 }
      : matchCategory(input);

    const fieldConfidence: Partial<Record<ParseFieldKey, number>> = {
      title: rawTitle && rawTitle !== input ? 0.55 : 0.4,
      date: dateResult.confidence,
      category: catConf,
      priority: priConf,
      estimatedMin: timeRange.durationMin ? 0.55 : 0.3,
    };

    return {
      type: 'todo',
      data: {
        title,
        done: false,
        estimatedMin: timeRange.durationMin ?? devTerm?.defaultMin ?? 30,
        priority,
        scheduledSlot: null,
        dueDate: dateResult.date,
      },
      confidence: avgConfidence(fieldConfidence),
      fieldConfidence,
      suggestions: [
        `오프라인 파서 결과입니다 (분류: ${category})`,
        'AI 연결 시 더 정확한 파싱이 가능합니다',
      ],
    };
  }

  // ─── Schedule ────────────────────────────────────

  const defaultMin = devTerm?.defaultMin ?? 30;
  const scheduleType: ScheduleType = devTerm?.type ?? 'other';
  const { category, confidence: catConf } = devTerm
    ? { category: devTerm.category, confidence: 0.55 }
    : matchCategory(input);

  const targetDate = dateResult.date;

  let startTime: Date;
  let endTime: Date;

  const start = timeRange.start ?? firstTime;
  if (start) {
    startTime = new Date(targetDate);
    startTime.setHours(start.hour, start.minute, 0, 0);
  } else {
    startTime = new Date(targetDate);
    startTime.setHours(9, 0, 0, 0);
  }

  if (timeRange.end) {
    endTime = new Date(targetDate);
    endTime.setHours(timeRange.end.hour, timeRange.end.minute, 0, 0);
  } else if (timeRange.durationMin) {
    endTime = new Date(startTime.getTime() + timeRange.durationMin * 60_000);
  } else {
    endTime = new Date(startTime.getTime() + defaultMin * 60_000);
  }

  const fieldConfidence: Partial<Record<ParseFieldKey, number>> = {
    title: rawTitle && rawTitle !== input ? 0.55 : 0.4,
    date: dateResult.confidence,
    startTime: start ? 0.6 : 0.3,
    endTime: timeRange.end ? 0.6 : timeRange.durationMin ? 0.5 : 0.3,
    category: catConf,
    type: devTerm ? 0.55 : 0.3,
  };

  return {
    type: 'schedule',
    data: {
      title,
      startTime,
      endTime,
      type: scheduleType,
      category,
      repeat,
      alerts: [],
      source: input,
      isAllDay: false,
      color: '',
    },
    confidence: avgConfidence(fieldConfidence),
    fieldConfidence,
    suggestions: [
      '오프라인 파서 결과입니다',
      'AI 연결 시 더 정확한 파싱이 가능합니다',
    ],
  };
}

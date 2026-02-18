# 한국 공휴일 처리 명세

src/lib/calendar/holidays.ts에 구현할 것.
korean-lunar-calendar 패키지로 음력 변환.

## 양력 공휴일 (매년 고정)

| 날짜 | 공휴일명 |
|------|----------|
| 1/1 | 신정 |
| 3/1 | 삼일절 |
| 5/5 | 어린이날 |
| 6/6 | 현충일 |
| 8/15 | 광복절 |
| 10/3 | 개천절 |
| 10/9 | 한글날 |
| 12/25 | 크리스마스 |

## 음력 공휴일 (매년 변동)

| 음력 날짜 | 공휴일명 | 연휴 범위 |
|-----------|----------|-----------|
| 1/1 | 설날 | 전날(12/30) ~ 다음날(1/2) = 3일 |
| 4/8 | 부처님오신날 | 당일만 |
| 8/15 | 추석 | 전날(8/14) ~ 다음날(8/16) = 3일 |

### 음력→양력 변환 코드 패턴

```typescript
import { KoreanLunarCalendar } from 'korean-lunar-calendar';

function lunarToSolar(year: number, lunarMonth: number, lunarDay: number): Date {
  const calendar = new KoreanLunarCalendar();
  calendar.setLunarDate(year, lunarMonth, lunarDay, false);
  const solar = calendar.getSolarCalendar();
  return new Date(solar.year, solar.month - 1, solar.day);
}
```

## 대체공휴일 로직

2021년 개정 법률 기준:

1. 모든 공휴일이 주말(토/일)과 겹치면 대체공휴일 적용
2. 설날/추석 3일 연휴 중 하나라도 주말과 겹치면 대체공휴일
3. 대체공휴일 = 연휴 다음 첫 번째 비공휴일 평일

```typescript
function getSubstituteHoliday(holidayDate: Date, allHolidays: Date[]): Date | null {
  const day = holidayDate.getDay();
  if (day !== 0 && day !== 6) return null; // 주말 아니면 대체공휴일 없음
  
  let substitute = new Date(holidayDate);
  do {
    substitute.setDate(substitute.getDate() + 1);
  } while (
    substitute.getDay() === 0 || // 일요일 스킵
    substitute.getDay() === 6 || // 토요일 스킵
    allHolidays.some(h => isSameDay(h, substitute)) // 다른 공휴일 스킵
  );
  return substitute;
}
```

## 필수 함수

```typescript
// 해당 연도의 모든 공휴일 반환
getHolidays(year: number): Holiday[]

// 특정 날짜가 공휴일인지 확인
isHoliday(date: Date): Holiday | null

// 범위 내 공휴일 목록
getHolidaysInRange(start: Date, end: Date): Holiday[]
```

## UI 표시 규칙

- 타임라인 상단: 공휴일명 빨간 텍스트 배너
- 공휴일 날짜: 배경색 미세 변경 (light: #FFF5F5, dark: #2D1515)
- 미니 캘린더: 공휴일 날짜 숫자 빨간색 + 빨간 점
- 대체공휴일: "[대체]" 접두사 표시

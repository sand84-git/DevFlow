# DevFlow TypeScript 타입 정의 전체 명세

이 파일의 모든 타입을 `src/types/index.ts`에 정의할 것.
모든 타입은 export, enum 대신 union type 사용.

## Schedule 관련

```typescript
export type ScheduleType = 'meeting' | 'focus' | 'task' | 'break' | 'other';

export interface Schedule {
  id: string;                    // UUID v4
  title: string;                 // 일정 제목
  startTime: Date;               // 시작 시간
  endTime: Date;                 // 종료 시간
  type: ScheduleType;            // 일정 유형
  category: string;              // '개발' | '회의' | '개인' | '리뷰' | '기타'
  repeat: RepeatRule | null;     // 반복 규칙
  alerts: Alert[];               // 다중 알림
  source: string;                // 원본 자연어 입력 텍스트 (디버깅용)
  isAllDay: boolean;             // 종일 일정 여부
  color: string;                 // hex 컬러 (#4A90D9)
  createdAt: Date;
  updatedAt: Date;
}
```

## 반복 규칙

```typescript
export interface RepeatRule {
  frequency: 'daily' | 'weekly' | 'monthly' | 'custom';
  interval: number;              // 매 n일/주/월
  daysOfWeek?: number[];         // 0(일)~6(토), weekly일 때
  dayOfMonth?: number;           // 매월 n일, monthly일 때
  nthWeekday?: {                 // 매월 n번째 x요일
    nth: number;                 // 1~5
    weekday: number;             // 0~6
  };
  endDate?: Date;                // 종료 날짜
  count?: number;                // n회 반복 후 종료
  exceptions?: string[];         // 제외 날짜 ISO strings
}
```

## 알림

```typescript
export interface Alert {
  id: string;                    // UUID v4
  type: 'notification' | 'sound';
  minutesBefore: number;         // 0(정시), 5, 10, 15, 30, 60, 120, 1440(1일전)
}
```

## Todo

```typescript
export type Priority = 'high' | 'medium' | 'low';

export interface Todo {
  id: string;                    // UUID v4
  title: string;
  done: boolean;
  estimatedMin: number;          // 예상 소요 시간 (분)
  priority: Priority;
  scheduledSlot: string | null;  // 연결된 Schedule.id (null이면 미배치)
  dueDate: Date | null;          // 마감일
  createdAt: Date;
  updatedAt: Date;
}
```

## AI 파싱

```typescript
export interface ParseResult {
  type: 'schedule' | 'todo';
  data: Partial<Schedule> | Partial<Todo>;
  confidence: number;            // 0.0~1.0
  suggestions?: string[];        // 대안 제안 ("14:00~15:00 대신 16:00~17:00은 어떨까요?")
}

export interface ParseRequest {
  input: string;                 // 사용자 입력 원문
  context: {
    today: string;               // ISO date
    existingSchedules: Array<{   // 충돌 감지용 (최소 정보만)
      title: string;
      startTime: string;
      endTime: string;
    }>;
    workingHours: {
      start: string;             // "09:00"
      end: string;               // "18:00"
    };
  };
}
```

## 설정

```typescript
export type ThemeMode = 'light' | 'dark' | 'system';
export type ViewMode = 'day' | 'week' | 'month';
export type FocusPreference = 'morning' | 'afternoon' | 'none';

export interface Settings {
  workingHours: {
    start: string;               // "09:00"
    end: string;                 // "18:00"
  };
  lunchBreak: {
    start: string;               // "12:00"
    end: string;                 // "13:00"
  };
  defaultAlerts: number[];       // 기본 알림 [10, 60] (분 전)
  theme: ThemeMode;
  focusTimePreference: FocusPreference;
  defaultView: ViewMode;
}
```

## 공휴일

```typescript
export interface Holiday {
  date: Date;
  name: string;
  type: 'solar' | 'lunar' | 'substitute';  // 양력 | 음력 | 대체공휴일
}
```

## 스마트 스케줄링

```typescript
export interface TimeSlot {
  start: Date;
  end: Date;
  durationMin: number;
}

export interface ScheduleSuggestion {
  todo: Todo;
  suggestedSlot: TimeSlot;
  reason: string;                // "오전 집중시간에 배치" 등
}

export interface ConflictResult {
  conflictWith: Schedule;
  alternatives: TimeSlot[];      // 최대 3개 대안
}
```

## UI 상태

```typescript
export interface ModalState {
  isOpen: boolean;
  mode: 'create' | 'edit';
  defaultTime?: Date;            // 빈 슬롯 클릭 시 시간 프리셋
  editingSchedule?: Schedule;    // 수정 모드 시 기존 데이터
}
```

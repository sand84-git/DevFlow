---
name: devflow-scheduler
description: "DevFlow AI 개인 스케줄러 프로젝트 구현 스킬. Next.js 14 + TypeScript + Tailwind CSS 기반의 개발자 특화 일정관리 웹앱을 만들 때 사용. 자연어 입력 → Claude API 파싱 → 타임라인 표시가 핵심 기능. 다음 상황에서 반드시 이 스킬 사용: 타임라인 UI 구현, 자연어 일정 파싱, IndexedDB CRUD, Zustand 스토어 구성, Todo ↔ 타임라인 Drag&Drop, 한국 공휴일 처리, AI 스마트 스케줄링, PWA 설정. 'DevFlow', '스케줄러', '타임라인', '일정 파싱', '개발자 캘린더' 키워드가 언급되면 트리거."
---

# DevFlow AI 개인 스케줄러 — 구현 스킬

개발자를 위한 AI 기반 개인 일정관리 웹앱 구현 가이드.
"대충 써도 99% 정확하게" — 한국어 자연어로 일정을 입력하면 AI가 구조화된 하루 타임라인을 만들어주는 앱.

## 기술 스택

| 영역 | 기술 | 용도 |
|------|------|------|
| Framework | Next.js 14 (App Router) + TypeScript | SSR/SSG + API Routes |
| UI | Tailwind CSS + Inter/Pretendard | Code Wiki 스타일 미니멀 |
| 상태관리 | Zustand | 3개 스토어 (schedule, todo, ui) |
| DB | Dexie.js (IndexedDB) | 로컬 우선, 오프라인 지원 |
| AI | Claude API (Sonnet 4.5) | 한국어 자연어 파싱 |
| DnD | @dnd-kit/core + sortable | 타임라인 ↔ Todo 연동 |
| 날짜 | date-fns + korean-lunar-calendar | 공휴일 (양력+음력) |
| 테스트 | Vitest + Playwright | 단위 + E2E |
| PWA | next-pwa | 오프라인 + 모바일 |

## 프로젝트 구조

```
devflow/
├── src/
│   ├── app/
│   │   ├── layout.tsx              # 루트 레이아웃
│   │   ├── page.tsx                # 메인 타임라인 뷰
│   │   ├── globals.css             # Tailwind + 커스텀 CSS
│   │   └── api/ai/parse/route.ts   # AI 파싱 API
│   ├── components/
│   │   ├── Timeline/               # 타임라인 관련
│   │   │   ├── TimelineView.tsx    # 메인 세로 타임라인
│   │   │   ├── ScheduleBlock.tsx   # 일정 블록
│   │   │   ├── TimeSlot.tsx        # 시간 슬롯 (30분)
│   │   │   └── CurrentTimeBar.tsx  # 현재 시간 인디케이터
│   │   ├── Input/
│   │   │   ├── NaturalInput.tsx    # Cmd+K 자연어 입력창
│   │   │   └── ParsePreview.tsx    # 파싱 결과 프리뷰
│   │   ├── Schedule/
│   │   │   ├── ScheduleModal.tsx   # 생성/수정 모달
│   │   │   └── RepeatSelector.tsx  # 반복 설정 UI
│   │   ├── Todo/
│   │   │   ├── TodoSidebar.tsx     # 우측 사이드바
│   │   │   └── TodoItem.tsx        # 개별 아이템
│   │   ├── Calendar/
│   │   │   ├── WeekView.tsx        # 주간 뷰
│   │   │   └── MonthView.tsx       # 월간 뷰
│   │   └── common/                 # 공통 컴포넌트
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── parser.ts           # Claude API 파싱
│   │   │   ├── fallbackParser.ts   # 오프라인 regex 파서
│   │   │   ├── smartScheduler.ts   # 스마트 스케줄링
│   │   │   └── systemPrompt.ts     # AI 시스템 프롬프트
│   │   ├── db/
│   │   │   └── index.ts            # Dexie 스키마 + CRUD
│   │   ├── calendar/
│   │   │   └── holidays.ts         # 한국 공휴일 유틸
│   │   └── store/
│   │       ├── scheduleStore.ts
│   │       ├── todoStore.ts
│   │       └── uiStore.ts
│   └── types/
│       └── index.ts                # 모든 TypeScript 타입
├── tests/
│   ├── unit/                       # Vitest
│   └── e2e/                        # Playwright
├── public/
│   └── manifest.json               # PWA
├── CLAUDE.md
└── .env.local                      # ANTHROPIC_API_KEY
```

## 핵심 타입 정의

타입 정의 시 이 스키마를 반드시 따를 것. @references/types.md 에 전체 타입 명세.

```typescript
// 핵심 타입 요약 (전체는 references/types.md 참조)
type ScheduleType = 'meeting' | 'focus' | 'task' | 'break' | 'other';
type Priority = 'high' | 'medium' | 'low';

interface Schedule {
  id: string; title: string;
  startTime: Date; endTime: Date;
  type: ScheduleType; category: string;
  repeat: RepeatRule | null; alerts: Alert[];
  source: string; isAllDay: boolean; color: string;
}

interface Todo {
  id: string; title: string; done: boolean;
  estimatedMin: number; priority: Priority;
  scheduledSlot: string | null; dueDate: Date | null;
}

interface ParseResult {
  type: 'schedule' | 'todo';
  data: Partial<Schedule> | Partial<Todo>;
  confidence: number; // 0~1, < 0.8이면 사용자 확인
}
```

## 디자인 원칙

Code Wiki(codewiki.google) 스타일의 극한 미니멀리즘:

- 배경: 순백(light) / 순흑(dark), 불필요한 장식 없음
- 카드형 블록: border 1px + border-radius 2px만, 그림자 없음
- 컬러: 모노톤 기반 + 단일 액센트(blue), 카테고리별 좌측 보더만 컬러
- 타이포: Inter(영문) + Pretendard(한글), 16px 기본
- 여백: 넉넉하게, 답답하면 안 됨
- 가장 강조되는 요소: 자연어 입력창 (Command+K 스타일)

## 타임라인 구현 규칙

- 세로 시간축 24시간, 30분 단위 그리드
- 각 슬롯 높이: 60px (30분 기준)
- 일정 블록 높이 = (endTime - startTime) / 30분 × 60px
- 현재 시간: 빨간 가로선 + 시간 표시, 1분마다 업데이트
- 근무시간(09~18시) 외 영역은 배경 톤 다운
- 페이지 로드 시 현재 시간으로 자동 스크롤

## AI 자연어 파싱 규칙

Claude API System Prompt의 핵심 규칙. 전체 프롬프트는 @references/ai-prompt.md 참조.

### 개발 용어 매핑

| 입력 키워드 | type | category | 기본 시간 |
|------------|------|----------|-----------|
| 코드리뷰, PR 리뷰 | meeting | 리뷰 | 1시간 |
| 스탠드업, 데일리 | meeting | 회의 | 15분 |
| 스프린트 플래닝 | meeting | 회의 | 1시간 |
| 레트로, 회고 | meeting | 회의 | 1시간 |
| 1on1, 원온원 | meeting | 회의 | 30분 |
| 디버깅, 버그픽스, 핫픽스 | focus | 개발 | 2시간 |
| 배포, 릴리즈 | task | 개발 | 1시간 |
| JIRA-숫자, FE-숫자 | — | — | 제목에 포함 |

### 파싱 흐름

1. 사용자 입력 → debounce 500ms → POST /api/ai/parse
2. Claude API 호출 (temperature: 0, max_tokens: 1000)
3. JSON 응답 → 검증 → confidence 확인
4. confidence ≥ 0.8: 프리뷰 표시 → Enter로 확정
5. confidence < 0.8: 노란 하이라이트 + "확인 필요" 표시
6. 오프라인 시: fallbackParser.ts의 regex 파서 자동 전환

### Todo 분류 조건

"해야됨", "해야함", "~까지", "~전까지" 패턴 → type: "todo"로 분류.

## IndexedDB + Zustand 동기화

Dexie.js CRUD와 Zustand 스토어는 항상 쌍으로 업데이트:

```typescript
// 패턴: Zustand action 안에서 DB와 state 동시 업데이트
addSchedule: async (schedule) => {
  await db.schedules.add(schedule);    // DB 먼저
  set((state) => ({
    schedules: [...state.schedules, schedule]
  }));
}
```

DB 스키마 변경 시 Dexie 버전 번호를 반드시 올릴 것.

## DnD 규칙 (@dnd-kit)

- 타임라인과 Todo 사이드바는 별도 DndContext로 분리
- Todo → 타임라인 드롭: 해당 시간에 Schedule 생성 + Todo.scheduledSlot 연결
- 타임라인 → Todo 드롭: Schedule 삭제 + Todo.scheduledSlot null
- 타임라인 내 드래그: 30분 단위 스냅, duration 유지
- 블록 하단 핸들 드래그: 종료 시간만 변경 (리사이즈)

## 한국 공휴일

korean-lunar-calendar로 음력 변환. @references/holidays.md 에 상세 목록.

- 양력 고정: 신정, 삼일절, 어린이날, 현충일, 광복절, 개천절, 한글날, 크리스마스
- 음력 변동: 설날(전후 포함), 부처님오신날, 추석(전후 포함)
- 대체공휴일: 주말과 겹치면 다음 평일
- UI: 타임라인 상단 빨간 텍스트 배너, 미니캘린더 빨간 점

## 성능 기준

- Timeline LCP: < 1.5초
- AI 파싱 응답: < 2초
- CRUD 조작: < 100ms
- Lighthouse: Performance 90+, Accessibility 90+

## 주의사항

- ANTHROPIC_API_KEY는 .env.local에만, 절대 하드코딩 금지
- API Route(route.ts)에서만 API 키 접근, 클라이언트에 노출 금지
- console.log 디버깅 후 반드시 제거
- TypeScript strict mode, any 타입 절대 금지
- 모든 interactive 요소에 aria-label 필수
- 키보드 네비게이션: Cmd+K(입력), Esc(닫기), Cmd+Enter(저장)

## 참조 문서

상세 구현 시 아래 참조 문서를 읽을 것:

- @references/types.md — 전체 TypeScript 타입 정의
- @references/ai-prompt.md — Claude API System Prompt 전문
- @references/holidays.md — 한국 공휴일 목록 + 대체공휴일 로직
- @references/design-tokens.md — Tailwind 커스텀 컬러, 폰트, 간격 토큰

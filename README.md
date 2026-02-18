# DevFlow - AI 개인 스케줄러

개발자를 위한 AI 기반 개인 일정관리 웹앱.
자연어 입력으로 하루 타임라인을 자동 생성합니다.

<!-- 스크린샷 -->
<!-- ![DevFlow Screenshot](./docs/screenshot.png) -->

## 주요 기능

- **자연어 일정 입력** - "오후 2시 코드 리뷰 1시간" 같은 자연어를 AI가 파싱하여 일정 자동 생성
- **하루 타임라인** - 30분 단위 그리드 기반 시각적 일정 관리
- **주간/월간 뷰** - 일/주/월 단위로 일정 확인
- **드래그 앤 드롭** - 일정 이동, 시간 조절, 할 일 → 타임라인 배치
- **할 일 관리** - 우선순위(상/중/하) 기반 정렬, 진행률 추적
- **스마트 스케줄링** - 빈 시간대 자동 탐색, 할 일 최적 배치 제안
- **한국 공휴일** - 양력/음력/대체공휴일 자동 표시
- **다크모드** - Light / Dark / System 3단 테마 전환
- **PWA** - 오프라인 지원, 홈 화면 설치, 푸시 알림
- **로컬 우선** - IndexedDB 기반, 서버 없이 브라우저에서 동작

## 기술 스택

| 영역 | 기술 |
|------|------|
| Framework | Next.js 14 (App Router) + TypeScript |
| UI | Tailwind CSS, Inter + Pretendard 폰트 |
| 상태관리 | Zustand (schedule, todo, ui 스토어) |
| DB | IndexedDB via Dexie.js (로컬 우선) |
| AI | Claude API (Sonnet 4.5) + Fallback regex 파서 |
| DnD | @dnd-kit/core |
| 날짜 | date-fns + korean-lunar-calendar |
| PWA | @ducanh2912/next-pwa |
| 테스트 | Vitest (단위) + Playwright (E2E) |

## 시작하기

### 사전 요구사항

- Node.js 18+
- npm 9+

### 설치

```bash
git clone https://github.com/your-username/devflow.git
cd devflow
npm install
```

### 환경변수 설정

`.env.example`을 복사하여 `.env.local`을 생성합니다.

```bash
cp .env.example .env.local
```

`.env.local`을 열고 API 키를 설정합니다:

```env
# Anthropic Claude API Key (AI 파싱 기능에 필요)
ANTHROPIC_API_KEY=your_api_key_here
```

> API 키는 [Anthropic Console](https://console.anthropic.com/)에서 발급받을 수 있습니다.
> API 키 없이도 앱은 동작하며, 오프라인 Fallback 파서가 자연어를 처리합니다.

### 실행

```bash
# 개발 서버
npm run dev

# 프로덕션 빌드
npm run build
npm run start
```

### 테스트

```bash
# 단위 테스트
npm run test

# E2E 테스트 (Playwright)
npx playwright install chromium
npm run test:e2e
```

## 프로젝트 구조

```
src/
├── app/                    # Next.js App Router
│   ├── api/ai/parse/       # AI 파싱 API 엔드포인트
│   ├── layout.tsx          # 루트 레이아웃 (테마, 폰트)
│   └── page.tsx            # 메인 페이지 (DnD 컨텍스트, 뷰 렌더링)
├── components/
│   ├── common/             # Header, Settings, DBInitializer
│   ├── Timeline/           # Timeline, WeekTimeline, MonthTimeline
│   ├── Schedule/           # ScheduleBlock, ScheduleModal
│   └── Todo/               # TodoSidebar, TodoItem, TodoInlineAdd
├── lib/
│   ├── ai/                 # AI 파싱 로직 + Fallback 파서
│   ├── db/                 # Dexie.js IndexedDB 스키마 + CRUD
│   ├── store/              # Zustand 스토어 (schedule, todo, ui)
│   └── calendar/           # 한국 공휴일 유틸리티
├── styles/                 # 글로벌 스타일
└── types/                  # TypeScript 타입 정의
```

## 데이터 흐름

```
자연어 입력 → /api/ai/parse → Claude API → JSON 파싱 결과
     ↓ (오프라인 시 Fallback regex 파서)
파싱 결과 프리뷰 → 사용자 확인 → IndexedDB 저장
     ↓
Zustand 스토어 ↔ IndexedDB 자동 동기화 → UI 렌더링
```

## 배포 (Vercel)

1. Vercel에서 프로젝트를 import합니다.
2. Environment Variables에 `ANTHROPIC_API_KEY`를 추가합니다.
3. Deploy를 클릭합니다.

자세한 설정은 `vercel.json`을 참고하세요.

## 스크립트

| 명령어 | 설명 |
|--------|------|
| `npm run dev` | 개발 서버 (localhost:3000) |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 프로덕션 서버 |
| `npm run lint` | ESLint 검사 |
| `npm run format` | Prettier 포맷팅 |
| `npm run test` | Vitest 단위 테스트 |
| `npm run test:e2e` | Playwright E2E 테스트 |

## 라이선스

MIT License

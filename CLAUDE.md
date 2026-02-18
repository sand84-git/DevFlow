# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# DevFlow - AI 개인 스케줄러

개발자를 위한 AI 기반 개인 일정관리 웹앱.
자연어 입력 → Claude API 파싱 → 하루 타임라인 자동 생성.

## 기술 스택

- Framework: Next.js 14 (App Router) + TypeScript
- UI: Tailwind CSS (Inter + Pretendard 폰트)
- 상태관리: Zustand (3개 스토어: schedule, todo, ui)
- DB: IndexedDB via Dexie.js (로컬 우선)
- AI: Claude API (Sonnet 4.5) - /api/ai/parse
- DnD: @dnd-kit/core
- 날짜: date-fns + korean-lunar-calendar

## 핵심 명령어

- `npm run dev` - 개발 서버
- `npm run build` - 프로덕션 빌드
- `npm run lint` - ESLint 검사
- `npm run test` - Vitest 단위 테스트
- `npm run test:e2e` - Playwright E2E 테스트

## 아키텍처

- src/app/ - Next.js App Router (page, layout, api routes)
- src/components/ - React 컴포넌트 (Timeline/, Input/, Schedule/, Todo/, common/)
- src/lib/ai/ - AI 파싱 로직 + Fallback 파서
- src/lib/db/ - Dexie.js IndexedDB 스키마 + CRUD 헬퍼
- src/lib/store/ - Zustand 스토어 (scheduleStore, todoStore, uiStore)
- src/lib/calendar/ - 한국 공휴일 유틸리티
- src/types/ - TypeScript 타입 정의

## 코딩 규칙

- TypeScript strict mode (any 타입 절대 금지)
- 컴포넌트: PascalCase, 파일당 하나의 default export
- 훅: use 접두사
- Import 순서: react → next → 외부 → @/ 내부 → 상대경로
- Tailwind만 사용 (인라인 style 금지)
- console.log 금지 (디버깅 후 반드시 제거)

## 데이터 흐름

1. 자연어 입력 → /api/ai/parse → Claude API → JSON 파싱 결과
2. 파싱 결과 프리뷰 → 사용자 확인 → IndexedDB 저장
3. Zustand 스토어 ↔ IndexedDB 자동 동기화
4. 오프라인 시 Fallback regex 파서 사용 (src/lib/ai/fallbackParser.ts)

## 주의사항

- AI API 키는 환경변수(ANTHROPIC_API_KEY)로만 관리, 코드에 절대 하드코딩 금지
- IndexedDB 스키마 변경 시 Dexie 버전 번호를 반드시 올릴 것
- 타임라인 좌표 계산: 30분 = 60px 그리드 기준
- 한국 공휴일 음력 변환은 korean-lunar-calendar 라이브러리에 의존
- @dnd-kit 컨테이너: 공유 DndContext (page.tsx) + data.type 논리 분리 (move/resize/todo-to-timeline)

## Skills
- 프로젝트 스킬: @.claude/skills/devflow-scheduler/SKILL.md

## 테스트

- 단위 테스트: tests/unit/ (Vitest)
- E2E: tests/e2e/ (Playwright)
- AI 파싱 테스트: 20개 이상의 자연어 케이스 커버리지 유지
- 공휴일 테스트: 양력 + 음력 + 대체공휴일 검증 필수
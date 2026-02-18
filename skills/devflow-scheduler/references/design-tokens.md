# DevFlow 디자인 토큰

Tailwind 커스텀 설정과 컬러/폰트/간격 토큰.
tailwind.config.ts의 theme.extend에 적용할 것.

## 컬러 팔레트

### 기본 컬러

```javascript
colors: {
  primary: {
    DEFAULT: '#1A1A2E',   // 메인 텍스트, 다크 배경
    50: '#F5F5F8',
    100: '#E8E8EE',
    200: '#D0D0DD',
    300: '#A0A0B8',
    400: '#707090',
    500: '#4A4A68',
    600: '#1A1A2E',       // = DEFAULT
    700: '#151525',
    800: '#10101C',
    900: '#0A0A12',
  },
  accent: {
    DEFAULT: '#4A90D9',   // 액센트 블루 (단일 포인트 컬러)
    light: '#E8F0FE',     // 프리뷰 배경
    dark: '#2A5A9A',      // 다크모드 액센트
  },
  surface: {
    light: '#FFFFFF',     // 라이트 배경
    dark: '#0F0F14',      // 다크 배경
    muted: '#F5F5F5',     // 비활성 영역
    'muted-dark': '#1A1A22', // 다크 비활성 영역
  },
}
```

### 카테고리 컬러 (좌측 보더 전용)

```javascript
category: {
  dev: '#4A90D9',       // 개발: 블루
  meeting: '#E88D3F',   // 회의: 오렌지
  personal: '#4CAF50',  // 개인: 그린
  review: '#9C27B0',    // 리뷰: 퍼플
  other: '#9E9E9E',     // 기타: 그레이
}
```

### 우선순위 컬러 (Todo 인디케이터)

```javascript
priority: {
  high: '#EF4444',      // red-500
  medium: '#F59E0B',    // amber-500
  low: '#9CA3AF',       // gray-400
}
```

### 상태 컬러

```javascript
state: {
  holiday: '#DC2626',   // 공휴일 텍스트
  'holiday-bg': '#FFF5F5', // 공휴일 배경 (light)
  'holiday-bg-dark': '#2D1515', // 공휴일 배경 (dark)
  current: '#EF4444',   // 현재 시간 인디케이터
  conflict: '#FDE68A',  // 충돌 경고 배경
}
```

## 폰트

```javascript
fontFamily: {
  sans: ['Inter', 'Pretendard', '-apple-system', 'sans-serif'],
  mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
}
```

### 폰트 로드 (layout.tsx)

```typescript
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });

// Pretendard는 CDN으로 로드
// globals.css에 추가:
// @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.min.css');
```

## 간격 (Spacing)

```javascript
spacing: {
  'slot': '60px',        // 30분 슬롯 높이
  'slot-half': '30px',   // 15분
  'sidebar': '320px',    // 우측 사이드바 너비
  'header': '56px',      // 상단 헤더 높이
  'input': '48px',       // 입력창 높이
}
```

## 보더

```css
/* 기본 보더 */
border: 1px solid theme('colors.primary.200');

/* 다크모드 보더 */
dark:border: 1px solid theme('colors.primary.700');

/* 일정 블록 좌측 카테고리 보더 */
border-left: 3px solid theme('colors.category.dev');

/* 보더 라디우스: 최소만 */
border-radius: 2px;    /* 거의 모든 요소 */
border-radius: 6px;    /* 모달, 카드 */
```

## 트랜지션

```css
/* 다크모드 전환 */
transition: color 200ms, background-color 200ms;

/* 호버 효과 */
transition: transform 100ms, box-shadow 100ms;

/* 모달/프리뷰 슬라이드 */
transition: opacity 200ms, transform 200ms;
```

## 반응형 브레이크포인트

```javascript
screens: {
  'sm': '640px',
  'md': '768px',       // 시간 레이블 축소
  'lg': '1024px',      // 사이드바 숨김/토글
  'xl': '1280px',
}
```

### 반응형 동작

- **≥ 1024px**: 풀 레이아웃 (타임라인 70% + 사이드바 30%)
- **768px ~ 1023px**: 사이드바 숨김 (토글 버튼), 타임라인 100%
- **< 768px**: 시간 레이블 축소, 입력창 간소화

## z-index 레이어

```javascript
zIndex: {
  'timeline': 10,       // 타임라인 컨텐츠
  'current-time': 20,   // 현재 시간 바
  'dnd-ghost': 30,      // 드래그 고스트
  'sidebar': 40,        // 모바일 사이드바 오버레이
  'header': 50,         // 고정 헤더
  'input': 60,          // 자연어 입력 (포커스 시)
  'modal-backdrop': 70, // 모달 배경
  'modal': 80,          // 모달 본체
  'toast': 90,          // 알림 토스트
}
```

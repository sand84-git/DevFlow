import { NextRequest, NextResponse } from 'next/server';
import type {
  ParseRequest,
  ParseResponse,
  ParseResult,
  ParseFieldKey,
  ScheduleType,
  Priority,
  ParseContext,
} from '@/types';

// ─── Constants ──────────────────────────────────────────

const MODEL = 'claude-sonnet-4-5-20250929';
const MAX_TOKENS = 1000;
const TEMPERATURE = 0;
const API_TIMEOUT_MS = 10_000;

// ─── System Prompt ──────────────────────────────────────

const BASE_SYSTEM_PROMPT = `너는 개발자 전용 스케줄 파서이다. 한국어 자연어를 정확하게 구조화된 일정 JSON으로 변환하라.

## 개발 용어 컨텍스트

다음 개발 용어를 인식하고 적절한 type/category/기본 시간을 적용하라:

| 키워드 | type | category | 기본 소요시간 |
|--------|------|----------|---------------|
| 코드리뷰, PR 리뷰, MR 리뷰 | meeting | 리뷰 | 1시간 |
| 디버깅, 버그픽스, 핫픽스 | focus | 개발 | 2시간 |
| 스탠드업, 데일리, 데일리 스크럼 | meeting | 회의 | 15분 |
| 스프린트 플래닝, 플래닝 | meeting | 회의 | 1시간 |
| 레트로, 회고, 스프린트 회고 | meeting | 회의 | 1시간 |
| 1on1, 원온원, 1:1 | meeting | 회의 | 30분 |
| 배포, 릴리즈, 디플로이 | task | 개발 | 1시간 |
| 개발, 코딩, 구현, 프로그래밍 | focus | 개발 | 2시간 |
| 미팅, 회의, 싱크, sync | meeting | 회의 | 1시간 |
| 테스트, QA | task | 개발 | 1시간 |
| 문서, 문서화, 정리 | task | 기타 | 1시간 |
| 학습, 공부, 스터디 | focus | 학습 | 2시간 |
| 점심, 식사, 커피 | break | 개인 | 1시간 |
| 산책, 운동, 휴식 | break | 개인 | 30분 |

## 티켓 번호 패턴

JIRA-숫자, FE-숫자, BE-숫자 등의 패턴이 있으면 제목에 티켓번호를 포함하라.
예: "JIRA-1234 버그 수정" → title: "JIRA-1234 버그 수정"

## Todo 분류 기준

다음 패턴이 포함되면 type을 "todo"로 분류하라:
- "해야됨", "해야함", "해야해", "할 것", "할것"
- "~까지" (기한이 있지만 특정 시간 슬롯이 없는 경우)
- 시간 정보가 전혀 없는 단순 작업

## 출력 규칙

반드시 아래 JSON 형식으로만 응답하라. JSON 외 다른 텍스트는 절대 포함하지 마라.

{
  "type": "schedule" | "todo",
  "data": {
    "title": "순수 제목만 (시간/날짜 정보 제거). 예: '2시-4시 공부하기' → '공부하기', '내일 3시 미팅' → '미팅'",
    "startTime": "ISO 8601 (string | null, schedule인 경우)",
    "endTime": "ISO 8601 (string | null, schedule인 경우)",
    "type": "meeting | focus | task | break | other",
    "category": "회의 | 개발 | 리뷰 | 개인 | 학습 | 기타",
    "repeat": null,
    "alerts": [{ "minutesBefore": 10 }],
    "isAllDay": false,
    "estimatedMin": "number | null (todo인 경우)",
    "priority": "high | medium | low | null (todo인 경우)",
    "dueDate": "ISO 8601 | null (todo인 경우)"
  },
  "confidence": 0.0~1.0,
  "fieldConfidence": {
    "title": 0.0~1.0,
    "startTime": 0.0~1.0,
    "endTime": 0.0~1.0,
    "date": 0.0~1.0,
    "category": 0.0~1.0,
    "type": 0.0~1.0,
    "priority": 0.0~1.0,
    "estimatedMin": 0.0~1.0
  },
  "suggestions": ["대안 제안 문자열 배열"]
}

## Confidence 규칙

- 입력에서 명시적으로 언급된 필드: 0.95
- 개발 용어 매칭으로 추론된 필드: 0.85
- 기본값으로 채운 필드: 0.5~0.7
- 기존 일정과 충돌 시 suggestions에 대안 시간 제안

## 시간 처리 규칙

- 끝 시간이 명시되지 않고 개발 용어 매칭도 없으면 기본 소요시간 30분 적용
- 끝 시간이 명시되지 않으면 개발 용어 기본 소요시간 적용
- 날짜가 명시되지 않으면 기준 날짜 사용
- "오후"/"PM" 없이 1~6 사이의 숫자는 오후로 추론 (근무 시간 참고)
- 근무 시간 외의 시간이 입력되면 confidence를 낮추고 suggestions에 근무 시간 내 대안 제안

## 오전/오후 처리 규칙

- "오전 N시" → N:00 (오전 시간 그대로)
- "오후 N시" → N+12:00 (12시간 더함, 단 12시는 그대로)
- "오전" 단독 (시간 숫자 없음) → 09:00으로 배치
- "오후" 단독 (시간 숫자 없음) → 14:00으로 배치
- 예: "오전 코드리뷰" → startTime 09:00, "오후 미팅" → startTime 14:00
- 예: "오전 11시 회의" → startTime 11:00, "오후 2시 회의" → startTime 14:00`;

function buildDynamicContext(date: string, context?: ParseContext): string {
  const now = new Date();
  const parts: string[] = [
    `현재 날짜/시간: ${now.toISOString()}`,
    `기준 날짜: ${date}`,
  ];

  if (context?.workingHours) {
    parts.push(`근무 시간: ${context.workingHours.start} ~ ${context.workingHours.end}`);
  } else {
    parts.push('근무 시간: 09:00 ~ 18:00 (기본값)');
  }

  if (context?.existingSchedules && context.existingSchedules.length > 0) {
    const scheduleList = context.existingSchedules
      .map((s) => `- ${s.title}: ${s.startTime} ~ ${s.endTime} (${s.type})`)
      .join('\n');
    parts.push(`기존 일정 (충돌 감지용):\n${scheduleList}`);
  } else {
    parts.push('기존 일정: 없음');
  }

  return parts.join('\n');
}

// ─── Types ──────────────────────────────────────────────

interface ClaudeApiResponse {
  content: { type: string; text: string }[];
  error?: { type: string; message: string };
}

interface ParsedAiOutput {
  type: 'schedule' | 'todo';
  data: {
    title: string;
    startTime?: string | null;
    endTime?: string | null;
    type?: ScheduleType;
    category?: string;
    repeat?: null;
    alerts?: { minutesBefore: number }[];
    isAllDay?: boolean;
    estimatedMin?: number | null;
    priority?: Priority | null;
    dueDate?: string | null;
  };
  confidence: number;
  fieldConfidence: Partial<Record<ParseFieldKey, number>>;
  suggestions?: string[];
}

// ─── Helpers ────────────────────────────────────────────

function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  return fetch(url, { ...options, signal: controller.signal }).finally(() =>
    clearTimeout(timer),
  );
}

function extractJson(text: string): ParsedAiOutput | null {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  try {
    return JSON.parse(jsonMatch[0]) as ParsedAiOutput;
  } catch {
    return null;
  }
}

function buildParseResult(parsed: ParsedAiOutput, input: string, date: string): ParseResult {
  const fc = parsed.fieldConfidence ?? {};

  if (parsed.type === 'todo') {
    return {
      type: 'todo',
      data: {
        title: parsed.data.title,
        done: false,
        estimatedMin: parsed.data.estimatedMin ?? 30,
        priority: parsed.data.priority ?? 'medium',
        scheduledSlot: null,
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : new Date(date),
      },
      confidence: parsed.confidence,
      fieldConfidence: fc,
      suggestions: parsed.suggestions,
    };
  }

  const startTime = parsed.data.startTime
    ? new Date(parsed.data.startTime)
    : new Date(`${date}T09:00:00`);
  const endTime = parsed.data.endTime
    ? new Date(parsed.data.endTime)
    : new Date(startTime.getTime() + 30 * 60_000);

  return {
    type: 'schedule',
    data: {
      title: parsed.data.title,
      startTime,
      endTime,
      type: parsed.data.type ?? 'other',
      category: parsed.data.category ?? '기타',
      repeat: null,
      alerts: (parsed.data.alerts ?? [{ minutesBefore: 10 }]).map((a) => ({
        id: crypto.randomUUID(),
        type: 'notification' as const,
        minutesBefore: a.minutesBefore,
      })),
      source: input,
      isAllDay: parsed.data.isAllDay ?? false,
      color: '',
    },
    confidence: parsed.confidence,
    fieldConfidence: fc,
    suggestions: parsed.suggestions,
  };
}

function buildFailedResult(input: string): ParseResult {
  return {
    type: 'schedule',
    data: {
      title: input,
      source: input,
    },
    confidence: 0,
    fieldConfidence: {},
    suggestions: ['파싱에 실패했습니다. 직접 입력해주세요.'],
  };
}

// ─── API Call ───────────────────────────────────────────

async function callClaudeApi(
  apiKey: string,
  systemPrompt: string,
  userMessage: string,
): Promise<{ text: string | null; rateLimited: boolean; error: string | null }> {
  try {
    const res = await fetchWithTimeout(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: MAX_TOKENS,
          temperature: TEMPERATURE,
          system: systemPrompt,
          messages: [{ role: 'user', content: userMessage }],
        }),
      },
      API_TIMEOUT_MS,
    );

    if (res.status === 429) {
      return { text: null, rateLimited: true, error: null };
    }

    if (!res.ok) {
      const errText = await res.text();
      return { text: null, rateLimited: false, error: `API ${res.status}: ${errText}` };
    }

    const data = (await res.json()) as ClaudeApiResponse;
    const text = data.content?.[0]?.text ?? null;
    return { text, rateLimited: false, error: text ? null : 'AI 응답이 비어있습니다.' };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { text: null, rateLimited: false, error: 'API 요청 시간이 초과되었습니다 (10초). 다시 시도해주세요.' };
    }
    const message = err instanceof Error ? err.message : '알 수 없는 오류';
    return { text: null, rateLimited: false, error: message };
  }
}

// ─── Route Handler ──────────────────────────────────────

export async function POST(request: NextRequest): Promise<NextResponse<ParseResponse>> {
  try {
    const body = (await request.json()) as ParseRequest;

    if (!body.input || !body.date) {
      return NextResponse.json(
        { success: false, error: '입력 텍스트와 날짜는 필수입니다.' },
        { status: 400 },
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: 'ANTHROPIC_API_KEY가 설정되지 않았습니다. .env.local 파일에 ANTHROPIC_API_KEY=sk-ant-... 형식으로 설정해주세요.',
        },
        { status: 500 },
      );
    }

    const dynamicContext = buildDynamicContext(body.date, body.context);
    const systemPrompt = `${BASE_SYSTEM_PROMPT}\n\n## 현재 컨텍스트\n\n${dynamicContext}`;
    const userMessage = body.input;

    // First attempt
    let result = await callClaudeApi(apiKey, systemPrompt, userMessage);

    // Rate limit → wait 1s and retry once
    if (result.rateLimited) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      result = await callClaudeApi(apiKey, systemPrompt, userMessage);
      if (result.rateLimited) {
        return NextResponse.json(
          { success: false, error: 'API 요청 제한에 도달했습니다. 잠시 후 다시 시도해주세요.' },
          { status: 429 },
        );
      }
    }

    // API error
    if (result.error && !result.text) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 502 },
      );
    }

    // Parse JSON from response
    let parsed = result.text ? extractJson(result.text) : null;

    // JSON parse failed → retry once
    if (!parsed && result.text) {
      const retryResult = await callClaudeApi(apiKey, systemPrompt, userMessage);
      if (retryResult.text) {
        parsed = extractJson(retryResult.text);
      }
    }

    // Still no valid JSON → return failure with confidence 0
    if (!parsed) {
      return NextResponse.json({
        success: true,
        data: [buildFailedResult(body.input)],
      });
    }

    const parseResult = buildParseResult(parsed, body.input, body.date);
    return NextResponse.json({ success: true, data: [parseResult] });
  } catch {
    return NextResponse.json(
      { success: false, error: '파싱 중 오류가 발생했습니다.' },
      { status: 500 },
    );
  }
}

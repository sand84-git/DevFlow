import type { ParseRequest, ParseResponse } from '@/types';
import { fallbackParse } from './fallbackParser';

export { fallbackParse } from './fallbackParser';

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

export async function parseInput(request: ParseRequest): Promise<ParseResponse> {
  // 오프라인이면 즉시 fallback
  if (isOffline()) {
    return {
      success: true,
      data: [fallbackParse(request)],
    };
  }

  try {
    const res = await fetch('/api/ai/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!res.ok) {
      // Surface specific error messages from the API
      const errorData = (await res.json().catch(() => null)) as ParseResponse | null;
      if (errorData?.error) {
        return {
          success: false,
          error: errorData.error,
          data: [fallbackParse(request)],
        };
      }
      throw new Error(`API error: ${res.status}`);
    }

    const data = (await res.json()) as ParseResponse;

    if (data.success && data.data && data.data.length > 0) {
      return data;
    }

    // API returned empty → fallback
    return {
      success: true,
      data: [fallbackParse(request)],
    };
  } catch {
    // Network error or API failure → fallback
    return {
      success: true,
      data: [fallbackParse(request)],
    };
  }
}

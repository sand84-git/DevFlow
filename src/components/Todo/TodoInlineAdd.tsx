'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { parseInput } from '@/lib/ai';
import { findFreeSlots, suggestTodoPlacement } from '@/lib/ai/smartScheduler';
import { useScheduleStore, useTodoStore, useUIStore } from '@/lib/store';
import type {
  ParseResult,
  ParseFieldKey,
  Schedule,
  Todo,
  ScheduleType,
  Priority,
  ScheduleSummary,
} from '@/types';

const DEBOUNCE_MS = 500;
const CONFIDENCE_THRESHOLD = 0.8;

/** 제목에서 시간/날짜 패턴을 제거하여 순수 제목만 반환 */
function stripTimeFromTitle(raw: string): string {
  return raw
    .replace(/오늘|내일|모레|글피/g, '')
    .replace(/(이번|다음)\s*주?\s*[월화수목금토일]요?일?/g, '')
    .replace(/[월화수목금토일]요일/g, '')
    .replace(/\d{1,2}\s*[월/]\s*\d{1,2}\s*일?/g, '')
    .replace(/오[전후]\s*/g, '')
    .replace(/\d{1,2}\s*:\s*\d{2}/g, '')
    .replace(/\d{1,2}\s*시\s*(?:\d{1,2}\s*분)?\s*(?:반)?/g, '')
    .replace(/점심\s*후/g, '')
    .replace(/부터|까지|에서/g, '')
    .replace(/~|-/g, ' ')
    .replace(/\d+\s*시간\s*(?:\d+\s*분)?(?:\s*반)?/g, '')
    .replace(/\d+\s*분/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const CATEGORY_OPTIONS = ['회의', '개발', '리뷰', '개인', '학습', '기타'];
const TYPE_OPTIONS: ScheduleType[] = ['meeting', 'focus', 'task', 'break', 'other'];
const TYPE_LABELS: Record<ScheduleType, string> = {
  meeting: '회의', focus: '집중', task: '작업', break: '휴식', other: '기타',
};
const PRIORITY_OPTIONS: Priority[] = ['high', 'medium', 'low'];
const PRIORITY_LABELS: Record<Priority, string> = {
  high: '높음', medium: '보통', low: '낮음',
};

type EditableField = ParseFieldKey | null;

export default function TodoInlineAdd() {
  const [inputValue, setInputValue] = useState('');
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingField, setEditingField] = useState<EditableField>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedDate = useScheduleStore((s) => s.selectedDate);
  const schedules = useScheduleStore((s) => s.schedules);
  const addSchedule = useScheduleStore((s) => s.addSchedule);
  const addTodo = useTodoStore((s) => s.addTodo);
  const setInputFocused = useUIStore((s) => s.setInputFocused);
  const setSidebarOpen = useUIStore((s) => s.setSidebarOpen);
  const setScrollToTime = useUIStore((s) => s.setScrollToTime);
  const updateTodo = useTodoStore((s) => s.updateTodo);

  // Global ⌘K / Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        // On mobile (< lg), open sidebar first
        const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
        if (!isDesktop) {
          setSidebarOpen(true);
        }
        // Focus after a tick so sidebar has rendered
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setSidebarOpen]);

  const doParse = useCallback(async (text: string) => {
    if (!text.trim()) {
      setParseResult(null);
      setIsExpanded(false);
      return;
    }

    setIsLoading(true);
    setIsExpanded(true);

    const existingSchedules: ScheduleSummary[] = schedules.map((s) => ({
      title: s.title,
      startTime: new Date(s.startTime).toISOString(),
      endTime: new Date(s.endTime).toISOString(),
      type: s.type,
    }));

    const response = await parseInput({
      input: text,
      date: format(selectedDate, 'yyyy-MM-dd'),
      context: {
        existingSchedules,
        workingHours: { start: '09:00', end: '18:00' },
      },
    });

    if (response.data && response.data.length > 0) {
      const result = response.data[0];
      setParseResult(result);

      const data = result.data;
      const vals: Record<string, string> = {};
      const parsedTitle = (data as Partial<Schedule>).title ?? '';
      const cleaned = stripTimeFromTitle(parsedTitle);
      vals.title = cleaned || parsedTitle;

      if (result.type === 'schedule') {
        const s = data as Partial<Schedule>;
        vals.startTime = s.startTime ? format(new Date(s.startTime), 'HH:mm') : '';
        vals.endTime = s.endTime ? format(new Date(s.endTime), 'HH:mm') : '';
        vals.category = s.category ?? '기타';
        vals.type = s.type ?? 'other';
      } else {
        const t = data as Partial<Todo>;
        vals.priority = t.priority ?? 'medium';
        vals.estimatedMin = String(t.estimatedMin ?? 30);
      }
      setEditValues(vals);
    }

    setIsLoading(false);
  }, [selectedDate, schedules]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doParse(val), DEBOUNCE_MS);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      resetState();
      inputRef.current?.blur();
      return;
    }

    if (e.key === 'Enter' && !editingField && parseResult) {
      e.preventDefault();
      handleAdd();
      return;
    }

    if (e.key === 'Tab' && parseResult) {
      e.preventDefault();
      focusNextUncertain();
    }
  };

  const focusNextUncertain = () => {
    if (!parseResult) return;
    const fc = parseResult.fieldConfidence;
    const fields = Object.entries(fc)
      .filter(([, v]) => v !== undefined && v < CONFIDENCE_THRESHOLD)
      .map(([k]) => k as ParseFieldKey);

    if (fields.length === 0) return;

    const currentIdx = editingField ? fields.indexOf(editingField) : -1;
    const nextField = fields[(currentIdx + 1) % fields.length];
    setEditingField(nextField);
  };

  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = async () => {
    if (!parseResult || isAdding) return;
    setIsAdding(true);

    if (parseResult.type === 'schedule') {
      const s = parseResult.data as Partial<Schedule>;
      const startTime = editValues.startTime
        ? applyTime(selectedDate, editValues.startTime)
        : s.startTime ? new Date(s.startTime) : new Date();
      const endTime = editValues.endTime
        ? applyTime(selectedDate, editValues.endTime)
        : s.endTime ? new Date(s.endTime) : new Date(startTime.getTime() + 60 * 60_000);

      const rawTitle = editValues.title || s.title || inputValue;
      const scheduleTitle = stripTimeFromTitle(rawTitle) || rawTitle;
      const created = await addSchedule({
        title: scheduleTitle,
        startTime,
        endTime,
        type: (editValues.type as ScheduleType) || s.type || 'other',
        category: editValues.category || s.category || '기타',
        repeat: null,
        alerts: [],
        source: inputValue,
        isAllDay: false,
        color: '',
      });
      const durationMin = Math.round((endTime.getTime() - startTime.getTime()) / 60_000);
      await addTodo({
        title: scheduleTitle,
        done: false,
        estimatedMin: durationMin,
        priority: 'medium',
        scheduledSlot: created.id,
        dueDate: startTime,
      });
      setScrollToTime(startTime);
    } else {
      const t = parseResult.data as Partial<Todo>;
      const rawTodoTitle = editValues.title || t.title || inputValue;
      const todoTitle = stripTimeFromTitle(rawTodoTitle) || rawTodoTitle;
      const createdTodo = await addTodo({
        title: todoTitle,
        done: false,
        estimatedMin: editValues.estimatedMin ? parseInt(editValues.estimatedMin, 10) : (t.estimatedMin ?? 30),
        priority: (editValues.priority as Priority) || t.priority || 'medium',
        scheduledSlot: null,
        dueDate: t.dueDate ? new Date(t.dueDate) : selectedDate,
      });

      // Auto-place todo on timeline
      const freeSlots = findFreeSlots(schedules, { start: '09:00', end: '18:00' });
      const placement = suggestTodoPlacement([createdTodo], freeSlots, { focusTimePreference: 'morning' });

      if (placement.placements.length > 0) {
        const p = placement.placements[0];
        const created = await addSchedule({
          title: createdTodo.title,
          startTime: p.startTime,
          endTime: p.endTime,
          type: 'task',
          category: '기타',
          repeat: null,
          alerts: [],
          source: createdTodo.title,
          isAllDay: false,
          color: '',
        });
        await updateTodo(createdTodo.id, { scheduledSlot: created.id });
        setScrollToTime(p.startTime);
      }
    }

    resetState();
  };

  const resetState = () => {
    setInputValue('');
    setParseResult(null);
    setIsExpanded(false);
    setIsLoading(false);
    setIsAdding(false);
    setEditingField(null);
    setEditValues({});
    if (debounceRef.current) clearTimeout(debounceRef.current);
  };

  const isUncertain = (field: ParseFieldKey): boolean => {
    if (!parseResult) return false;
    const conf = parseResult.fieldConfidence[field];
    return conf !== undefined && conf < CONFIDENCE_THRESHOLD;
  };

  const tagClass = (field: ParseFieldKey): string => {
    const base = 'parse-tag';
    return isUncertain(field) ? `${base} parse-tag-uncertain` : base;
  };

  const handleTagClick = (field: ParseFieldKey) => {
    setEditingField(editingField === field ? null : field);
  };

  const handleEditChange = (field: string, value: string) => {
    setEditValues((prev) => ({ ...prev, [field]: value }));
  };

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.stopPropagation();
      setEditingField(null);
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      focusNextUncertain();
    }
  };

  const renderTag = (field: ParseFieldKey, label: string, value: string) => {
    if (editingField === field) {
      if (field === 'category') {
        return (
          <select
            autoFocus
            className="input-base py-1 text-xs"
            value={editValues.category || value}
            onBlur={() => setEditingField(null)}
            onChange={(e) => handleEditChange('category', e.target.value)}
            onKeyDown={handleEditKeyDown}
          >
            {CATEGORY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        );
      }
      if (field === 'type') {
        return (
          <select
            autoFocus
            className="input-base py-1 text-xs"
            value={editValues.type || value}
            onBlur={() => setEditingField(null)}
            onChange={(e) => handleEditChange('type', e.target.value)}
            onKeyDown={handleEditKeyDown}
          >
            {TYPE_OPTIONS.map((o) => <option key={o} value={o}>{TYPE_LABELS[o]}</option>)}
          </select>
        );
      }
      if (field === 'priority') {
        return (
          <select
            autoFocus
            className="input-base py-1 text-xs"
            value={editValues.priority || value}
            onBlur={() => setEditingField(null)}
            onChange={(e) => handleEditChange('priority', e.target.value)}
            onKeyDown={handleEditKeyDown}
          >
            {PRIORITY_OPTIONS.map((o) => <option key={o} value={o}>{PRIORITY_LABELS[o]}</option>)}
          </select>
        );
      }
      return (
        <input
          autoFocus
          className="input-base w-24 py-1 text-xs"
          type={field === 'startTime' || field === 'endTime' ? 'time' : 'text'}
          value={editValues[field] ?? value}
          onBlur={() => setEditingField(null)}
          onChange={(e) => handleEditChange(field, e.target.value)}
          onKeyDown={handleEditKeyDown}
        />
      );
    }

    return (
      <button className={tagClass(field)} type="button" onClick={() => handleTagClick(field)}>
        <span className="text-[var(--muted)]">{label}</span>
        <span>{value}</span>
        {isUncertain(field) && <span className="confidence-badge">확인 필요</span>}
      </button>
    );
  };

  const renderSchedulePreview = () => {
    const s = parseResult?.data as Partial<Schedule>;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {renderTag('title', '제목', editValues.title || s.title || '')}
        {renderTag('startTime', '시작', editValues.startTime || (s.startTime ? format(new Date(s.startTime), 'HH:mm') : ''))}
        {renderTag('endTime', '종료', editValues.endTime || (s.endTime ? format(new Date(s.endTime), 'HH:mm') : ''))}
        {renderTag('category', '분류', editValues.category || s.category || '기타')}
        {renderTag('type', '유형', TYPE_LABELS[(editValues.type as ScheduleType) || s.type || 'other'])}
      </div>
    );
  };

  const renderTodoPreview = () => {
    const t = parseResult?.data as Partial<Todo>;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {renderTag('title', '제목', editValues.title || t.title || '')}
        {renderTag('priority', '우선순위', PRIORITY_LABELS[(editValues.priority as Priority) || t.priority || 'medium'])}
        {renderTag('estimatedMin', '소요', `${editValues.estimatedMin || t.estimatedMin || 30}분`)}
      </div>
    );
  };

  return (
    <div className="flex flex-col">
      {/* Preview panel */}
      <div className={`preview-area-sidebar ${isExpanded ? 'expanded' : ''}`}>
        <div className="border-t px-3 py-2">
          {isLoading ? (
            <div className="flex items-center gap-2">
              <div className="h-5 w-14 animate-pulse rounded-[2px] bg-[var(--surface-alt)]" />
              <div className="h-5 w-18 animate-pulse rounded-[2px] bg-[var(--surface-alt)]" />
              <div className="h-5 w-12 animate-pulse rounded-[2px] bg-[var(--surface-alt)]" />
            </div>
          ) : parseResult ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded-[2px] bg-primary-100 px-1.5 py-0.5 text-[10px] font-medium text-primary-700 dark:bg-primary-900 dark:text-primary-300">
                  {parseResult.type === 'schedule' ? '일정' : '할일'}
                </span>
                <span className="text-[10px] text-[var(--muted)]">
                  신뢰도 {Math.round(parseResult.confidence * 100)}%
                </span>
              </div>

              {parseResult.type === 'schedule' ? renderSchedulePreview() : renderTodoPreview()}

              <div className="flex items-center gap-2">
                <button className="btn-primary py-1 text-xs" disabled={isAdding} type="button" onClick={handleAdd}>
                  추가
                </button>
                <button className="btn-secondary py-1 text-xs" type="button" onClick={resetState}>
                  취소
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Input row */}
      <div className="flex items-center gap-2 border-t px-3 py-2">
        <input
          className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-[var(--muted)] focus:outline-none"
          placeholder="할 일 또는 일정 추가... (⌘K)"
          ref={inputRef}
          type="text"
          value={inputValue}
          onBlur={() => setInputFocused(false)}
          onChange={handleInputChange}
          onFocus={() => setInputFocused(true)}
          onKeyDown={handleKeyDown}
        />
        <kbd className="hidden shrink-0 rounded-[2px] border px-1.5 py-0.5 text-[10px] text-[var(--muted)] sm:inline-block">
          ⌘K
        </kbd>
        {inputValue && !parseResult && (
          <button
            className="btn-primary shrink-0 py-1 text-xs"
            disabled={isLoading}
            type="button"
            onClick={() => doParse(inputValue)}
          >
            분석
          </button>
        )}
      </div>
    </div>
  );
}

function applyTime(date: Date, timeStr: string): Date {
  const [h, m] = timeStr.split(':').map(Number);
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return d;
}

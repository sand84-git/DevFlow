'use client';

import { useState, useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import { useScheduleStore, useTodoStore, useUIStore } from '@/lib/store';
import type { ScheduleType, RepeatFrequency, RepeatRule, Alert } from '@/types';

// ─── Constants ───────────────────────────────────────────

const CATEGORIES: { label: string; type: ScheduleType }[] = [
  { label: '개발', type: 'focus' },
  { label: '회의', type: 'meeting' },
  { label: '개인', type: 'break' },
  { label: '리뷰', type: 'task' },
  { label: '기타', type: 'other' },
];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hour = Math.floor(i / 2);
  const minute = (i % 2) * 30;
  return {
    label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    hour,
    minute,
  };
});

const ALERT_OPTIONS = [
  { value: 0, label: '정시' },
  { value: 5, label: '5분 전' },
  { value: 10, label: '10분 전' },
  { value: 15, label: '15분 전' },
  { value: 30, label: '30분 전' },
  { value: 60, label: '1시간 전' },
  { value: 120, label: '2시간 전' },
  { value: 1440, label: '1일 전' },
];

const REPEAT_OPTIONS: { value: RepeatFrequency | 'none'; label: string }[] = [
  { value: 'none', label: '없음' },
  { value: 'daily', label: '매일' },
  { value: 'weekly', label: '매주' },
  { value: 'monthly', label: '매월' },
  { value: 'custom', label: '커스텀' },
];

const DAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

// ─── Component ───────────────────────────────────────────

export default function ScheduleModal() {
  const scheduleModalOpen = useUIStore((s) => s.scheduleModalOpen);
  const editingSchedule = useUIStore((s) => s.editingSchedule);
  const defaultStartTime = useUIStore((s) => s.defaultStartTime);
  const closeScheduleModal = useUIStore((s) => s.closeScheduleModal);

  const addSchedule = useScheduleStore((s) => s.addSchedule);
  const updateSchedule = useScheduleStore((s) => s.updateSchedule);
  const deleteSchedule = useScheduleStore((s) => s.deleteSchedule);

  const todos = useTodoStore((s) => s.todos);
  const addTodo = useTodoStore((s) => s.addTodo);
  const updateTodo = useTodoStore((s) => s.updateTodo);

  const titleRef = useRef<HTMLInputElement>(null);
  const isEdit = !!editingSchedule;

  // ─── Form State ──────────────────────────────────────

  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [startTimeIdx, setStartTimeIdx] = useState(18);
  const [endTimeIdx, setEndTimeIdx] = useState(20);
  const [isAllDay, setIsAllDay] = useState(false);
  const [category, setCategory] = useState('개발');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('focus');

  const [repeatFreq, setRepeatFreq] = useState<RepeatFrequency | 'none'>('none');
  const [repeatInterval, setRepeatInterval] = useState(1);
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [repeatDayOfMonth, setRepeatDayOfMonth] = useState(1);
  const [repeatEndType, setRepeatEndType] = useState<'none' | 'date' | 'count'>('none');
  const [repeatEndDate, setRepeatEndDate] = useState('');
  const [repeatCount, setRepeatCount] = useState(10);

  const [alerts, setAlerts] = useState<{ id: string; minutesBefore: number }[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // ─── Initialize Form ────────────────────────────────

  useEffect(() => {
    if (!scheduleModalOpen) return;
    setShowDeleteConfirm(false);

    if (editingSchedule) {
      const st = new Date(editingSchedule.startTime);
      const et = new Date(editingSchedule.endTime);

      setTitle(editingSchedule.title);
      setDateStr(format(st, 'yyyy-MM-dd'));
      setStartTimeIdx(st.getHours() * 2 + (st.getMinutes() >= 30 ? 1 : 0));
      setEndTimeIdx(et.getHours() * 2 + (et.getMinutes() >= 30 ? 1 : 0));
      setIsAllDay(editingSchedule.isAllDay);
      setCategory(editingSchedule.category);
      setScheduleType(editingSchedule.type);

      if (editingSchedule.repeat) {
        setRepeatFreq(editingSchedule.repeat.frequency);
        setRepeatInterval(editingSchedule.repeat.interval);
        setRepeatDays(editingSchedule.repeat.daysOfWeek ?? []);
        setRepeatDayOfMonth(editingSchedule.repeat.dayOfMonth ?? 1);
        if (editingSchedule.repeat.endDate) {
          setRepeatEndType('date');
          setRepeatEndDate(format(new Date(editingSchedule.repeat.endDate), 'yyyy-MM-dd'));
        } else if (editingSchedule.repeat.count) {
          setRepeatEndType('count');
          setRepeatCount(editingSchedule.repeat.count);
        } else {
          setRepeatEndType('none');
        }
      } else {
        setRepeatFreq('none');
        setRepeatInterval(1);
        setRepeatDays([]);
        setRepeatEndType('none');
      }

      setAlerts(
        editingSchedule.alerts.map((a) => ({ id: a.id, minutesBefore: a.minutesBefore })),
      );
    } else {
      const preset = defaultStartTime ?? new Date();
      const presetIdx = preset.getHours() * 2 + (preset.getMinutes() >= 30 ? 1 : 0);

      setTitle('');
      setDateStr(format(preset, 'yyyy-MM-dd'));
      setStartTimeIdx(presetIdx);
      setEndTimeIdx(Math.min(presetIdx + 2, 47));
      setIsAllDay(false);
      setCategory('개발');
      setScheduleType('focus');
      setRepeatFreq('none');
      setRepeatInterval(1);
      setRepeatDays([]);
      setRepeatDayOfMonth(1);
      setRepeatEndType('none');
      setRepeatEndDate('');
      setRepeatCount(10);
      setAlerts([]);
    }

    requestAnimationFrame(() => titleRef.current?.focus());
  }, [scheduleModalOpen, editingSchedule, defaultStartTime]);

  // ─── Helpers ─────────────────────────────────────────

  const buildRepeatRule = (): RepeatRule | null => {
    if (repeatFreq === 'none') return null;
    const rule: RepeatRule = {
      frequency: repeatFreq,
      interval: repeatFreq === 'custom' ? repeatInterval : 1,
    };
    if (repeatFreq === 'weekly' && repeatDays.length > 0) {
      rule.daysOfWeek = repeatDays;
    }
    if (repeatFreq === 'monthly') {
      rule.dayOfMonth = repeatDayOfMonth;
    }
    if (repeatEndType === 'date' && repeatEndDate) {
      const [y, m, d] = repeatEndDate.split('-').map(Number);
      rule.endDate = new Date(y, m - 1, d);
    } else if (repeatEndType === 'count' && repeatCount > 0) {
      rule.count = repeatCount;
    }
    return rule;
  };

  const handleSave = async () => {
    if (!title.trim()) {
      titleRef.current?.focus();
      return;
    }

    const [y, m, d] = dateStr.split('-').map(Number);
    const baseDate = new Date(y, m - 1, d);
    const startOpt = TIME_OPTIONS[startTimeIdx];
    const endOpt = TIME_OPTIONS[endTimeIdx];

    const startTime = new Date(baseDate);
    startTime.setHours(startOpt.hour, startOpt.minute, 0, 0);

    const endTime = new Date(baseDate);
    endTime.setHours(endOpt.hour, endOpt.minute, 0, 0);

    const scheduleAlerts: Alert[] = alerts.map((a) => ({
      id: a.id,
      type: 'notification' as const,
      minutesBefore: a.minutesBefore,
    }));

    if (isEdit && editingSchedule) {
      await updateSchedule(editingSchedule.id, {
        title: title.trim(),
        startTime,
        endTime,
        isAllDay,
        type: scheduleType,
        category,
        repeat: buildRepeatRule(),
        alerts: scheduleAlerts,
      });
      // Sync title to linked todo
      const linkedTodo = todos.find((t) => t.scheduledSlot === editingSchedule.id);
      if (linkedTodo && linkedTodo.title !== title.trim()) {
        await updateTodo(linkedTodo.id, { title: title.trim() });
      }
    } else {
      const durationMin = Math.round((endTime.getTime() - startTime.getTime()) / 60_000);
      const created = await addSchedule({
        title: title.trim(),
        startTime,
        endTime,
        isAllDay,
        type: scheduleType,
        category,
        repeat: buildRepeatRule(),
        alerts: scheduleAlerts,
        source: '',
        color: '',
      });
      // Auto-create linked todo
      await addTodo({
        title: title.trim(),
        done: false,
        estimatedMin: durationMin,
        priority: 'medium',
        scheduledSlot: created.id,
        dueDate: startTime,
      });
    }

    closeScheduleModal();
  };

  const handleDelete = async () => {
    if (!editingSchedule) return;
    await deleteSchedule(editingSchedule.id);
    closeScheduleModal();
  };

  // ─── Keyboard Shortcuts ──────────────────────────────

  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;

  useEffect(() => {
    if (!scheduleModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeScheduleModal();
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        saveRef.current();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [scheduleModalOpen, closeScheduleModal]);

  // ─── Render ──────────────────────────────────────────

  if (!scheduleModalOpen) return null;

  return (
    <div aria-labelledby="schedule-modal-title" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={closeScheduleModal}
      />

      {/* Modal */}
      <div className="scrollbar-thin relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[2px] border bg-[var(--background)] p-5">
        <h2 className="text-sm font-medium" id="schedule-modal-title">{isEdit ? '일정 수정' : '새 일정'}</h2>

        {/* Title */}
        <input
          className="input-base mt-3 w-full"
          placeholder="일정 제목"
          ref={titleRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        {/* Date & Time */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            className="input-base w-36"
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
          />
          {!isAllDay && (
            <>
              <select
                className="input-base w-24"
                value={startTimeIdx}
                onChange={(e) => setStartTimeIdx(Number(e.target.value))}
              >
                {TIME_OPTIONS.map((t, i) => (
                  <option key={t.label} value={i}>
                    {t.label}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[var(--muted)]">~</span>
              <select
                className="input-base w-24"
                value={endTimeIdx}
                onChange={(e) => setEndTimeIdx(Number(e.target.value))}
              >
                {TIME_OPTIONS.map((t, i) => (
                  <option key={t.label} value={i}>
                    {t.label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {/* All-day toggle */}
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-[var(--muted)]">
          <input
            checked={isAllDay}
            className="rounded-[2px]"
            type="checkbox"
            onChange={(e) => setIsAllDay(e.target.checked)}
          />
          종일
        </label>

        {/* Category */}
        <div className="mt-4">
          <p className="text-xs text-[var(--muted)]">카테고리</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                className={`rounded-[2px] border px-2.5 py-1 text-xs transition-colors ${
                  category === cat.label
                    ? 'bg-[var(--foreground)] text-[var(--background)]'
                    : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
                key={cat.label}
                onClick={() => {
                  setCategory(cat.label);
                  setScheduleType(cat.type);
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Repeat */}
        <div className="mt-4">
          <p className="text-xs text-[var(--muted)]">반복</p>
          <select
            className="input-base mt-1.5 w-full"
            value={repeatFreq}
            onChange={(e) => setRepeatFreq(e.target.value as RepeatFrequency | 'none')}
          >
            {REPEAT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Custom interval */}
          {repeatFreq === 'custom' && (
            <div className="mt-2 flex items-center gap-2 text-xs">
              <span className="text-[var(--muted)]">매</span>
              <input
                className="input-base w-16 text-center"
                min={1}
                type="number"
                value={repeatInterval}
                onChange={(e) => setRepeatInterval(Math.max(1, Number(e.target.value)))}
              />
              <span className="text-[var(--muted)]">일마다</span>
            </div>
          )}

          {/* Weekly: day selection */}
          {repeatFreq === 'weekly' && (
            <div className="mt-2 flex gap-1">
              {DAYS_KO.map((day, i) => (
                <button
                  className={`h-7 w-7 rounded-[2px] border text-[10px] transition-colors ${
                    repeatDays.includes(i)
                      ? 'bg-[var(--foreground)] text-[var(--background)]'
                      : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                  }`}
                  key={day}
                  onClick={() =>
                    setRepeatDays((prev) =>
                      prev.includes(i) ? prev.filter((d) => d !== i) : [...prev, i],
                    )
                  }
                >
                  {day}
                </button>
              ))}
            </div>
          )}

          {/* Monthly: day of month */}
          {repeatFreq === 'monthly' && (
            <div className="mt-2 flex items-center gap-2 text-xs">
              <span className="text-[var(--muted)]">매월</span>
              <input
                className="input-base w-16 text-center"
                max={31}
                min={1}
                type="number"
                value={repeatDayOfMonth}
                onChange={(e) =>
                  setRepeatDayOfMonth(Math.max(1, Math.min(31, Number(e.target.value))))
                }
              />
              <span className="text-[var(--muted)]">일</span>
            </div>
          )}

          {/* Repeat end condition */}
          {repeatFreq !== 'none' && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--muted)]">종료:</span>
              <select
                className="input-base"
                value={repeatEndType}
                onChange={(e) => setRepeatEndType(e.target.value as 'none' | 'date' | 'count')}
              >
                <option value="none">없음</option>
                <option value="date">날짜까지</option>
                <option value="count">횟수</option>
              </select>
              {repeatEndType === 'date' && (
                <input
                  className="input-base w-36"
                  type="date"
                  value={repeatEndDate}
                  onChange={(e) => setRepeatEndDate(e.target.value)}
                />
              )}
              {repeatEndType === 'count' && (
                <div className="flex items-center gap-1">
                  <input
                    className="input-base w-16 text-center"
                    min={1}
                    type="number"
                    value={repeatCount}
                    onChange={(e) => setRepeatCount(Math.max(1, Number(e.target.value)))}
                  />
                  <span className="text-[var(--muted)]">회</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Alerts */}
        <div className="mt-4">
          <p className="text-xs text-[var(--muted)]">알림</p>
          <div className="mt-1.5 space-y-1.5">
            {alerts.map((alert) => (
              <div className="flex items-center gap-2" key={alert.id}>
                <select
                  className="input-base flex-1"
                  value={alert.minutesBefore}
                  onChange={(e) =>
                    setAlerts((prev) =>
                      prev.map((a) =>
                        a.id === alert.id ? { ...a, minutesBefore: Number(e.target.value) } : a,
                      ),
                    )
                  }
                >
                  {ALERT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  aria-label="알림 삭제"
                  className="rounded-[2px] p-1 text-[var(--muted)] transition-colors hover:text-red-500"
                  onClick={() => setAlerts((prev) => prev.filter((a) => a.id !== alert.id))}
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M6 18L18 6M6 6l12 12"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            ))}
          </div>
          <button
            className="mt-1.5 text-xs text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
            onClick={() =>
              setAlerts((prev) => [...prev, { id: uuidv4(), minutesBefore: 10 }])
            }
          >
            + 알림 추가
          </button>
        </div>

        {/* Delete confirmation for repeat schedules */}
        {showDeleteConfirm && editingSchedule?.repeat && (
          <div className="mt-4 border-t pt-3">
            <p className="text-xs text-[var(--muted)]">반복 일정 삭제</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button className="btn-secondary text-xs" onClick={handleDelete}>
                이 일정만
              </button>
              <button className="btn-secondary text-xs" onClick={handleDelete}>
                이후 모든 일정
              </button>
              <button
                className="btn-secondary text-xs text-red-500"
                onClick={handleDelete}
              >
                전체 삭제
              </button>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 flex items-center justify-between border-t pt-4">
          <div>
            {isEdit && !showDeleteConfirm && (
              <button
                className="text-xs text-red-500 transition-colors hover:text-red-600"
                onClick={() => {
                  if (editingSchedule?.repeat) {
                    setShowDeleteConfirm(true);
                  } else {
                    handleDelete();
                  }
                }}
              >
                삭제
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={closeScheduleModal}>
              취소
            </button>
            <button className="btn-primary" onClick={handleSave}>
              저장
              <span className="ml-1.5 text-[10px] opacity-60">&#8984;&#8629;</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

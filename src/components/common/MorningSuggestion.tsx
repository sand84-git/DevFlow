'use client';

import { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { getSetting, setSetting } from '@/lib/db';
import { findFreeSlots, suggestTodoPlacement } from '@/lib/ai/smartScheduler';
import { useScheduleStore, useTodoStore } from '@/lib/store';
import { SmartSchedulePreview } from '@/components/Schedule';
import type { SmartScheduleResult, Settings } from '@/types';

export default function MorningSuggestion() {
  const [visible, setVisible] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [smartResult, setSmartResult] = useState<SmartScheduleResult | null>(null);

  const schedules = useScheduleStore((s) => s.schedules);
  const todos = useTodoStore((s) => s.todos);

  const unscheduledCount = todos.filter((t) => !t.done && !t.scheduledSlot).length;

  useEffect(() => {
    const check = async () => {
      const today = format(new Date(), 'yyyy-MM-dd');
      const lastDate = await getSetting<string>('lastMorningSuggestionDate');
      if (lastDate === today) return;
      if (unscheduledCount < 1) return;

      const settings = await getSetting<Settings>('settings');
      const workingHours = settings?.workingHours ?? { start: '09:00', end: '18:00' };
      const slots = findFreeSlots(schedules, workingHours);
      if (slots.length < 1) return;

      setVisible(true);
    };
    check();
  }, [schedules, unscheduledCount]);

  const handleDismiss = useCallback(async () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    await setSetting('lastMorningSuggestionDate', today);
    setVisible(false);
  }, []);

  const handleApply = useCallback(async () => {
    const settings = await getSetting<Settings>('settings');
    const workingHours = settings?.workingHours ?? { start: '09:00', end: '18:00' };
    const focusPref = settings?.focusTimePreference ?? 'morning';

    const slots = findFreeSlots(schedules, workingHours);
    const result = suggestTodoPlacement(todos, slots, { focusTimePreference: focusPref });

    setSmartResult(result);
    setShowPreview(true);
  }, [schedules, todos]);

  const handlePreviewClose = useCallback(async () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    await setSetting('lastMorningSuggestionDate', today);
    setShowPreview(false);
    setSmartResult(null);
    setVisible(false);
  }, []);

  if (!visible) return null;

  if (showPreview && smartResult) {
    return (
      <div className="border-b px-4 py-3">
        <SmartSchedulePreview
          placements={smartResult.placements}
          unplaced={smartResult.unplaced.map((t) => ({ title: t.title }))}
          onClose={handlePreviewClose}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between border-b bg-primary-50 px-4 py-2.5 dark:bg-primary-950">
      <p className="text-sm">
        <span className="font-medium">오늘의 추천 스케줄</span>
        <span className="ml-1 text-[var(--muted)]">
          — {unscheduledCount}개의 할 일을 빈 시간에 배치할 수 있습니다
        </span>
      </p>
      <div className="flex items-center gap-2">
        <button className="btn-primary py-1 text-xs" type="button" onClick={handleApply}>
          적용
        </button>
        <button className="btn-secondary py-1 text-xs" type="button" onClick={handleDismiss}>
          나중에
        </button>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { useScheduleStore, useTodoStore } from '@/lib/store';
import type { PlacementSuggestion } from '@/types';

interface SmartSchedulePreviewProps {
  placements: PlacementSuggestion[];
  unplaced: { title: string }[];
  onClose: () => void;
}

export default function SmartSchedulePreview({
  placements,
  unplaced,
  onClose,
}: SmartSchedulePreviewProps) {
  const addSchedule = useScheduleStore((s) => s.addSchedule);
  const updateTodo = useTodoStore((s) => s.updateTodo);

  const [acceptedMap, setAcceptedMap] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(placements.map((_, i) => [i, true])),
  );
  const [isApplying, setIsApplying] = useState(false);

  const toggleItem = (index: number) => {
    setAcceptedMap((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const checkedCount = Object.values(acceptedMap).filter(Boolean).length;

  const handleApplyAll = async () => {
    setIsApplying(true);

    const selected = placements.filter((_, i) => acceptedMap[i]);

    for (const p of selected) {
      const created = await addSchedule({
        title: p.todo.title,
        startTime: p.startTime,
        endTime: p.endTime,
        type: 'task',
        category: '개발',
        repeat: null,
        alerts: [],
        source: `스마트 배치: ${p.todo.title}`,
        isAllDay: false,
        color: '',
      });

      await updateTodo(p.todo.id, { scheduledSlot: created.id });
    }

    setIsApplying(false);
    onClose();
  };

  return (
    <div className="space-y-3 rounded-[2px] border bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">스마트 배치 결과</h3>
        <span className="text-xs text-[var(--muted)]">
          {checkedCount}/{placements.length}개 선택
        </span>
      </div>

      {/* Placement list */}
      {placements.length > 0 && (
        <ul className="space-y-2">
          {placements.map((p, i) => (
            <li className="flex items-start gap-2" key={p.todo.id}>
              <input
                checked={acceptedMap[i]}
                className="mt-1 accent-[var(--primary)]"
                type="checkbox"
                onChange={() => toggleItem(i)}
              />
              <div className="flex-1 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{p.todo.title}</span>
                  <span className={`priority-dot priority-${p.todo.priority}`} />
                  <span className="rounded-[2px] bg-[var(--surface-alt)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
                    {p.todo.estimatedMin}분
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span>
                    {format(p.startTime, 'HH:mm')}~{format(p.endTime, 'HH:mm')}
                  </span>
                  <span>·</span>
                  <span>{p.reason}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Unplaced items */}
      {unplaced.length > 0 && (
        <div className="space-y-1 border-t pt-2">
          <p className="text-xs font-medium text-[var(--muted)]">
            배치 불가 ({unplaced.length}개) — 빈 시간 부족
          </p>
          <ul className="space-y-1">
            {unplaced.map((item) => (
              <li
                className="text-xs text-[var(--muted)] line-through"
                key={item.title}
              >
                {item.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          className="btn-primary py-1 text-xs"
          disabled={checkedCount === 0 || isApplying}
          type="button"
          onClick={handleApplyAll}
        >
          {isApplying ? '적용 중...' : `모두 적용 (${checkedCount}개)`}
        </button>
        <button
          className="btn-secondary py-1 text-xs"
          type="button"
          onClick={onClose}
        >
          취소
        </button>
      </div>
    </div>
  );
}

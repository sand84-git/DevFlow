'use client';

import { useHolidayForDate } from '@/lib/calendar';

export default function HolidayBanner() {
  const holiday = useHolidayForDate();

  if (!holiday) return null;

  return (
    <div className="flex items-center gap-2 border-b px-4 py-1.5">
      <span className="text-xs font-semibold text-red-500">{holiday.name}</span>
      {holiday.isSubstitute && (
        <span className="rounded-sm bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-600 dark:bg-red-950 dark:text-red-400">
          대체공휴일
        </span>
      )}
    </div>
  );
}

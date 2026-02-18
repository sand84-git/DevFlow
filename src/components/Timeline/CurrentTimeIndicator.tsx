'use client';

import { useState, useEffect } from 'react';
import { format } from 'date-fns';

const PX_PER_MIN = 2; // 30min = 60px → 1min = 2px

export default function CurrentTimeIndicator() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const minutes = now.getHours() * 60 + now.getMinutes();
  const top = minutes * PX_PER_MIN;

  return (
    <div className="pointer-events-none absolute left-0 right-0 z-10" style={{ top }}>
      <div className="flex items-center">
        <div className="-ml-[5px] h-2.5 w-2.5 flex-shrink-0 rounded-full bg-red-500" />
        <div className="h-px flex-1 bg-red-500" />
        <span className="ml-1 flex-shrink-0 text-[10px] font-medium tabular-nums text-red-500">
          {format(now, 'HH:mm')}
        </span>
      </div>
    </div>
  );
}

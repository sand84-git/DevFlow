'use client';

import { useEffect, useState } from 'react';
import { db } from '@/lib/db';

export default function DBInitializer({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    db.open()
      .then(() => setIsReady(true))
      .catch(() => setIsReady(true)); // 에러 시에도 앱은 동작하도록
  }, []);

  if (!isReady) {
    return null;
  }

  return <>{children}</>;
}

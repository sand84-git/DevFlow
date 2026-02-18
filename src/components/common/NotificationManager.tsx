'use client';

import { useEffect, useRef } from 'react';
import { useScheduleStore } from '@/lib/store';
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  checkScheduleAlerts,
  cleanupFiredAlerts,
} from '@/lib/notifications';

const CHECK_INTERVAL = 60_000; // 1 minute

/**
 * Invisible component that:
 * 1. Requests notification permission on first visit
 * 2. Checks schedule alerts every minute
 */
export default function NotificationManager() {
  const schedules = useScheduleStore((s) => s.schedules);
  const permissionRequested = useRef(false);

  // Request permission once
  useEffect(() => {
    if (permissionRequested.current) return;
    permissionRequested.current = true;

    if (isNotificationSupported() && getNotificationPermission() === 'default') {
      requestNotificationPermission();
    }
  }, []);

  // Check alerts every minute
  useEffect(() => {
    if (!isNotificationSupported()) return;

    // Initial check
    checkScheduleAlerts(schedules);

    const interval = setInterval(() => {
      checkScheduleAlerts(schedules);
      cleanupFiredAlerts();
    }, CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [schedules]);

  return null;
}

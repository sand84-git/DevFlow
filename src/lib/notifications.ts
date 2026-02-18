import { format } from 'date-fns';
import type { Schedule } from '@/types';

// Track which alerts have already fired (prevent duplicates)
const firedAlerts = new Set<string>();

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isNotificationSupported()) return 'denied';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.requestPermission();
}

export function getNotificationPermission(): NotificationPermission {
  if (!isNotificationSupported()) return 'denied';
  return Notification.permission;
}

export function showNotification(
  title: string,
  options?: NotificationOptions,
): Notification | null {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return null;
  return new Notification(title, {
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    ...options,
  });
}

export function sendTestNotification(): void {
  showNotification('DevFlow 테스트 알림', {
    body: '알림이 정상적으로 작동합니다!',
    tag: 'test-notification',
  });
}

/**
 * Check all schedule alerts against current time.
 * Fires a notification if an alert time falls within the current minute window.
 */
export function checkScheduleAlerts(schedules: Schedule[]): void {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return;

  const now = new Date();

  for (const schedule of schedules) {
    if (!schedule.alerts || schedule.alerts.length === 0) continue;

    const startTime = new Date(schedule.startTime);
    // Skip past schedules (more than 1 day ago)
    if (startTime.getTime() < now.getTime() - 86_400_000) continue;

    for (const alert of schedule.alerts) {
      const alertTime = new Date(startTime.getTime() - alert.minutesBefore * 60_000);
      const diff = now.getTime() - alertTime.getTime();

      // Alert fires within 0~30 seconds after alert time
      if (diff >= 0 && diff < 30_000) {
        const alertKey = `${schedule.id}-${alert.minutesBefore}-${format(startTime, 'yyyyMMddHHmm')}`;
        if (firedAlerts.has(alertKey)) continue;
        firedAlerts.add(alertKey);

        const timeStr = format(startTime, 'HH:mm');
        const body =
          alert.minutesBefore === 0 ? '지금 시작' : `${alert.minutesBefore}분 후 시작`;

        showNotification(`[${timeStr}] ${schedule.title}`, {
          body,
          tag: `schedule-${alertKey}`,
        });
      }
    }
  }
}

/** Prevent unbounded growth of firedAlerts set */
export function cleanupFiredAlerts(): void {
  if (firedAlerts.size > 500) {
    firedAlerts.clear();
  }
}

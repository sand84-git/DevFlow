'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  format,
  addDays,
  addWeeks,
  addMonths,
  startOfWeek,
  endOfWeek,
  isToday as isTodayFn,
  getWeekOfMonth,
} from 'date-fns';
import { ko } from 'date-fns/locale';
import { useScheduleStore, useUIStore } from '@/lib/store';
import { useHolidayForDate } from '@/lib/calendar';
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  sendTestNotification,
} from '@/lib/notifications';
import type { ThemeMode } from '@/types';
import MiniCalendar from './MiniCalendar';

export default function Header() {
  const selectedDate = useScheduleStore((s) => s.selectedDate);
  const setSelectedDate = useScheduleStore((s) => s.setSelectedDate);
  const loadSchedules = useScheduleStore((s) => s.loadSchedules);
  const currentView = useUIStore((s) => s.currentView);
  const setView = useUIStore((s) => s.setView);
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const holiday = useHolidayForDate();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>('default');
  const calendarRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  // Sync notification permission state
  useEffect(() => {
    if (isNotificationSupported()) {
      setNotifPermission(getNotificationPermission());
    }
  }, [settingsOpen]);

  useEffect(() => {
    const saved = localStorage.getItem('devflow-theme');
    const initial: ThemeMode =
      saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    setTheme(initial);
    if (initial === 'system') {
      document.documentElement.classList.toggle(
        'dark',
        window.matchMedia('(prefers-color-scheme: dark)').matches,
      );
    } else {
      document.documentElement.classList.toggle('dark', initial === 'dark');
    }
  }, [setTheme]);

  // Listen for system preference changes when in 'system' mode
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => document.documentElement.classList.toggle('dark', mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  // Close dropdowns on outside click
  useEffect(() => {
    if (!calendarOpen && !settingsOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (calendarOpen && calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
      if (settingsOpen && settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [calendarOpen, settingsOpen]);

  const handleCalendarSelect = useCallback(() => {
    setCalendarOpen(false);
  }, []);

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    localStorage.setItem('devflow-theme', next);
    setTheme(next);
    if (next === 'system') {
      document.documentElement.classList.toggle(
        'dark',
        window.matchMedia('(prefers-color-scheme: dark)').matches,
      );
    } else {
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
  };

  // Navigation: prev / next / today
  const navigatePrev = useCallback(() => {
    let newDate: Date;
    switch (currentView) {
      case 'week':
        newDate = addWeeks(selectedDate, -1);
        break;
      case 'month':
        newDate = addMonths(selectedDate, -1);
        break;
      default:
        newDate = addDays(selectedDate, -1);
    }
    setSelectedDate(newDate);
    if (currentView === 'day') loadSchedules(newDate);
  }, [currentView, selectedDate, setSelectedDate, loadSchedules]);

  const navigateNext = useCallback(() => {
    let newDate: Date;
    switch (currentView) {
      case 'week':
        newDate = addWeeks(selectedDate, 1);
        break;
      case 'month':
        newDate = addMonths(selectedDate, 1);
        break;
      default:
        newDate = addDays(selectedDate, 1);
    }
    setSelectedDate(newDate);
    if (currentView === 'day') loadSchedules(newDate);
  }, [currentView, selectedDate, setSelectedDate, loadSchedules]);

  const navigateToday = useCallback(() => {
    const today = new Date();
    setSelectedDate(today);
    if (currentView === 'day') loadSchedules(today);
  }, [currentView, setSelectedDate, loadSchedules]);

  const isToday = isTodayFn(selectedDate);

  // View-specific date display text
  const dateDisplayText = useMemo(() => {
    switch (currentView) {
      case 'week': {
        const ws = startOfWeek(selectedDate, { weekStartsOn: 1 });
        const we = endOfWeek(selectedDate, { weekStartsOn: 1 });
        const weekNum = getWeekOfMonth(selectedDate, { weekStartsOn: 1 });
        return `${format(selectedDate, 'M')}월 ${weekNum}주차 (${format(ws, 'M/d')} ~ ${format(we, 'M/d')})`;
      }
      case 'month':
        return format(selectedDate, 'yyyy년 M월');
      default:
        return format(selectedDate, 'M월 d일 (EEEE)', { locale: ko });
    }
  }, [currentView, selectedDate]);

  const dateDisplayTextMobile = useMemo(() => {
    switch (currentView) {
      case 'week': {
        const ws = startOfWeek(selectedDate, { weekStartsOn: 1 });
        const we = endOfWeek(selectedDate, { weekStartsOn: 1 });
        return `${format(ws, 'M/d')} ~ ${format(we, 'M/d')}`;
      }
      case 'month':
        return format(selectedDate, 'yyyy.M');
      default:
        return format(selectedDate, 'M/d (EEE)', { locale: ko });
    }
  }, [currentView, selectedDate]);

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b bg-[var(--background)] px-4">
      <div className="flex items-center gap-1.5">
        <span className="mr-1.5 text-sm font-semibold tracking-tight">DevFlow</span>

        {/* Navigation arrows */}
        <button
          aria-label="이전"
          className="rounded-[2px] p-1 text-[var(--muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--foreground)]"
          onClick={navigatePrev}
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          aria-label="다음"
          className="rounded-[2px] p-1 text-[var(--muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--foreground)]"
          onClick={navigateNext}
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {/* Today button */}
        {!isToday && (
          <button
            className="rounded-[2px] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--foreground)]"
            onClick={navigateToday}
          >
            오늘
          </button>
        )}

        {/* Date display + mini calendar */}
        <div className="relative" ref={calendarRef}>
          <button
            aria-expanded={calendarOpen}
            aria-haspopup="dialog"
            aria-label="날짜 선택"
            className="flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs text-[var(--muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--foreground)]"
            onClick={() => setCalendarOpen((o) => !o)}
          >
            <span className="hidden sm:inline">{dateDisplayText}</span>
            <span className="sm:hidden">{dateDisplayTextMobile}</span>
            <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M19 9l-7 7-7-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {holiday && currentView === 'day' && (
            <span className="ml-1 text-xs font-medium text-red-500">{holiday.name}</span>
          )}
          {calendarOpen && (
            <div className="absolute left-0 top-full z-40 mt-1 rounded-md border bg-[var(--background)] shadow-lg">
              <MiniCalendar onSelectDate={handleCalendarSelect} />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1">
        <div aria-label="뷰 전환" className="mr-2 flex overflow-hidden rounded-[2px] border text-xs" role="group">
          {(['day', 'week', 'month'] as const).map((v) => (
            <button
              aria-label={v === 'day' ? '일간 뷰' : v === 'week' ? '주간 뷰' : '월간 뷰'}
              aria-pressed={currentView === v ? true : undefined}
              className={`px-2 py-1 transition-colors ${
                currentView === v
                  ? 'bg-[var(--foreground)] text-[var(--background)]'
                  : 'text-[var(--muted)] hover:text-[var(--foreground)]'
              }`}
              key={v}
              onClick={() => setView(v)}
            >
              {v === 'day' ? '일' : v === 'week' ? '주' : '월'}
            </button>
          ))}
        </div>

        <button
          aria-label="테마 전환"
          className="rounded-[2px] p-1.5 text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
          title={theme === 'light' ? '라이트 모드' : theme === 'dark' ? '다크 모드' : '시스템 모드'}
          onClick={cycleTheme}
        >
          {theme === 'light' ? (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path
                d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : theme === 'dark' ? (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path
                d="M21.752 15.002A9.72 9.72 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path
                d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>

        <div className="relative" ref={settingsRef}>
          <button
            aria-expanded={settingsOpen}
            aria-haspopup="true"
            aria-label="설정"
            className="rounded-[2px] p-1.5 text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
            onClick={() => setSettingsOpen((o) => !o)}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path
                d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a7 7 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.6 6.6 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.5 6.5 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a7 7 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {settingsOpen && (
            <div className="absolute right-0 top-full z-40 mt-1 w-56 rounded-md border bg-[var(--background)] p-3 shadow-lg">
              <p className="text-xs font-medium text-[var(--foreground)]">설정</p>

              {/* Notification section */}
              <div className="mt-3">
                <p className="text-[10px] font-medium text-[var(--muted)]">알림</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      notifPermission === 'granted'
                        ? 'bg-green-500'
                        : notifPermission === 'denied'
                          ? 'bg-red-500'
                          : 'bg-amber-500'
                    }`}
                  />
                  <span className="text-xs text-[var(--muted)]">
                    {notifPermission === 'granted'
                      ? '허용됨'
                      : notifPermission === 'denied'
                        ? '차단됨'
                        : '대기 중'}
                  </span>
                </div>

                {notifPermission === 'default' && (
                  <button
                    className="mt-2 w-full rounded-[2px] border px-2 py-1.5 text-xs text-[var(--foreground)] transition-colors hover:bg-[var(--surface-alt)]"
                    onClick={async () => {
                      const perm = await requestNotificationPermission();
                      setNotifPermission(perm);
                    }}
                  >
                    알림 권한 요청
                  </button>
                )}

                {notifPermission === 'granted' && (
                  <button
                    className="mt-2 w-full rounded-[2px] border px-2 py-1.5 text-xs text-[var(--foreground)] transition-colors hover:bg-[var(--surface-alt)]"
                    onClick={() => {
                      sendTestNotification();
                      setSettingsOpen(false);
                    }}
                  >
                    테스트 알림 보내기
                  </button>
                )}
              </div>

              {/* Offline info */}
              <div className="mt-3 border-t pt-3">
                <p className="text-[10px] font-medium text-[var(--muted)]">오프라인</p>
                <p className="mt-1 text-[10px] text-[var(--muted)]">
                  오프라인에서도 일정 조회, 추가, 수정이 가능합니다. AI 파싱은 네트워크 연결 시에만 사용됩니다.
                </p>
              </div>
            </div>
          )}
        </div>

        <button
          aria-label="사이드바 토글"
          className="rounded-[2px] p-1.5 text-[var(--muted)] transition-colors hover:text-[var(--foreground)] lg:hidden"
          onClick={toggleSidebar}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}

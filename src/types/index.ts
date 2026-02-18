// ─── Type Aliases ───────────────────────────────────────

export type ScheduleType = 'meeting' | 'focus' | 'task' | 'break' | 'other';

export type Priority = 'high' | 'medium' | 'low';

export type RepeatFrequency = 'daily' | 'weekly' | 'monthly' | 'custom';

export type AlertType = 'notification' | 'sound';

export type ThemeMode = 'light' | 'dark' | 'system';

export type FocusTimePreference = 'morning' | 'afternoon' | 'none';

export type ParseResultType = 'schedule' | 'todo';

export type ParseFieldKey =
  | 'title'
  | 'startTime'
  | 'endTime'
  | 'category'
  | 'type'
  | 'date'
  | 'priority'
  | 'estimatedMin';

export type ViewMode = 'day' | 'week';

// ─── Schedule ───────────────────────────────────────────

export interface RepeatRule {
  frequency: RepeatFrequency;
  interval: number;
  daysOfWeek?: number[];   // 0(일) ~ 6(토)
  dayOfMonth?: number;     // 매월 n일
  endDate?: Date;
  count?: number;          // n회 반복
}

export interface Alert {
  id: string;
  type: AlertType;
  minutesBefore: number;   // 0이면 정시
}

export interface Schedule {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
  type: ScheduleType;
  category: string;        // '개발' | '회의' | '개인' | '리뷰' 등
  repeat: RepeatRule | null;
  alerts: Alert[];
  source: string;          // 원본 자연어 입력 텍스트
  isAllDay: boolean;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Todo ───────────────────────────────────────────────

export interface Todo {
  id: string;
  title: string;
  done: boolean;
  estimatedMin: number;
  priority: Priority;
  scheduledSlot: string | null; // 연결된 Schedule ID
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── AI Parse ───────────────────────────────────────────

export interface ScheduleSummary {
  title: string;
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
  type: ScheduleType;
}

export interface ParseContext {
  existingSchedules?: ScheduleSummary[];
  workingHours?: WorkingHours;
}

export interface ParseRequest {
  input: string;
  date: string; // yyyy-MM-dd
  context?: ParseContext;
}

export interface ParseResult {
  type: ParseResultType;
  data: Partial<Schedule> | Partial<Todo>;
  confidence: number;      // 0 ~ 1
  fieldConfidence: Partial<Record<ParseFieldKey, number>>;
  suggestions?: string[];  // 대안 제안
}

export interface ParseResponse {
  success: boolean;
  data?: ParseResult[];
  error?: string;
}

// ─── Settings ───────────────────────────────────────────

export interface WorkingHours {
  start: string; // "HH:mm"
  end: string;   // "HH:mm"
}

export interface Settings {
  workingHours: WorkingHours;
  defaultAlerts: number[];           // 기본 알림 (분 전) e.g. [10, 60]
  theme: ThemeMode;
  focusTimePreference: FocusTimePreference;
}

// ─── UI ─────────────────────────────────────────────────

export interface TimeSlot {
  hour: number;
  minute: number;
  label: string;
}

// ─── Holiday ────────────────────────────────────────────

export interface Holiday {
  date: string; // yyyy-MM-dd
  name: string;
  isLunar: boolean;
  isSubstitute: boolean;
}

// ─── DnD ────────────────────────────────────────────────

export interface DragItem {
  id: string;
  type: ParseResultType;
}

export interface MoveDragData {
  type: 'move';
  schedule: Schedule;
}

export interface ResizeDragData {
  type: 'resize';
  schedule: Schedule;
}

export interface TodoDragData {
  type: 'todo-to-timeline';
  todo: Todo;
}

export type DragData = MoveDragData | ResizeDragData | TodoDragData;

// ─── Smart Scheduler ───────────────────────────────────

export interface FreeSlot {
  start: Date;
  end: Date;
  durationMin: number;
}

export interface FindFreeSlotsOptions {
  excludeLunch?: boolean;
  meetingBuffer?: number;
}

export interface PlacementSuggestion {
  todo: Todo;
  startTime: Date;
  endTime: Date;
  reason: string;
}

export interface SuggestPlacementOptions {
  focusTimePreference?: FocusTimePreference;
}

export interface ConflictInfo {
  conflicting: Schedule[];
  alternatives: { start: Date; end: Date }[];
}

export interface SmartScheduleResult {
  placements: PlacementSuggestion[];
  unplaced: Todo[];
}

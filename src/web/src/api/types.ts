import { clock, describeWeekdays, ordinal, weekdayName } from '../lib/when';

export type Weekday = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU';

export type Rule =
  | { type: 'once' }
  | { type: 'daily' }
  | { type: 'weekly'; byWeekday: Weekday[] }
  | { type: 'monthly_day'; dayOfMonth: number }
  | { type: 'monthly_nth'; nth: 1 | 2 | 3 | 4 | -1; weekday: Weekday }
  | { type: 'interval'; every: number; unit: 'days' | 'weeks' | 'months' };

export type Role = 'user' | 'admin';
export type Tier = 'basic' | 'regular' | 'advanced';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  tier: Tier;
}

export interface TierLimits {
  maxFolders: number | null;
  maxAlarmsPerFolder: number | null;
  repeatWithinDay: boolean;
  minRepeatSeconds: number | null;
  generatedSpeech: boolean;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  tier: Tier;
  verified: boolean;
  suspended: boolean;
  /** Seeded demonstration accounts, which the UI protects. */
  seeded: boolean;
  folders: number;
  alarms: number;
  createdAt: string;
}

export interface AdminUserList {
  items: AdminUser[];
  /** Published by the API so the UI never hard-codes the limits. */
  tiers: Record<string, TierLimits>;
}

export interface Session {
  user: User;
  csrfToken: string;
}

export interface Folder {
  id: string;
  name: string;
  /** #rrggbb: one of nine, or any other from a hue slider (lib/groupColors.ts). */
  color: string;
  alarmCount: number;
  enabledCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Alarm {
  id: string;
  /** Null while unfiled: made in the moment, sorted into a folder later. */
  folderId: string | null;
  name: string;
  note: string | null;
  enabled: boolean;
  timeOfDay: string;
  timezone: string;
  startDate: string;
  endDate: string | null;
  endTime: string | null;
  endAfterOccurrences: number | null;
  speechText: string | null;
  speechFinalText: string | null;
  speechVoice: 'male' | 'female' | null;
  endTimeOfDay: string | null;
  repeatEvery: number | null;
  repeatUnit: 'seconds' | 'minutes' | 'hours' | null;
  rule: Rule;
  /** Removes itself once it has no occurrence left to fire. */
  selfDestruct: boolean;
  /**
   * Made with the wizard's Now: repeating, its start passes in silence and
   * its first ring is one interval in, saved or played.
   */
  startsNow: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlarmList {
  items: Alarm[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * The body PUT /alarms/:id takes, built from an alarm as it is, in another
 * group (null for none). The schema refuses unknown properties, so this names
 * exactly the fields it accepts; `enabled` is not one of them and is left
 * as it was.
 */
export function alarmMoveBody(alarm: Alarm, folderId: string | null) {
  return {
    folderId,
    name: alarm.name,
    note: alarm.note,
    timeOfDay: alarm.timeOfDay,
    timezone: alarm.timezone,
    startDate: alarm.startDate,
    endDate: alarm.endDate,
    endTime: alarm.endTime,
    endAfterOccurrences: alarm.endAfterOccurrences,
    speechText: alarm.speechText,
    speechFinalText: alarm.speechFinalText,
    speechVoice: alarm.speechVoice,
    endTimeOfDay: alarm.endTimeOfDay,
    repeatEvery: alarm.repeatEvery,
    repeatUnit: alarm.repeatUnit,
    rule: alarm.rule,
    selfDestruct: alarm.selfDestruct,
  };
}

export type AlarmSort = 'name' | 'created' | 'next';

/** The within-day window, as a phrase to sit alongside the rule. */
export function describeWindow(alarm: {
  timeOfDay: string;
  speechText?: string | null;
  speechFinalText?: string | null;
  speechVoice?: 'male' | 'female' | null;
  endTimeOfDay?: string | null;
  repeatEvery?: number | null;
  repeatUnit?: 'seconds' | 'minutes' | 'hours' | null;
}): string | undefined {
  if (!alarm.endTimeOfDay || !alarm.repeatEvery || !alarm.repeatUnit) return undefined;
  const unit = alarm.repeatEvery === 1 ? alarm.repeatUnit.replace(/s$/, '') : alarm.repeatUnit;
  return `every ${alarm.repeatEvery} ${unit} from ${clock(alarm.timeOfDay)} to ${clock(alarm.endTimeOfDay)}`;
}

/** A rule as people say it, for the Repeats column, the tiles and the wizard's review. */
export function describeRule(rule: Rule): string {
  switch (rule.type) {
    case 'once':
      return 'Once';
    case 'daily':
      return 'Every day';
    case 'weekly':
      return describeWeekdays(rule.byWeekday);
    case 'monthly_day':
      return `Monthly on the ${ordinal(rule.dayOfMonth)}`;
    case 'monthly_nth': {
      const position =
        rule.nth === -1 ? 'last' : (['first', 'second', 'third', 'fourth'][rule.nth - 1] ?? ordinal(rule.nth));
      return `Monthly on the ${position} ${weekdayName(rule.weekday, 'long')}`;
    }
    case 'interval': {
      const unit = rule.unit.replace(/s$/, '');
      return rule.every === 1 ? `Every ${unit}` : `Every ${rule.every} ${rule.unit}`;
    }
  }
}

export interface Occurrence {
  utc: string;
  local: string;
}

/** The schedule half of an alarm, which is all POST /alarms/preview needs. */
export interface PreviewRequest {
  timeOfDay: string;
  timezone?: string;
  startDate: string;
  endDate?: string | null;
  endTime?: string | null;
  endAfterOccurrences?: number | null;
  speechText?: string | null;
  speechFinalText?: string | null;
  speechVoice?: 'male' | 'female' | null;
  endTimeOfDay?: string | null;
  repeatEvery?: number | null;
  repeatUnit?: 'seconds' | 'minutes' | 'hours' | null;
  rule: Rule;
  startsNow?: boolean;
  from?: string;
}

/** Two alarms that share an instant: A is in the group asked about, B anywhere. */
export interface ConflictPair {
  alarmAId: string;
  alarmAName: string;
  alarmBId: string;
  alarmBName: string;
  /** B's group, or null when it is in none. */
  alarmBFolderId: string | null;
  alarmBFolderName: string | null;
  firstUtc: string;
  collisionCount: number;
}

/**
 * A schedule not yet saved, to check against R-08, and the alarm it replaces.
 * Its group does not matter: R-08 covers every group.
 */
export interface ConflictCheckRequest extends Omit<PreviewRequest, 'from'> {
  alarmId?: string;
}

/** An alarm a schedule not yet saved would ring at the same moment as (R-08), and where. */
export interface ScheduleConflict {
  alarmId: string;
  alarmName: string;
  /** Its group, or null when it is in none. */
  folderId: string | null;
  folderName: string | null;
  /** How many instants the two would share in the window. */
  collisionCount: number;
  /** The first of them, earliest first, on the schedule's own clock: at most 50. */
  collisions: Occurrence[];
}

export interface FolderSummary {
  alarmCount: number;
  enabledCount: number;
  occurrencesNext7Days: number;
  nextOccurrence: Occurrence | null;
}

export interface AlarmDraft {
  step: number;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface UiState {
  folderId: string | null;
  sort: AlarmSort | null;
  enabled: boolean | null;
  updatedAt: string | null;
}

/** Registration's answer: the account exists but is not usable yet. */
export interface PendingVerification {
  email: string;
  verificationRequired: boolean;
  emailSent: boolean;
  expiresAt: string;
  /** Present only where the server is not really sending mail. */
  code?: string;
}

export interface UpcomingOccurrence {
  alarmId: string;
  alarmName: string;
  folderId: string | null;
  folderName: string | null;
  timezone: string;
  note: string | null;
  speechText: string | null;
  speechFinalText: string | null;
  speechVoice: 'male' | 'female' | null;
  indexInDay: number;
  countInDay: number;
  utc: string;
  local: string;
}

/**
 * One press of play: the alarm run as if the press were its start time. Its
 * rings are evenly spaced: the first at `firstRingAt`, then one every
 * `everySeconds`, `ringCount` in all, the last at `endsAt`.
 */
export interface AlarmRun {
  id: string;
  alarmId: string;
  alarmName: string;
  folderId: string | null;
  folderName: string | null;
  startedAt: string;
  firstRingAt: string;
  /** Null when it rings once. */
  everySeconds: number | null;
  ringCount: number;
  endsAt: string;
}

/** A ring of an alarm that is playing, with its place in the run. */
export interface UpcomingRunRing {
  runId: string;
  alarmId: string;
  alarmName: string;
  folderId: string | null;
  folderName: string | null;
  timezone: string;
  note: string | null;
  speechText: string | null;
  speechFinalText: string | null;
  speechVoice: 'male' | 'female' | null;
  indexInRun: number;
  countInRun: number;
  utc: string;
  local: string;
}

export interface UpcomingList {
  /** The enabled alarms' own rings; a playing alarm's wait until its run ends. */
  items: UpcomingOccurrence[];
  /** Steps of any sequence currently running, in the same window. */
  sequenceSteps: UpcomingStep[];
  /** Rings of the alarms that are playing, on or off, in the same window. */
  runRings: UpcomingRunRing[];
  /** Every alarm that is playing. */
  alarmRuns: AlarmRun[];
  /** The server's idea of now, so a client can measure its own drift. */
  now: string;
  withinMinutes: number;
}

export type StepKind = 'action' | 'pause';

/** An alarm's latest ring in the last day, for Up next once few rings are ahead. */
export interface RecentRing {
  alarmId: string;
  alarmName: string;
  folderId: string | null;
  folderName: string | null;
  timezone: string;
  utc: string;
  local: string;
  /** Rang because play was pressed, rather than by its own schedule. */
  played: boolean;
}

/** The run that ended last, which the Running card shows while nothing runs. */
export interface LastRun {
  kind: 'alarm' | 'sequence';
  runId: string;
  /** The alarm's or the sequence's own id, to play it again. */
  id: string;
  name: string;
  folderId: string | null;
  folderName: string | null;
  startedAt: string;
  /** Its last ring or step, or the stop. */
  endedAt: string;
  endedReason: 'completed' | 'stopped';
  /** An alarm's rings, and how many had come due when it ended. Null for a sequence. */
  rings: { count: number; rung: number; everySeconds: number | null } | null;
}

export interface RecentList {
  /** Each alarm's latest ring in the last day, newest first. */
  rings: RecentRing[];
  lastRun: LastRun | null;
  now: string;
}

export interface SequenceStep {
  id: string;
  position: number;
  kind: StepKind;
  label: string;
  durationSeconds: number;
  speechText: string | null;
}

export interface SequenceRun {
  id: string;
  startedAt: string;
  endsAt: string;
  endedAt: string | null;
  endedReason: 'completed' | 'stopped' | null;
}

export type RepeatMode = 'once' | 'duration' | 'count';

export interface Sequence {
  id: string;
  name: string;
  repeatMode: RepeatMode;
  repeatSeconds: number | null;
  repeatCount: number | null;
  closingText: string | null;
  steps: SequenceStep[];
  /** One pass through the chain. */
  cycleSeconds: number;
  /** Activation to finish; for `duration` this is the window asked for. */
  runSeconds: number;
  activeRun: SequenceRun | null;
  createdAt: string;
  updatedAt: string;
}

export interface SequenceList {
  items: Sequence[];
}

/**
 * A step due soon.
 *
 * Its own type rather than an UpcomingOccurrence, because a step has no
 * timezone, no folder and no place in a day. The scheduler handles both.
 */
export interface UpcomingStep {
  sequenceId: string;
  sequenceName: string;
  runId: string;
  stepId: string | null;
  kind: StepKind | 'closing';
  label: string;
  speechText: string | null;
  cycle: number;
  position: number;
  offsetSeconds: number;
  durationSeconds: number;
  utc: string;
}

export interface PasswordResetIssued {
  email: string;
  expiresAt: string;
  emailSent: boolean;
  /** Present only where the server is not really sending mail. */
  code?: string;
}

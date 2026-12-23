import { Type, type Static } from '@sinclair/typebox';
import { UpcomingStepSchema } from './sequences.js';
import { TimestampSchema, UuidSchema } from './common.js';
import { RuleSchema } from './rule.js';

/** R-11: 24-hour HH:mm, 00:00 through 23:59. 24:00 does not match. */
export const TimeOfDaySchema = Type.String({
  pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$',
  examples: ['07:30', '23:59'],
});

// Character classes rather than \d, so the pattern survives being read as a
// plain string by both Ajv and the OpenAPI document.
export const DateOnlySchema = Type.String({
  pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$',
  examples: ['2026-06-15'],
});

/**
 * A nullable string in a request body, written as a nullable *type* rather
 * than a union of string and null.
 *
 * Type.Union([Type.String(), Type.Null()]) compiles to anyOf, and Ajv - with
 * the type coercion Fastify enables by default - satisfies the string branch
 * by turning null into the empty string. Where the string branch has no
 * pattern to fail, the coercion sticks: speechText arrived as "" rather than
 * absent, and the rule that refuses a blank message refused every alarm that
 * simply had none. Dated fields escaped only because "" fails their pattern
 * and Ajv then falls through to the null branch.
 *
 * A nullable type has no branch to coerce into, so null stays null.
 */
const NullableString = (options: { maxLength: number }) =>
  Type.Unsafe<string | null>({ type: ['string', 'null'], ...options });

/**
 * The same trap, one type along. A union of integer and null let Ajv coerce
 * an out-of-range 0 into null rather than rejecting it, so asking to end
 * after zero occurrences produced an alarm that never ends - accepted with a
 * 201, meaning something other than what was asked for.
 */
const NullableInteger = (options: { minimum: number; maximum: number }) =>
  Type.Unsafe<number | null>({ type: ['integer', 'null'], ...options });

export const AlarmSchema = Type.Object(
  {
    id: UuidSchema,
    /** Null while an alarm is unfiled: made in the moment, sorted later. */
    folderId: Type.Union([UuidSchema, Type.Null()]),
    name: Type.String(),
    note: Type.Union([Type.String(), Type.Null()]),
    enabled: Type.Boolean(),
    timeOfDay: TimeOfDaySchema,
    timezone: Type.String(),
    startDate: DateOnlySchema,
    endDate: Type.Union([DateOnlySchema, Type.Null()]),
    endTime: Type.Union([TimeOfDaySchema, Type.Null()]),
    endAfterOccurrences: Type.Union([Type.Integer(), Type.Null()]),
    speechText: Type.Union([Type.String(), Type.Null()]),
    speechFinalText: Type.Union([Type.String(), Type.Null()]),
    speechVoice: Type.Union([Type.Literal('male'), Type.Literal('female'), Type.Null()]),
    endTimeOfDay: Type.Union([TimeOfDaySchema, Type.Null()]),
    repeatEvery: Type.Union([Type.Integer(), Type.Null()]),
    repeatUnit: Type.Union([
      Type.Literal('seconds'),
      Type.Literal('minutes'),
      Type.Literal('hours'),
      Type.Null(),
    ]),
    rule: RuleSchema,
    selfDestruct: Type.Boolean(),
    /** Made with the wizard's Now; see `startsNow` on the request body. */
    startsNow: Type.Boolean(),
    createdAt: TimestampSchema,
    updatedAt: TimestampSchema,
  }
);
export type Alarm = Static<typeof AlarmSchema>;

/** The schedule half of an alarm, shared by create, update and preview. */
const scheduleProperties = {
  timeOfDay: TimeOfDaySchema,
  timezone: Type.Optional(Type.String({ minLength: 1, maxLength: 64 })),
  startDate: DateOnlySchema,
  endDate: Type.Optional(Type.Union([DateOnlySchema, Type.Null()])),
  /** An optional time on endDate, ending the series at a precise instant. */
  endTime: Type.Optional(Type.Union([TimeOfDaySchema, Type.Null()])),
  endAfterOccurrences: Type.Optional(NullableInteger({ minimum: 1, maximum: 1000 })),
  /**
   * Spoken aloud when the alarm fires, by the browser's own speech
   * synthesis. The voice is a preference rather than a named voice, because
   * the voices installed differ from one machine to the next.
   */
  speechText: Type.Optional(NullableString({ maxLength: 200 })),
  /** Replaces speechText on the last occurrence of each day, when set. */
  speechFinalText: Type.Optional(NullableString({ maxLength: 200 })),
  speechVoice: Type.Optional(
    Type.Union([Type.Literal('male'), Type.Literal('female'), Type.Null()]),
  ),
  /**
   * Repeating within each selected day: the rule picks the days, these pick
   * the times on them. All three together or none.
   *
   * endTimeOfDay closes the window each day; endDate ends the series.
   */
  endTimeOfDay: Type.Optional(Type.Union([TimeOfDaySchema, Type.Null()])),
  repeatEvery: Type.Optional(NullableInteger({ minimum: 1, maximum: 1440 })),
  repeatUnit: Type.Optional(
    Type.Union([
      Type.Literal('seconds'),
      Type.Literal('minutes'),
      Type.Literal('hours'),
      Type.Null(),
    ]),
  ),
  rule: RuleSchema,
  /**
   * Deletes itself once it has no occurrence left to fire. For an alarm
   * made for one specific moment, that is just after the moment.
   */
  selfDestruct: Type.Optional(Type.Boolean()),
  /**
   * Made with Now: timeOfDay is the moment it was saved, which passes in
   * silence. Repeating within the day, it first rings one interval later and
   * counts its rings from there, and play does the same from the press.
   * Without a repeat it rings at its start either way. Defaults to false, an
   * alarm set for a time, which rings at its start; an update that leaves it
   * out keeps what the alarm had.
   */
  startsNow: Type.Optional(Type.Boolean()),
};

export const CreateAlarmBodySchema = Type.Object(
  {
    /** Omitted or null to leave it unfiled. */
    folderId: Type.Optional(Type.Union([UuidSchema, Type.Null()])),
    name: Type.String({ minLength: 1, maxLength: 80 }),
    note: Type.Optional(NullableString({ maxLength: 500 })),
    enabled: Type.Optional(Type.Boolean()),
    ...scheduleProperties,
  },
  { additionalProperties: false }
);
export type CreateAlarmBody = Static<typeof CreateAlarmBodySchema>;

/** Updates replace the alarm wholesale; enable/disable has its own routes. */
export const UpdateAlarmBodySchema = Type.Object(
  {
    folderId: Type.Optional(Type.Union([UuidSchema, Type.Null()])),
    name: Type.String({ minLength: 1, maxLength: 80 }),
    note: Type.Optional(NullableString({ maxLength: 500 })),
    ...scheduleProperties,
  },
  { additionalProperties: false }
);
export type UpdateAlarmBody = Static<typeof UpdateAlarmBodySchema>;

export const ListAlarmsQuerySchema = Type.Object(
  {
    folderId: Type.Optional(UuidSchema),
    /** The alarms with no folder at all. Ignored when folderId is given. */
    unfiled: Type.Optional(Type.Boolean()),
    enabled: Type.Optional(Type.Boolean()),
    q: Type.Optional(Type.String({ maxLength: 100 })),
    sort: Type.Optional(
      Type.Union([Type.Literal('name'), Type.Literal('created'), Type.Literal('next')]),
    ),
    page: Type.Optional(Type.Integer({ minimum: 1, default: 1 })),
    pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 25 })),
  },
  { additionalProperties: false }
);
export type ListAlarmsQuery = Static<typeof ListAlarmsQuerySchema>;

export const AlarmListSchema = Type.Object({
  items: Type.Array(AlarmSchema),
  total: Type.Integer(),
  page: Type.Integer(),
  pageSize: Type.Integer(),
});

export const OccurrenceSchema = Type.Object({
  utc: Type.String({ examples: ['2026-10-04T13:30:00Z'] }),
  local: Type.String({ examples: ['2026-10-04T09:30:00-04:00'] }),
});

export const OccurrenceListSchema = Type.Object({ items: Type.Array(OccurrenceSchema) });

/**
 * Preview takes an unsaved alarm: only the schedule matters, so folderId and
 * name are neither required nor consulted. Nothing is persisted and neither
 * R-08 nor R-09 is evaluated.
 */
export const PreviewBodySchema = Type.Object(
  {
    ...scheduleProperties,
    from: Type.Optional(Type.String({ format: 'date-time' })),
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 50, default: 10 })),
  },
  { additionalProperties: false },
);
export type PreviewBody = Static<typeof PreviewBodySchema>;

export const OccurrencesQuerySchema = Type.Object(
  {
    from: Type.Optional(Type.String({ format: 'date-time' })),
    to: Type.Optional(Type.String({ format: 'date-time' })),
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 50, default: 10 })),
  },
  { additionalProperties: false },
);
export type OccurrencesQuery = Static<typeof OccurrencesQuerySchema>;

export const FolderSummarySchema = Type.Object({
  alarmCount: Type.Integer(),
  enabledCount: Type.Integer(),
  occurrencesNext7Days: Type.Integer(),
  nextOccurrence: Type.Union([OccurrenceSchema, Type.Null()]),
});

/**
 * Two alarms that share an instant, at least one of them in the group asked
 * about: A always is, and B is in it too, in another group, or in none.
 */
export const ConflictPairSchema = Type.Object({
  alarmAId: UuidSchema,
  alarmAName: Type.String(),
  alarmBId: UuidSchema,
  alarmBName: Type.String(),
  /** B's group, or null when it is in none. */
  alarmBFolderId: Type.Union([UuidSchema, Type.Null()]),
  alarmBFolderName: Type.Union([Type.String(), Type.Null()]),
  firstUtc: Type.String(),
  collisionCount: Type.Integer(),
});

export const ConflictListSchema = Type.Object({
  items: Type.Array(ConflictPairSchema),
  windowDays: Type.Integer(),
});

/**
 * A schedule not yet saved, checked against R-08 before it is: the schedule
 * as preview takes it and, for an edit, the alarm it would replace, which is
 * never compared with itself. Which group it would be in does not matter:
 * R-08 covers every group.
 */
export const ConflictCheckBodySchema = Type.Object(
  {
    ...scheduleProperties,
    alarmId: Type.Optional(UuidSchema),
  },
  { additionalProperties: false },
);
export type ConflictCheckBody = Static<typeof ConflictCheckBodySchema>;

/** An alarm the schedule would ring at the same moment as, and where. */
export const ScheduleConflictSchema = Type.Object({
  alarmId: UuidSchema,
  alarmName: Type.String(),
  /** Its group, or null when it is in none. */
  folderId: Type.Union([UuidSchema, Type.Null()]),
  folderName: Type.Union([Type.String(), Type.Null()]),
  /** How many instants the two would share in the window. */
  collisionCount: Type.Integer(),
  /** The first of them, earliest first, on the schedule's own clock: at most 50. */
  collisions: Type.Array(OccurrenceSchema),
});

export const ScheduleConflictListSchema = Type.Object({
  items: Type.Array(ScheduleConflictSchema),
  windowDays: Type.Integer(),
});

export const BulkEnableBodySchema = Type.Object(
  {
    ids: Type.Array(UuidSchema, { minItems: 1, maxItems: 100 }),
    enabled: Type.Boolean(),
  },
  { additionalProperties: false },
);
export type BulkEnableBody = Static<typeof BulkEnableBodySchema>;

/** One upcoming occurrence, with enough context to render a notification. */
export const UpcomingOccurrenceSchema = Type.Object({
  alarmId: UuidSchema,
  alarmName: Type.String(),
  /** Both null for an unfiled alarm, which still has to raise its notification. */
  folderId: Type.Union([UuidSchema, Type.Null()]),
  folderName: Type.Union([Type.String(), Type.Null()]),
  timezone: Type.String(),
  note: Type.Union([Type.String(), Type.Null()]),
  speechText: Type.Union([Type.String(), Type.Null()]),
  speechFinalText: Type.Union([Type.String(), Type.Null()]),
  speechVoice: Type.Union([Type.Literal('male'), Type.Literal('female'), Type.Null()]),
  indexInDay: Type.Integer(),
  countInDay: Type.Integer(),
  utc: Type.String(),
  local: Type.String(),
});

/**
 * One press of play: an alarm run as if the press were its start time.
 *
 * Its rings are evenly spaced, so three numbers give them all: the first at
 * `firstRingAt`, then one every `everySeconds`, `ringCount` in all, the last
 * at `endsAt`.
 */
export const AlarmRunSchema = Type.Object({
  id: UuidSchema,
  alarmId: UuidSchema,
  alarmName: Type.String(),
  folderId: Type.Union([UuidSchema, Type.Null()]),
  folderName: Type.Union([Type.String(), Type.Null()]),
  startedAt: TimestampSchema,
  firstRingAt: TimestampSchema,
  /** Null when it rings once. */
  everySeconds: Type.Union([Type.Integer(), Type.Null()]),
  ringCount: Type.Integer(),
  endsAt: TimestampSchema,
});
export type AlarmRun = Static<typeof AlarmRunSchema>;

/**
 * A ring of an alarm that is playing. An occurrence's fields, so the browser
 * says and shows it the same way, with its place in the run rather than in
 * its day.
 */
export const UpcomingRunRingSchema = Type.Object({
  runId: UuidSchema,
  alarmId: UuidSchema,
  alarmName: Type.String(),
  folderId: Type.Union([UuidSchema, Type.Null()]),
  folderName: Type.Union([Type.String(), Type.Null()]),
  timezone: Type.String(),
  note: Type.Union([Type.String(), Type.Null()]),
  speechText: Type.Union([Type.String(), Type.Null()]),
  speechFinalText: Type.Union([Type.String(), Type.Null()]),
  speechVoice: Type.Union([Type.Literal('male'), Type.Literal('female'), Type.Null()]),
  indexInRun: Type.Integer(),
  countInRun: Type.Integer(),
  utc: Type.String(),
  local: Type.String(),
});

export const UpcomingListSchema = Type.Object({
  /**
   * The enabled alarms' own rings. While an alarm plays, its own rings wait
   * until the run is over, so the two never sound at once.
   */
  items: Type.Array(UpcomingOccurrenceSchema),
  /**
   * Steps of any sequence currently running, in the same window.
   *
   * A separate array because a step is not an alarm occurrence - it has no
   * zone, no folder and no place in a day. The browser arms timers from both,
   * so there is still one scheduler and one voice path.
   */
  sequenceSteps: Type.Array(UpcomingStepSchema),
  /**
   * Rings of the alarms that are playing, in the same window, whether or not
   * the alarm is turned on: off only stops an alarm ringing by itself. Like a
   * sequence's steps, the window reaches back a moment, so the ring at the
   * press reaches a poll made just after it.
   */
  runRings: Type.Array(UpcomingRunRingSchema),
  /** Every alarm that is playing, whatever the window. */
  alarmRuns: Type.Array(AlarmRunSchema),
  /** The server's idea of now, so a client can measure its own drift. */
  now: Type.String({ format: 'date-time' }),
  withinMinutes: Type.Integer(),
});

/**
 * An alarm's latest ring in the last day, which Up next lists once fewer
 * rings are ahead than it has rows. "Rang" means it came due.
 */
export const RecentRingSchema = Type.Object({
  alarmId: UuidSchema,
  alarmName: Type.String(),
  folderId: Type.Union([UuidSchema, Type.Null()]),
  folderName: Type.Union([Type.String(), Type.Null()]),
  timezone: Type.String(),
  utc: TimestampSchema,
  local: Type.String(),
  /** Rang because play was pressed, rather than by its own schedule. */
  played: Type.Boolean(),
});
export type RecentRing = Static<typeof RecentRingSchema>;

/**
 * The run that ended last, of an alarm or a sequence, which the Running card
 * shows while nothing runs, so it can be played again.
 */
export const LastRunSchema = Type.Object({
  kind: Type.Union([Type.Literal('alarm'), Type.Literal('sequence')]),
  runId: UuidSchema,
  /** The alarm's or the sequence's own id, to play it again. */
  id: UuidSchema,
  name: Type.String(),
  /** Null for a sequence, which is in no group, and for an alarm in none. */
  folderId: Type.Union([UuidSchema, Type.Null()]),
  folderName: Type.Union([Type.String(), Type.Null()]),
  startedAt: TimestampSchema,
  /** Its last ring or step, or the stop. */
  endedAt: TimestampSchema,
  endedReason: Type.Union([Type.Literal('completed'), Type.Literal('stopped')]),
  /** An alarm's rings, and how many had come due when it ended. Null for a sequence. */
  rings: Type.Union([
    Type.Object({
      count: Type.Integer(),
      rung: Type.Integer(),
      everySeconds: Type.Union([Type.Integer(), Type.Null()]),
    }),
    Type.Null(),
  ]),
});
export type LastRun = Static<typeof LastRunSchema>;

export const RecentListSchema = Type.Object({
  /** Each alarm's latest ring in the last day, newest first, at most ten. */
  rings: Type.Array(RecentRingSchema),
  /** Null until something has been played or a sequence started. */
  lastRun: Type.Union([LastRunSchema, Type.Null()]),
  /** The server's idea of now, as in the upcoming list. */
  now: Type.String({ format: 'date-time' }),
});

export const UpcomingQuerySchema = Type.Object(
  {
    withinMinutes: Type.Optional(Type.Integer({ minimum: 1, maximum: 1440, default: 60 })),
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 200, default: 50 })),
  },
  { additionalProperties: false },
);
export type UpcomingQuery = Static<typeof UpcomingQuerySchema>;

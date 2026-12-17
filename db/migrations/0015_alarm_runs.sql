-- Play: an alarm started now, as if now were its start time.
--
-- Decided on 17 December 2026; the reasoning is in CLAUDE.md, under "The
-- signed-in app".

-- Whether the alarm was made with the wizard's Now rather than at a time
-- chosen by hand.
--
-- Until here Now reached the server as a plain time of day, which is all a
-- schedule needed. The difference shows once the alarm repeats within the
-- day: a Now alarm's start is the moment it was saved, which passes in
-- silence, so its first ring comes one interval later and its count of rings
-- starts there. An alarm set for a time rings at its start. Play follows the
-- same rule from the press, which is why it has to be remembered.
ALTER TABLE alarms ADD COLUMN starts_now boolean NOT NULL DEFAULT false;


-- A run is one press of play.
--
-- One day of the alarm's pattern, measured from `started_at` in elapsed
-- seconds rather than from a time of day, the way a sequence's steps are:
-- "every 45 minutes, three times" pressed at 13:10 rings at 13:10, 13:55 and
-- 14:40, whatever the alarm's own schedule says. The rings are computed from
-- the alarm, not stored, so they follow an edit made while it plays.
--
-- Kept as rows rather than in the browser for the same reasons as
-- sequence_runs: closing the tab does not lose it, and the server can say
-- what should be ringing without being told.
CREATE TABLE alarm_runs (
    id           uuid        PRIMARY KEY,
    alarm_id     uuid        NOT NULL REFERENCES alarms (id) ON DELETE CASCADE,
    user_id      uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,

    started_at   timestamptz NOT NULL,

    -- Set when the run ends, by whichever route. Null means playing.
    ended_at     timestamptz,

    --   completed  its last ring has rung
    --   stopped    stopped by hand before then
    ended_reason text,

    CONSTRAINT alarm_runs_ended_reason_values
        CHECK (ended_reason IS NULL OR ended_reason IN ('completed', 'stopped')),
    CONSTRAINT alarm_runs_ended_together
        CHECK ((ended_at IS NULL) = (ended_reason IS NULL)),
    CONSTRAINT alarm_runs_ended_after_started
        CHECK (ended_at IS NULL OR ended_at >= started_at)
);

-- One run of an alarm at a time, held by the database: a double click or two
-- tabs pressing play at once is the ordinary case.
CREATE UNIQUE INDEX alarm_runs_one_active_per_alarm
    ON alarm_runs (alarm_id)
    WHERE ended_at IS NULL;

CREATE INDEX alarm_runs_user_active_idx
    ON alarm_runs (user_id)
    WHERE ended_at IS NULL;

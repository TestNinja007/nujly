import { describe, expect, it } from 'vitest';
import type { RepeatMode, Sequence, SequenceStep } from '../api/types';
import { endedSegments, runProgress } from './sequenceRun';

const START = new Date('2026-12-17T13:00:00Z');
const at = (seconds: number) => new Date(START.getTime() + seconds * 1000);

function step(position: number, label: string, durationSeconds: number): SequenceStep {
  return {
    id: `step-${position}`,
    position,
    kind: label === 'Pause' ? 'pause' : 'action',
    label,
    durationSeconds,
    speechText: null,
  };
}

function running(
  steps: SequenceStep[],
  repeat: { mode: RepeatMode; seconds?: number; count?: number },
): Sequence {
  const cycle = steps.reduce((total, item) => total + item.durationSeconds, 0);
  const runSeconds =
    repeat.mode === 'once'
      ? cycle
      : repeat.mode === 'count'
        ? cycle * (repeat.count ?? 1)
        : (repeat.seconds ?? 0);
  return {
    id: 'sequence-1',
    name: 'Test',
    repeatMode: repeat.mode,
    repeatSeconds: repeat.seconds ?? null,
    repeatCount: repeat.count ?? null,
    closingText: null,
    steps,
    cycleSeconds: cycle,
    runSeconds,
    activeRun: {
      id: 'run-1',
      startedAt: START.toISOString(),
      endsAt: at(runSeconds).toISOString(),
      endedAt: null,
      endedReason: null,
    },
    createdAt: START.toISOString(),
    updatedAt: START.toISOString(),
  };
}

/** The morning stretch: back, pause, hip, pause, leg, once. 85 seconds. */
const stretch = running(
  [
    step(1, 'Back stretch', 30),
    step(2, 'Pause', 10),
    step(3, 'Hip stretch', 30),
    step(4, 'Pause', 10),
    step(5, 'Leg stretch', 5),
  ],
  { mode: 'once' },
);

describe('a running sequence', () => {
  it('is at its first step the moment it starts', () => {
    const progress = runProgress(stretch, START);
    expect(progress?.step.label).toBe('Back stretch');
    expect(progress?.stepNumber).toBe(1);
    expect(progress?.next).toBe('Pause');
    expect(progress?.nextAt).toEqual(at(30));
  });

  it('knows the step under way and how much of each step has gone', () => {
    const progress = runProgress(stretch, at(35));
    expect(progress?.step.label).toBe('Pause');
    expect(progress?.stepNumber).toBe(2);
    expect(progress?.stepCount).toBe(5);
    expect(progress?.stepStartedAt).toEqual(at(30));
    expect(progress?.nextAt).toEqual(at(40));
    expect(progress?.next).toBe('Hip stretch');
    expect(progress?.segments.map((segment) => segment.done)).toEqual([1, 0.5, 0, 0, 0]);
  });

  it('counts down to the end on its last step', () => {
    const progress = runProgress(stretch, at(84));
    expect(progress?.step.label).toBe('Leg stretch');
    expect(progress?.next).toBeNull();
    expect(progress?.nextAt).toEqual(at(85));
    expect(progress?.passes).toBe(1);
  });

  it('is over at its end, even before the server has closed it', () => {
    expect(runProgress(stretch, at(85))).toBeUndefined();
  });

  it('reads a device clock behind the server as the start', () => {
    expect(runProgress(stretch, at(-3))?.step.label).toBe('Back stretch');
  });

  it('goes round again, and says which pass it is on', () => {
    const standUp = running([step(1, 'Stand up', 60), step(2, 'Back to work', 2640)], {
      mode: 'count',
      count: 3,
    });
    const progress = runProgress(standUp, at(2700 + 2690));
    expect(progress?.pass).toBe(2);
    expect(progress?.passes).toBe(3);
    expect(progress?.step.label).toBe('Back to work');
    // The last step of a pass leads to the first of the next.
    expect(progress?.next).toBe('Stand up');
    expect(progress?.nextAt).toEqual(at(5400));
  });

  it('ends a window mid-step, and says nothing of steps after it', () => {
    // Every 45 minutes for eight hours: the eleventh pass is cut short.
    const standUp = running([step(1, 'Stand up', 60), step(2, 'Back to work', 2640)], {
      mode: 'duration',
      seconds: 28_800,
    });
    const progress = runProgress(standUp, at(27_000 + 100));
    expect(progress?.pass).toBe(11);
    expect(progress?.passes).toBeNull();
    expect(progress?.step.label).toBe('Back to work');
    expect(progress?.next).toBeNull();
    expect(progress?.nextAt).toEqual(at(28_800));
    expect(progress?.segments.map((segment) => segment.seconds)).toEqual([60, 1740]);
  });

  it('drops a step that would start after the window has closed', () => {
    const late = running([step(1, 'Stand up', 60), step(2, 'Back to work', 2640)], {
      mode: 'duration',
      seconds: 2700 + 30,
    });
    const progress = runProgress(late, at(2710));
    expect(progress?.segments).toHaveLength(1);
    expect(progress?.next).toBeNull();
    expect(progress?.nextAt).toEqual(at(2730));
  });

  it('takes the steps in their order, not the order they arrive in', () => {
    const shuffled = { ...stretch, steps: [...stretch.steps].reverse() };
    expect(runProgress(shuffled, at(1))?.step.label).toBe('Back stretch');
  });

  it('has nothing to say about a sequence that is not running', () => {
    expect(runProgress({ ...stretch, activeRun: null }, START)).toBeUndefined();
  });
});

describe('a run that is over', () => {
  const stretch = running(
    [step(1, 'Back', 30), step(2, 'Pause', 10), step(3, 'Hip', 30)],
    { mode: 'count', count: 2 },
  );
  const ended = (seconds: number, endedReason: 'completed' | 'stopped') => ({
    startedAt: START.toISOString(),
    endedAt: at(seconds).toISOString(),
    endedReason,
  });
  const done = (segments: { done: number }[]) => segments.map((segment) => segment.done);

  it('draws one pass, every step done, once it completed', () => {
    const segments = endedSegments(stretch, ended(140, 'completed'));
    expect(segments.map((segment) => [segment.label, segment.seconds])).toEqual([
      ['Back', 30],
      ['Pause', 10],
      ['Hip', 30],
    ]);
    expect(done(segments)).toEqual([1, 1, 1]);
  });

  it('fills the pass it was stopped in, to the stop', () => {
    // 85 s in: the second pass, 15 s into its first step.
    expect(done(endedSegments(stretch, ended(85, 'stopped')))).toEqual([0.5, 0, 0]);
    expect(done(endedSegments(stretch, ended(50, 'stopped')))).toEqual([1, 1, 1 / 3]);
  });

  it('draws nothing for a sequence with no length', () => {
    expect(endedSegments(running([], { mode: 'once' }), ended(10, 'completed'))).toEqual([]);
  });
});

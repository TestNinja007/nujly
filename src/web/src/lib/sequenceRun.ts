import type { Sequence, SequenceStep, StepKind } from '../api/types';

/** One step of the pass under way, and how much of it has gone. */
export interface RunSegment {
  id: string;
  kind: StepKind;
  label: string;
  seconds: number;
  /** 0 before it starts, 1 once it is over, and between while it runs. */
  done: number;
}

export interface RunProgress {
  /** The pass under way, from 1. */
  pass: number;
  /** How many passes there are: known for `once` and `count`, not `duration`. */
  passes: number | null;
  step: SequenceStep;
  /** The step's place in its pass, from 1, of `stepCount`. */
  stepNumber: number;
  stepCount: number;
  /** The pass under way, step by step. A window that closes mid-pass cuts it short. */
  segments: RunSegment[];
  stepStartedAt: Date;
  /** When the next thing sounds: the next step, or the end of the run. */
  nextAt: Date;
  /** What sounds then; null when it is the end of the run. */
  next: string | null;
  endsAt: Date;
}

/**
 * Where a running sequence has got to, by the server's own timing
 * (`stepOccurrencesFor` in the API's sequence engine): the steps back to back
 * from activation, pass after pass, a step sounding only if it starts before
 * the run ends, and the run ending at `endsAt` whatever step it is in.
 *
 * Undefined when nothing runs, or once the run is over: the server closes a
 * finished run when it is next read, which may be a moment later.
 */
export function runProgress(sequence: Sequence, now: Date): RunProgress | undefined {
  const run = sequence.activeRun;
  if (!run || run.endedAt) return undefined;

  const steps = [...sequence.steps].sort((a, b) => a.position - b.position);
  const cycle = steps.reduce((total, step) => total + step.durationSeconds, 0);
  const [first] = steps;
  if (!first || cycle <= 0) return undefined;

  const startedAt = new Date(run.startedAt).getTime();
  const endsAt = new Date(run.endsAt).getTime();
  const runLength = (endsAt - startedAt) / 1000;
  // A device clock a little behind the server's reads as the very start.
  const elapsed = Math.max(0, (now.getTime() - startedAt) / 1000);
  if (Number.isNaN(runLength) || elapsed >= runLength) return undefined;

  const passIndex = Math.floor(elapsed / cycle);
  const passStart = passIndex * cycle;

  // The pass as it will really run: a step starting after the end never sounds.
  const segments: RunSegment[] = [];
  let offset = passStart;
  let current = 0;
  let stepStart = passStart;
  let stepEnd = passStart;
  for (const [index, step] of steps.entries()) {
    if (offset >= runLength) break;
    const end = Math.min(offset + step.durationSeconds, runLength);
    if (elapsed >= offset && elapsed < end) {
      current = index;
      stepStart = offset;
      stepEnd = end;
    }
    segments.push({
      id: step.id,
      kind: step.kind,
      label: step.label,
      seconds: end - offset,
      done: elapsed >= end ? 1 : elapsed <= offset ? 0 : (elapsed - offset) / (end - offset),
    });
    offset += step.durationSeconds;
  }

  const step = steps[current] ?? first;
  const following = current + 1 < steps.length ? steps[current + 1] : first;

  return {
    pass: passIndex + 1,
    passes:
      sequence.repeatMode === 'once'
        ? 1
        : sequence.repeatMode === 'count'
          ? Math.max(1, sequence.repeatCount ?? 1)
          : null,
    step,
    stepNumber: current + 1,
    stepCount: steps.length,
    segments,
    stepStartedAt: new Date(startedAt + stepStart * 1000),
    nextAt: new Date(startedAt + stepEnd * 1000),
    next: stepEnd >= runLength ? null : (following?.label ?? null),
    endsAt: new Date(endsAt),
  };
}

/**
 * One pass of a sequence as a run that is over left it, for the Running card
 * while nothing runs: every step done once it completed, and the pass it was
 * stopped in filled to the stop.
 */
export function endedSegments(
  sequence: Sequence,
  run: { startedAt: string; endedAt: string; endedReason: 'completed' | 'stopped' },
): RunSegment[] {
  const steps = [...sequence.steps].sort((a, b) => a.position - b.position);
  const cycle = steps.reduce((total, step) => total + step.durationSeconds, 0);
  if (cycle <= 0) return [];

  const completed = run.endedReason === 'completed';
  const elapsed = Math.max(0, (Date.parse(run.endedAt) - Date.parse(run.startedAt)) / 1000);
  const into = completed ? cycle : (Number.isNaN(elapsed) ? 0 : elapsed % cycle);

  let offset = 0;
  return steps.map((step) => {
    const start = offset;
    offset += step.durationSeconds;
    return {
      id: step.id,
      kind: step.kind,
      label: step.label,
      seconds: step.durationSeconds,
      done:
        step.durationSeconds > 0
          ? Math.min(1, Math.max(0, (into - start) / step.durationSeconds))
          : into > start
            ? 1
            : 0,
    };
  });
}

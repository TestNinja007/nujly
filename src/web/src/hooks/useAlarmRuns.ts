import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api/client';
import type { AlarmRun } from '../api/types';
import { useToast } from '../components/Toaster';

/** What playing or stopping needs: which alarm, and its name for the toast. */
export interface Playable {
  id: string;
  name: string;
}

/**
 * Playing an alarm now, as if now were its start time, and stopping it.
 *
 * Both refresh the scheduler's poll, which is also where the dashboard reads
 * what is playing, so an alarm set for a time rings at the press rather than
 * at the next poll.
 */
export function useAlarmRuns() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
  };

  const play = useMutation({
    mutationFn: (alarm: Playable) => api.post<AlarmRun>(`/alarms/${alarm.id}/play`),
    onSuccess: (_run, alarm) => {
      refresh();
      toast.push('success', `"${alarm.name}" is playing.`);
    },
    onError: (error) => {
      // Already playing, or nothing to ring: the server says which.
      toast.push('error', error instanceof ApiError ? error.message : 'Could not play it.');
      refresh();
    },
  });

  const stop = useMutation({
    mutationFn: (alarm: Playable) => api.post<void>(`/alarms/${alarm.id}/stop`),
    onSuccess: (_stopped, alarm) => {
      refresh();
      toast.push('success', `"${alarm.name}" stopped.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not stop it.');
      refresh();
    },
  });

  return { play, stop };
}

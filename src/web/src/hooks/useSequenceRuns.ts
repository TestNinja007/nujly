import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api/client';
import type { Sequence } from '../api/types';
import { useToast } from '../components/Toaster';

/**
 * Starting and stopping a sequence from outside its own page: the search,
 * the recent picks and the Running card.
 *
 * Both refresh the scheduler's poll as well as the list, so a sequence
 * started here speaks its first step at once rather than at the next poll.
 */
export function useSequenceRuns() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['sequences'] });
    void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
  };

  const start = useMutation({
    mutationFn: (sequence: Sequence) => api.post<Sequence>(`/sequences/${sequence.id}/activate`),
    onSuccess: (_started, sequence) => {
      refresh();
      toast.push('success', `"${sequence.name}" started.`);
    },
    onError: (error) => {
      // Already running, or over the tier's cap: the server says which.
      toast.push('error', error instanceof ApiError ? error.message : 'Could not start it.');
      refresh();
    },
  });

  const stop = useMutation({
    mutationFn: (sequence: Sequence) => api.post<Sequence>(`/sequences/${sequence.id}/deactivate`),
    onSuccess: (_stopped, sequence) => {
      refresh();
      toast.push('success', `"${sequence.name}" stopped.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not stop it.');
      refresh();
    },
  });

  return { start, stop };
}

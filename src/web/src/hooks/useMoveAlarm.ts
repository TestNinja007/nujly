import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api/client';
import { alarmMoveBody, type Alarm, type Folder } from '../api/types';
import { useToast } from '../components/Toaster';

/** Every alarm on the dashboard, across all the groups and none. */
export const BOARD_KEY = ['alarms', 'board'] as const;

export interface AlarmMove {
  alarm: Alarm;
  /** A group's id, or null for none. */
  folderId: string | null;
}

/**
 * Moves an alarm into a group, or out of one (R-33), from the dashboard or a
 * group's page.
 *
 * On the dashboard the alarm moves the moment it is chosen and goes back if
 * the server refuses: a name already taken in that group (R-09) or among the
 * alarms in no group (R-21), in the server's own words, which name the clash.
 * The groups are what the message names the new one from.
 */
export function useMoveAlarm(groups: readonly Folder[]) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: ({ alarm, folderId }: AlarmMove) =>
      api.put<Alarm>(`/alarms/${alarm.id}`, alarmMoveBody(alarm, folderId)),
    onMutate: async ({ alarm, folderId }) => {
      await queryClient.cancelQueries({ queryKey: BOARD_KEY });
      const previous = queryClient.getQueryData<Alarm[]>(BOARD_KEY);
      // Nothing to change when the dashboard has not been loaded.
      queryClient.setQueryData<Alarm[]>(BOARD_KEY, (items) =>
        items?.map((item) => (item.id === alarm.id ? { ...item, folderId } : item)),
      );
      return { previous };
    },
    onError: (error, _move, context) => {
      if (context?.previous) queryClient.setQueryData(BOARD_KEY, context.previous);
      toast.push('error', error instanceof ApiError ? error.message : 'Could not move the alarm.');
    },
    onSuccess: (_saved, { alarm, folderId }) => {
      const group = groups.find((item) => item.id === folderId);
      toast.push(
        'success',
        folderId
          ? `"${alarm.name}" moved to ${group?.name ?? 'its new group'}.`
          : `"${alarm.name}" is no longer in a group.`,
      );
    },
    // Both groups' counts change, and so do their covers and what rings next.
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['alarms'] });
      void queryClient.invalidateQueries({ queryKey: ['folders'] });
      void queryClient.invalidateQueries({ queryKey: ['folder'] });
      void queryClient.invalidateQueries({ queryKey: ['folder-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['conflicts'] });
      void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
    },
  });
}

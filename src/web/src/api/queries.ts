import { queryOptions } from '@tanstack/react-query';
import { api } from './client';
import type { Folder, RecentList, SequenceList, UpcomingList } from './types';

/** Every sequence, with any run under way: the Configuration page's list. */
export const sequenceList = queryOptions({
  queryKey: ['sequences'],
  queryFn: () => api.get<SequenceList>('/sequences'),
});

/** Every group, with its counts. */
export const folderList = queryOptions({
  queryKey: ['folders'],
  queryFn: () => api.get<{ items: Folder[] }>('/folders'),
});

/** How far ahead the dashboard's Up next looks. */
export const UP_NEXT_MINUTES = 24 * 60;

/**
 * What rings in the next day, the most the server gives, for Up next. Under
 * `['upcoming']`, so whatever refreshes the scheduler's poll after a change
 * refreshes this too.
 */
export const upNextList = queryOptions({
  queryKey: ['upcoming', 'up-next'],
  // The most rings the server gives, so an alarm that rings every minute
  // does not crowd every other alarm out of the answer.
  queryFn: () =>
    api.get<UpcomingList>(`/me/upcoming?withinMinutes=${UP_NEXT_MINUTES}&limit=200`),
});

/**
 * What rang in the last day and the run that ended last, for Up next and the
 * Running card when nothing is ahead or under way. Under `['upcoming']` too,
 * so a play or a stop refreshes it with the rest.
 */
export const recentList = queryOptions({
  queryKey: ['upcoming', 'recent'],
  queryFn: () => api.get<RecentList>('/me/recent'),
});

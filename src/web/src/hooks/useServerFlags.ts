import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { boot, type Boot } from '../lib/boot';

interface HealthFlags {
  demoMode: boolean;
  registrationOpen: boolean;
}

/**
 * Whether this is the public sandbox, and whether anyone may sign up: what
 * /health says and, until it answers, what the server wrote into the page.
 * A flag is undefined only while neither has said, as under Vite's own server,
 * and the pages then show neither answer rather than guess one.
 */
export function useServerFlags(): {
  demoMode: boolean | undefined;
  registrationOpen: boolean | undefined;
  demoAccount: Boot['demoAccount'];
} {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get<HealthFlags>('/health'),
    // The deployment does not change underneath a session.
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const page = boot();

  return {
    demoMode: health.data?.demoMode ?? page?.demoMode,
    registrationOpen: health.data?.registrationOpen ?? page?.registrationOpen,
    demoAccount: page?.demoAccount,
  };
}

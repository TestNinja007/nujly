import { useEffect, useState } from 'react';

/**
 * The time now, read again on every tick of `everyMs`, on the tick, so a
 * countdown shown in whole seconds changes when the second does.
 */
export function useNow(everyMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          setNow(new Date());
          schedule();
        },
        everyMs - (Date.now() % everyMs),
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [everyMs]);

  return now;
}

import { useRef } from 'react';

/** Where the focus goes when a dialog closes, or nothing to leave it to Radix. */
export type FocusTarget = HTMLElement | null | undefined;

/**
 * Gives the focus back when a dialog closes: to the element the page answers
 * with, or with no answer, to whatever had it before the dialog opened.
 *
 * A modal Radix dialog gives it to its Dialog.Trigger and to nothing else,
 * not even to what had the focus before it opened. None of these dialogs has
 * a trigger, so without this the focus is left on the page itself, and a
 * keyboard or screen-reader user loses their place. What had the focus is
 * right for a dialog opened from a plain button, or by Ctrl K. A menu item
 * has gone by the time its dialog closes, and a delete takes its own button
 * with it, so those need an answer.
 *
 * Both are kept as they stood when the dialog opened: by the time it has
 * closed, the page has let go of what it was opened for. A list the answer
 * reads is as old, and can hold items that have gone since (nextOrPrevious).
 * Call `opened` from Dialog.Content's onOpenAutoFocus and `closed` from its
 * onCloseAutoFocus, with whatever the answer takes.
 */
export function useFocusOnClose<Args extends unknown[] = []>(
  focusOnClose?: (...args: Args) => FocusTarget,
) {
  const opening = useRef<{ answer?: typeof focusOnClose; before: Element | null } | undefined>(
    undefined,
  );
  return {
    opened: () => {
      // Radix asks before it moves the focus in, so this still has it.
      opening.current = { answer: focusOnClose, before: document.activeElement };
    },
    closed: (event: Event, ...args: Args) => {
      const opened = opening.current;
      opening.current = undefined;
      if (!opened) return;
      const target = opened.answer ? opened.answer(...args) : opened.before;
      if (!(target instanceof HTMLElement) || !target.isConnected || target === document.body) {
        return;
      }
      event.preventDefault();
      target.focus();
    },
  };
}

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useFocusOnClose } from '../hooks/useFocusOnClose';
import { QuickSearch } from './QuickSearch';
import { SearchContext, type SearchContextValue } from './searchContext';

/**
 * The search, wherever the app is: Ctrl K (Command K on a Mac) goes to the
 * dashboard's box while it is on screen, and opens the same search as a
 * dialog anywhere else; pressed again, it closes it.
 */
export function SearchProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [heroInView, setHeroInView] = useState(false);
  const hero = useRef<HTMLInputElement | null>(null);
  // Back to the top bar's button, or wherever Ctrl K was pressed.
  const returnFocus = useFocusOnClose();

  const registerHero = useCallback((input: HTMLInputElement | null) => {
    hero.current = input;
  }, []);

  const openSearch = useCallback(() => {
    const input = hero.current;
    if (input && heroInView) {
      input.focus();
      input.select();
      return;
    }
    setOpen(true);
  }, [heroInView]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase() === 'k' || event.code === 'KeyK';
      if (!k || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      // The browser's own Ctrl K goes to its address bar; here it is the search.
      event.preventDefault();
      if (open) setOpen(false);
      else openSearch();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, openSearch]);

  const value = useMemo<SearchContextValue>(
    () => ({ userId, openSearch, heroInView, setHeroInView, registerHero }),
    [userId, openSearch, heroInView, registerHero],
  );

  return (
    <SearchContext.Provider value={value}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content
            className="search-dialog"
            aria-describedby={undefined}
            data-testid="search-dialog"
            onOpenAutoFocus={returnFocus.opened}
            onCloseAutoFocus={returnFocus.closed}
          >
            <Dialog.Title className="visually-hidden">Search</Dialog.Title>
            <QuickSearch variant="dialog" onDone={() => setOpen(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </SearchContext.Provider>
  );
}

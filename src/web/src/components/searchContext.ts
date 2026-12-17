import { createContext, useContext } from 'react';

export interface SearchContextValue {
  /** The account whose recent picks the search shows. */
  userId: string;
  /** The dashboard's own box when it is on screen, and the search dialog otherwise. */
  openSearch: () => void;
  /** Whether the dashboard's box is on screen, so the top bar need not offer another. */
  heroInView: boolean;
  setHeroInView: (visible: boolean) => void;
  /** The dashboard's box, so Ctrl K can go to it rather than open a second one. */
  registerHero: (input: HTMLInputElement | null) => void;
}

export const SearchContext = createContext<SearchContextValue | undefined>(undefined);

export function useSearch(): SearchContextValue {
  const context = useContext(SearchContext);
  if (!context) throw new Error('useSearch must be used inside a SearchProvider');
  return context;
}

/** "⌘ K" where the key is Command, "Ctrl K" everywhere else. Both keys work on both. */
export const SEARCH_SHORTCUT =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
    ? '⌘ K'
    : 'Ctrl K';

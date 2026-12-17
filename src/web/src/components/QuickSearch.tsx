import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { folderList, sequenceList } from '../api/queries';
import type { Alarm, AlarmList } from '../api/types';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useSequenceRuns } from '../hooks/useSequenceRuns';
import { forgetPick, rememberPick, useRecentPicks, type PickKind } from '../lib/recent';
import {
  SEARCH_MAX_LENGTH,
  pickFor,
  recentSection,
  searchSections,
  type SearchOption,
  type SearchSection,
} from '../lib/searchOptions';
import { duration } from '../lib/when';
import { scheduleLine } from './AlarmTile';
import { BellIcon, GroupIcon, PlayIcon, PlusIcon, SearchIcon } from './icons';
import { SEARCH_SHORTCUT, useSearch } from './searchContext';

type Variant = 'hero' | 'dialog';

/**
 * The dashboard's box keeps the ids the framework knows it by
 * (`alarm-search-input`, `search-result-row`, `alarm-search-empty`); the
 * dialog's are its own, so the two are never confused when both exist.
 */
const TEST_IDS = {
  hero: {
    input: 'alarm-search-input',
    panel: 'alarm-search-results',
    empty: 'alarm-search-empty',
    row: {
      alarm: 'search-result-row',
      sequence: 'search-sequence-row',
      group: 'search-group-row',
      make: 'search-make-row',
    },
  },
  dialog: {
    input: 'search-dialog-input',
    panel: 'search-dialog-results',
    empty: 'search-dialog-empty',
    row: {
      alarm: 'search-dialog-alarm-row',
      sequence: 'search-dialog-sequence-row',
      group: 'search-dialog-group-row',
      make: 'search-dialog-make-row',
    },
  },
} as const;

/** A-06: the name search, the same request the dashboard has always made. */
const alarmSearch = (text: string) =>
  queryOptions({
    queryKey: ['alarms', 'search', text],
    queryFn: () => api.get<AlarmList>(`/alarms?q=${encodeURIComponent(text)}&sort=name`),
  });

/** What choosing an option does, in a word. */
function verb(option: SearchOption): string {
  switch (option.kind) {
    case 'sequence':
      return option.sequence.activeRun ? 'Open' : 'Start';
    case 'make':
      return 'Make';
    default:
      return 'Open';
  }
}

function name(option: SearchOption): string {
  switch (option.kind) {
    case 'sequence':
      return option.sequence.name;
    case 'group':
      return option.folder.name;
    case 'alarm':
      return option.name;
    case 'make':
      return `Make “${option.name}”`;
  }
}

function icon(option: SearchOption): ReactNode {
  switch (option.kind) {
    case 'sequence':
      return <PlayIcon size={13} />;
    case 'alarm':
      return <BellIcon size={17} />;
    case 'group':
      return <GroupIcon size={17} />;
    case 'make':
      return <PlusIcon size={16} />;
  }
}

interface QuickSearchProps {
  variant: Variant;
  /** Every alarm, where the page has them, so a recent pick that has gone is dropped. */
  alarms?: readonly Alarm[];
  /** After a choice: the dialog closes. */
  onDone?: () => void;
}

/**
 * "Start, find or make an alarm": one box that finds alarms, sequences and
 * groups as it is typed into, starts or opens the one highlighted on Enter,
 * and offers a new alarm by the words typed.
 *
 * A combobox in the ARIA sense: focus stays in the box, the arrow keys move
 * the highlight through the list (`aria-activedescendant`), Enter chooses
 * and Escape closes. The dashboard's copy sits in the page; the same thing
 * opens as a dialog anywhere else, from the top bar or Ctrl K.
 */
export function QuickSearch({ variant, alarms: knownAlarms, onDone }: QuickSearchProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = useSearch();
  const { start } = useSequenceRuns();
  const ids = TEST_IDS[variant];
  const id = useId();
  const listId = `${id}-list`;
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  const [text, setText] = useState('');
  /**
   * The entry picked with the arrows or the pointer, by its key rather than
   * its place: the alarms arrive after the rest, and a place would then point
   * at another entry. None means the first.
   */
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  /** Escape closes the list without throwing away what was typed. */
  const [dismissed, setDismissed] = useState(false);

  const typed = text.trim();
  const debounced = useDebouncedValue(typed);
  const sequences = useQuery(sequenceList);
  const folders = useQuery(folderList);
  const found = useQuery({
    ...alarmSearch(debounced),
    enabled: debounced.length > 0,
    placeholderData: (previous) => previous,
  });

  const picks = useRecentPicks(search.userId);
  const recent = recentSection(picks, {
    sequences: sequences.data?.items,
    folders: folders.data?.items,
    alarms: knownAlarms,
  });

  // A pick whose sequence, group or alarm has since gone is forgotten, so it
  // does not hold one of the five places for nothing.
  const goneKey = recent.gone.map((pick) => `${pick.kind}:${pick.id}`).join(' ');
  const { userId } = search;
  useEffect(() => {
    for (const entry of goneKey.split(' ').filter(Boolean)) {
      const colon = entry.indexOf(':');
      forgetPick(userId, {
        kind: entry.slice(0, colon) as PickKind,
        id: entry.slice(colon + 1),
        name: '',
      });
    }
  }, [goneKey, userId]);

  // The dashboard's box tells the top bar whether it is on screen, so the
  // top bar offers its own search only once this one has scrolled away. It is
  // measured once before the first paint, or the top bar would show its
  // search for a frame on every visit until the observer first reports.
  const { registerHero, setHeroInView } = search;
  useLayoutEffect(() => {
    const element = box.current;
    if (variant !== 'hero' || !element) return undefined;
    registerHero(input.current);
    const below = document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 0;
    const rect = element.getBoundingClientRect();
    setHeroInView(rect.bottom > below && rect.top < window.innerHeight);
    const observer = new IntersectionObserver(
      ([entry]) => setHeroInView(Boolean(entry?.isIntersecting)),
      { rootMargin: `-${below}px 0px 0px 0px` },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      setHeroInView(false);
      registerHero(null);
    };
  }, [variant, registerHero, setHeroInView]);

  const sections: SearchSection[] = typed
    ? searchSections({
        text: typed,
        sequences: sequences.data?.items ?? [],
        alarms: found.data?.items ?? [],
        folders: folders.data?.items ?? [],
      })
    : variant === 'dialog' && recent.options.length > 0
      ? [{ key: 'recent', label: 'Recent', options: recent.options }]
      : [];
  const options = sections.flatMap((section) => section.options);
  const picked = options.findIndex((option) => option.key === activeKey);
  const activeIndex = picked === -1 ? 0 : picked;
  const activeOption = options[activeIndex];
  const optionId = (option: SearchOption) => `${id}-${option.key.replace(/[^\w-]/g, '_')}`;

  const settled =
    debounced === typed && !found.isFetching && !sequences.isLoading && !folders.isLoading;
  const matches = options.filter((option) => option.kind !== 'make').length;
  const nothing = typed.length > 0 && settled && matches === 0;
  const open =
    options.length > 0 && (variant === 'dialog' || (focused && !dismissed && typed.length > 0));

  const groupName = (folderId: string | null) =>
    folderId
      ? (folders.data?.items.find((folder) => folder.id === folderId)?.name ?? 'A group')
      : 'Not in a group';

  function meta(option: SearchOption): string {
    switch (option.kind) {
      case 'sequence': {
        const sequence = option.sequence;
        if (sequence.activeRun) return 'Sequence · running now';
        const pass = duration(sequence.cycleSeconds);
        if (sequence.repeatMode === 'count') {
          return `Sequence · ${pass}, ${sequence.repeatCount ?? 1} times`;
        }
        if (sequence.repeatMode === 'duration') {
          return `Sequence · ${pass}, for ${duration(sequence.runSeconds)}`;
        }
        return `Sequence · ${pass}`;
      }
      case 'alarm':
        return option.alarm
          ? `${groupName(option.alarm.folderId)} · ${scheduleLine(option.alarm)}${option.alarm.enabled ? '' : ' · off'}`
          : 'Alarm';
      case 'group':
        return `Group · ${option.folder.alarmCount} alarm${option.folder.alarmCount === 1 ? '' : 's'}`;
      case 'make':
        return 'A new alarm by this name';
    }
  }

  function choose(option: SearchOption) {
    const pick = pickFor(option);
    if (pick) rememberPick(search.userId, pick);
    setText('');
    setActiveKey(null);
    onDone?.();

    switch (option.kind) {
      case 'sequence':
        // One already running is shown, not started again.
        if (option.sequence.activeRun) void navigate('/sequences');
        else start.mutate(option.sequence);
        return;
      case 'alarm':
        void navigate(`/alarms/${option.id}/edit`);
        return;
      case 'group':
        void navigate(`/folders/${option.folder.id}`);
        return;
      case 'make':
        void navigate('/folders/unfiled/alarms/new', { state: { name: option.name } });
        return;
    }
  }

  /**
   * Enter chooses what is highlighted. If the box has run ahead of the list,
   * still inside its 300 ms (A-06), the list is brought up to date first and
   * its first entry chosen, so "tea" and a quick Enter open the alarm called
   * Tea rather than making a second one.
   */
  async function enter() {
    if (!typed) {
      if (activeOption) choose(activeOption);
      return;
    }
    if (settled) {
      if (activeOption) choose(activeOption);
      return;
    }
    const fresh = await queryClient.fetchQuery(alarmSearch(typed));
    const [first] = searchSections({
      text: typed,
      sequences: sequences.data?.items ?? [],
      alarms: fresh.items,
      folders: folders.data?.items ?? [],
    }).flatMap((section) => section.options);
    if (first) choose(first);
  }

  function move(step: number) {
    if (options.length === 0) return;
    setDismissed(false);
    const target = options[(activeIndex + step + options.length) % options.length];
    if (!target) return;
    setActiveKey(target.key);
    document.getElementById(optionId(target))?.scrollIntoView({ block: 'nearest' });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        move(-1);
        return;
      case 'Enter':
        event.preventDefault();
        void enter();
        return;
      case 'Escape':
        // In the dialog, Escape closes the dialog itself.
        if (variant === 'dialog') return;
        if (open) {
          event.preventDefault();
          setDismissed(true);
        } else if (text) {
          event.preventDefault();
          setText('');
        }
        return;
    }
  }

  const announcement = !typed
    ? ''
    : !settled
      ? ''
      : matches === 0
        ? 'Nothing matches. Enter makes a new alarm by this name.'
        : `${matches} match${matches === 1 ? '' : 'es'}.`;

  const chips = variant === 'hero' ? recent.options : [];

  return (
    <div className="search" data-variant={variant}>
      {/* The box and its list, so the list opens under the box and over the chips. */}
      <div className="search-field">
        <div className="search-box" ref={box}>
          <SearchIcon className="search-box-icon" size={variant === 'hero' ? 22 : 20} />
          <label className="visually-hidden" htmlFor={`${id}-input`}>
            Start, find or make an alarm
          </label>
          <input
            ref={input}
            id={`${id}-input`}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && activeOption ? optionId(activeOption) : undefined}
            aria-keyshortcuts="Control+K Meta+K"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            maxLength={SEARCH_MAX_LENGTH}
            placeholder="Start, find or make an alarm"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setActiveKey(null);
              setDismissed(false);
            }}
            onKeyDown={onKeyDown}
            onFocus={() => {
              setFocused(true);
              setDismissed(false);
            }}
            onBlur={() => setFocused(false)}
            data-testid={ids.input}
          />
          {variant === 'hero' ? (
            <kbd className="search-shortcut" aria-hidden="true">
              {SEARCH_SHORTCUT}
            </kbd>
          ) : null}
        </div>

        <p className="visually-hidden" role="status">
          {announcement}
        </p>

        {/* Always in the page, so aria-controls always names something. */}
        <div className="search-panel" hidden={!open} data-testid={ids.panel}>
          {/* The alarms come from the server, a second or so behind the rest. */}
          {typed && !settled ? (
            <p className="search-empty" aria-hidden="true">
              Searching…
            </p>
          ) : nothing ? (
            <p className="search-empty" data-testid={ids.empty}>
              Nothing matches “{typed}”.
            </p>
          ) : null}
          <div role="listbox" id={listId} aria-label="Results" className="search-list">
            {sections.map((section) => (
              <div
                key={section.key}
                role="group"
                aria-labelledby={`${id}-${section.key}`}
                className="search-section"
              >
                <div id={`${id}-${section.key}`} className="search-section-label">
                  {section.label}
                </div>
                {section.options.map((option) => {
                  const index = options.indexOf(option);
                  const selected = index === activeIndex;
                  return (
                    // The keys are the box's, through aria-activedescendant; a
                    // pointer chooses here, and the box keeps the focus.
                    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                    <div
                      key={option.key}
                      id={optionId(option)}
                      role="option"
                      tabIndex={-1}
                      aria-selected={selected}
                      className="search-option"
                      data-kind={option.kind}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => {
                        if (!selected) setActiveKey(option.key);
                      }}
                      onClick={() => choose(option)}
                      data-testid={ids.row[option.kind]}
                    >
                      <span className="search-option-icon" aria-hidden="true">
                        {icon(option)}
                      </span>
                      <span className="search-option-text">
                        <span className="search-option-name">{name(option)}</span>
                        <span className="search-option-meta">{meta(option)}</span>
                      </span>
                      <span className="search-option-verb" aria-hidden="true">
                        {verb(option)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="search-keys" aria-hidden="true">
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> to move
            </span>
            <span>
              <kbd>Enter</kbd> to choose
            </span>
            <span>
              <kbd>Esc</kbd> to close
            </span>
          </p>
        </div>
      </div>

      {variant === 'dialog' && !typed && recent.options.length === 0 ? (
        <p className="search-hint">
          Type to find an alarm, a sequence or a group, or to make a new alarm.
        </p>
      ) : null}

      {chips.length > 0 ? (
        <div className="search-recent">
          <span className="search-recent-label" id={`${id}-recent`}>
            Recent
          </span>
          <ul aria-labelledby={`${id}-recent`}>
            {chips.map((option) => (
              <li key={option.key}>
                <button
                  type="button"
                  className="search-chip"
                  data-kind={option.kind}
                  aria-label={`${verb(option)} ${name(option)}`}
                  onClick={() => choose(option)}
                  data-testid="recent-chip"
                >
                  <span className="search-chip-icon" aria-hidden="true">
                    {icon(option)}
                  </span>
                  {name(option)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

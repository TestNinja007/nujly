import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Link, NavLink, useMatch, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Session } from '../api/types';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { initials } from '../lib/initials';
import { HomeIcon, PlusIcon, SearchIcon, SequencesIcon, SettingsIcon } from './icons';
import { Logo } from './Logo';
import { useNotifications } from './NotificationProvider';
import { SEARCH_SHORTCUT, useSearch } from './searchContext';

/**
 * Below this width the pages move to a bar along the bottom, as sample A
 * draws a phone: the top keeps the name, the search and the account. Above
 * it, everything fits on one row of the top bar: the row needs about 780 px
 * with the search showing, and a scrollbar can take 17 px more.
 */
const COMPACT_QUERY = '(max-width: 860px)';

/**
 * Where New alarm leads: into the group whose page this is, or to an alarm
 * in no group anywhere else. A group's page has its own New alarm, and two
 * buttons with one name going to two places would be a trap.
 */
function useNewAlarm(): { to: string; testId: string } {
  const groupPage = useMatch('/folders/:folderId');
  const folderId = groupPage?.params.folderId;
  return folderId && folderId !== 'unfiled'
    ? { to: `/folders/${folderId}/alarms/new`, testId: 'topbar-new-alarm-link' }
    : // The id the framework has always found the dashboard's New alarm by.
      { to: '/folders/unfiled/alarms/new', testId: 'alarm-create-unfiled-link' };
}

function AccountMenu({ session }: { session: Session }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { name, email, role } = session.user;

  const logout = useMutation({
    mutationFn: () => api.post<void>('/auth/logout'),
    onSuccess: () => {
      queryClient.clear();
      // The front door, not the form. Signing out is not the start of
      // signing back in.
      void navigate('/');
    },
  });

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="account-button"
          aria-label={`Account: ${name || email}`}
          data-testid="account-menu-button"
        >
          <span aria-hidden="true">{initials(name, email)}</span>
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="row-menu account-menu"
          align="end"
          sideOffset={8}
          data-testid="account-menu"
        >
          <DropdownMenu.Label className="account-menu-who">
            <span className="account-menu-name" data-testid="topbar-user-name">
              {name}
            </span>
            <span className="account-menu-email">{email}</span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="row-menu-separator" />
          {role === 'admin' ? (
            <DropdownMenu.Item asChild className="row-menu-item">
              <Link to="/admin" data-testid="admin-link">
                Accounts
              </Link>
            </DropdownMenu.Item>
          ) : null}
          <DropdownMenu.Item
            className="row-menu-item"
            onSelect={() => logout.mutate()}
            data-testid="logout-button"
          >
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function TopBar({ session }: { session: Session }) {
  const notifications = useNotifications();
  const search = useSearch();
  const compact = useMediaQuery(COMPACT_QUERY);
  const newAlarm = useNewAlarm();

  return (
    <>
      {/*
        data-armed-alarms: the scheduler runs app-wide, so its state is
        reported app-wide. A page that is not /settings has no other way to
        tell whether a change has reached this browser rather than only the
        server.
      */}
      <header className="topbar" data-testid="app-topbar" data-armed-alarms={notifications.armed}>
        {/* The way home from every other page. */}
        <Link className="topbar-brand" to="/folders" data-testid="topbar-home-link">
          <Logo size={22} />
          nudgely
        </Link>

        {compact ? null : (
          <nav className="topbar-nav" aria-label="Main">
            {/* NavLink marks the page you are on with aria-current="page". */}
            <NavLink className="button" to="/folders" data-testid="dashboard-link">
              Dashboard
            </NavLink>
            <NavLink className="button" to="/sequences" data-testid="sequences-link">
              Configuration
            </NavLink>
            <NavLink className="button" to="/settings" data-testid="settings-link">
              Settings
            </NavLink>
          </nav>
        )}

        <div className="topbar-end">
          {/* Only once the dashboard's own box is out of sight, or on any other page. */}
          {search.heroInView ? null : (
            <button
              type="button"
              className="topbar-icon-button"
              aria-label="Search"
              aria-keyshortcuts="Control+K Meta+K"
              title={`Search (${SEARCH_SHORTCUT})`}
              onClick={search.openSearch}
              data-testid="topbar-search-button"
            >
              <SearchIcon size={20} />
            </button>
          )}
          {compact ? null : (
            <Link
              className="button button-primary topbar-new"
              to={newAlarm.to}
              data-testid={newAlarm.testId}
            >
              <PlusIcon size={18} />
              New alarm
            </Link>
          )}
          <AccountMenu session={session} />
        </div>
      </header>

      {compact ? (
        <nav className="bottom-nav" aria-label="Main">
          <NavLink className="bottom-nav-item" to="/folders" data-testid="dashboard-link">
            <span className="bottom-nav-icon">
              <HomeIcon />
            </span>
            Dashboard
          </NavLink>
          <NavLink className="bottom-nav-item" to="/sequences" data-testid="sequences-link">
            <span className="bottom-nav-icon">
              <SequencesIcon />
            </span>
            Configuration
          </NavLink>
          <Link
            className="bottom-nav-item bottom-nav-new"
            to={newAlarm.to}
            aria-label="New alarm"
            data-testid={newAlarm.testId}
          >
            <span className="bottom-nav-icon">
              <PlusIcon size={20} />
            </span>
            New
          </Link>
          <NavLink className="bottom-nav-item" to="/settings" data-testid="settings-link">
            <span className="bottom-nav-icon">
              <SettingsIcon />
            </span>
            Settings
          </NavLink>
        </nav>
      ) : null}
    </>
  );
}

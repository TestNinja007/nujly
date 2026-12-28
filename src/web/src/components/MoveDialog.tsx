import * as Dialog from '@radix-ui/react-dialog';
import { useRef, type CSSProperties } from 'react';
import type { Alarm, Folder } from '../api/types';
import { useFocusOnClose, type FocusTarget } from '../hooks/useFocusOnClose';

interface MoveDialogProps {
  /** The alarm to move. The dialog is open while there is one. */
  alarm: Alarm | undefined;
  groups: readonly Folder[];
  onOpenChange: (open: boolean) => void;
  /** Where it goes: a group's id, or null for none. */
  onMove: (folderId: string | null) => void;
  /**
   * Where the focus goes when the dialog closes: `movedTo` is where the
   * alarm went, or undefined when nothing was chosen. With no answer it goes
   * back to what had it before the dialog opened, if that is still on the
   * page (useFocusOnClose), which a menu item never is. The button that
   * opened it usually goes with a moved alarm, which is why a move needs an
   * answer of its own.
   */
  focusOnClose?: (alarm: Alarm, movedTo: string | null | undefined) => FocusTarget;
  busy?: boolean;
}

/**
 * Moves an alarm by choosing where it goes from a list, which replaced
 * dragging once the dashboard showed a cover for each group rather than
 * every alarm (decided 17 December 2026, built 23 December).
 *
 * Not in a group comes first, as those alarms head the dashboard (R-20). The
 * alarm's own place is listed, marked and not offered, so the list reads the
 * same wherever it is opened.
 */
export function MoveDialog({
  alarm,
  groups,
  onOpenChange,
  onMove,
  focusOnClose,
  busy = false,
}: MoveDialogProps) {
  /** The alarm the list was opened for, kept until it has closed and the prop is gone. */
  const openedFor = useRef<Alarm | undefined>(undefined);
  /** Where the alarm was sent, once a place is chosen, until the dialog has closed. */
  const sentTo = useRef<{ folderId: string | null } | undefined>(undefined);
  const returnFocus = useFocusOnClose(focusOnClose);
  const places = [
    { id: null, name: 'Not in a group', color: undefined },
    ...groups.map((group) => ({ id: group.id, name: group.name, color: group.color })),
  ];

  return (
    <Dialog.Root open={alarm !== undefined} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="dialog-content"
          aria-modal="true"
          data-testid="alarm-move-dialog"
          onOpenAutoFocus={() => {
            openedFor.current = alarm;
            returnFocus.opened();
          }}
          onCloseAutoFocus={(event) => {
            const opened = openedFor.current;
            const sent = sentTo.current;
            openedFor.current = undefined;
            sentTo.current = undefined;
            if (opened) returnFocus.closed(event, opened, sent?.folderId);
          }}
        >
          <Dialog.Title className="dialog-title">
            Move {alarm ? `“${alarm.name}”` : 'the alarm'}
          </Dialog.Title>
          <Dialog.Description className="dialog-description">Choose where it goes.</Dialog.Description>
          <ul className="move-options">
            {places.map((place) => {
              const here = alarm !== undefined && alarm.folderId === place.id;
              return (
                <li key={place.id ?? 'none'}>
                  <button
                    type="button"
                    className="move-option"
                    disabled={here || busy}
                    aria-current={here || undefined}
                    onClick={() => {
                      sentTo.current = { folderId: place.id };
                      onMove(place.id);
                    }}
                    data-testid="alarm-move-option"
                    data-folder-id={place.id ?? 'none'}
                  >
                    <span
                      className="move-option-dot"
                      aria-hidden="true"
                      data-none={place.color === undefined || undefined}
                      style={place.color ? ({ '--dot': place.color } as CSSProperties) : undefined}
                    />
                    <span className="move-option-name">{place.name}</span>
                    {here ? <span className="move-option-here">where it is now</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="dialog-actions">
            <Dialog.Close asChild>
              <button type="button" className="button" data-testid="alarm-move-dialog-cancel-button">
                Cancel
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

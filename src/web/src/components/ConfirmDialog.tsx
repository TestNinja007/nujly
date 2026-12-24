import * as Dialog from '@radix-ui/react-dialog';
import { useRef, type ReactNode } from 'react';
import { useFocusOnClose, type FocusTarget } from '../hooks/useFocusOnClose';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  /**
   * Where the focus goes once it has closed. `confirmed` is false when the
   * person backed out, by Escape, Cancel or a click outside, and true when
   * the page closed it, as it does once the confirmation has done its work.
   * With no answer it goes back to what had it before the dialog opened, if
   * that is still on the page (useFocusOnClose).
   */
  focusOnClose?: (confirmed: boolean) => FocusTarget;
  testId: string;
}

/**
 * Radix handles the focus trap, the Escape key and the aria wiring, which the
 * accessibility requirement asks for and which is tedious to get right by hand.
 * Giving the focus back is not among them, since nothing opens this through a
 * Dialog.Trigger: useFocusOnClose does that.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  busy = false,
  focusOnClose,
  testId,
}: ConfirmDialogProps) {
  const returnFocus = useFocusOnClose(focusOnClose);
  /** Whether the person closed it, rather than the page. */
  const backedOut = useRef(false);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        // Radix asks to close only for Escape, Cancel or a click outside.
        if (!next) backedOut.current = true;
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        {/*
          Radix traps focus and marks the rest of the page aria-hidden, but does
          not set aria-modal itself, so it is set here explicitly.
        */}
        <Dialog.Content
          className="dialog-content"
          aria-modal="true"
          data-testid={testId}
          onOpenAutoFocus={() => {
            backedOut.current = false;
            returnFocus.opened();
          }}
          onCloseAutoFocus={(event) => returnFocus.closed(event, !backedOut.current)}
        >
          <Dialog.Title className="dialog-title" data-testid={`${testId}-title`}>
            {title}
          </Dialog.Title>
          <Dialog.Description className="dialog-description" data-testid={`${testId}-description`}>
            {description}
          </Dialog.Description>
          <div className="dialog-actions">
            <Dialog.Close asChild>
              <button type="button" className="button" data-testid={`${testId}-cancel-button`}>
                Cancel
              </button>
            </Dialog.Close>
            <button
              type="button"
              className="button button-danger"
              onClick={onConfirm}
              disabled={busy}
              data-testid={`${testId}-confirm-button`}
            >
              {busy ? 'Working…' : confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

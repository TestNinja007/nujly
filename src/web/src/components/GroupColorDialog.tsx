import * as Dialog from '@radix-ui/react-dialog';
import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import type { Folder } from '../api/types';
import { useFocusOnClose, type FocusTarget } from '../hooks/useFocusOnClose';
import {
  GROUP_COLORS,
  colorName,
  coverShades,
  hueColor,
  hueName,
  hueOf,
  hueTrack,
} from '../lib/groupColors';

interface GroupColorDialogProps {
  /** The group to colour. The dialog is open while there is one. */
  folder: Folder | undefined;
  onOpenChange: (open: boolean) => void;
  onSave: (color: string) => void;
  /**
   * Where the focus goes when it closes. With no answer it goes back to what
   * had it before the dialog opened, if that is still on the page
   * (useFocusOnClose). This is opened from the group's menu, whose item has
   * gone by then, so it needs an answer.
   */
  focusOnClose?: (folder: Folder) => FocusTarget;
  busy?: boolean;
  error?: string;
}

const TRACK = hueTrack();

/**
 * Picks a group's colour: one of nine, or any other from a hue slider, with
 * the cover drawn as it will look. The slider sets only the hue; how light
 * and how strong a cover is stays fixed, which is what keeps every cover's
 * name readable (lib/groupColors.ts).
 */
export function GroupColorDialog({
  folder,
  onOpenChange,
  onSave,
  focusOnClose,
  busy = false,
  error,
}: GroupColorDialogProps) {
  const [chosen, setChosen] = useState(folder?.color ?? GROUP_COLORS[0]!.hex);
  // Each time it opens, it opens on the group's own colour. Set while
  // rendering, as React has a prop's change reset state, rather than by
  // remounting the dialog, which would lose where the focus goes back to.
  const [openFor, setOpenFor] = useState(folder?.id);
  if (folder?.id !== openFor) {
    setOpenFor(folder?.id);
    if (folder) setChosen(folder.color);
  }
  const content = useRef<HTMLDivElement>(null);
  /** The group it was opened for, kept until it has closed and the prop is gone. */
  const openedFor = useRef<Folder | undefined>(undefined);
  const returnFocus = useFocusOnClose(focusOnClose);
  const hue = hueOf(chosen);
  const shades = coverShades(chosen);
  const named = colorName(chosen);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy && folder && chosen !== folder.color) onSave(chosen);
  }

  return (
    <Dialog.Root open={folder !== undefined} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          ref={content}
          className="dialog-content"
          aria-modal="true"
          data-testid="folder-color-dialog"
          onOpenAutoFocus={(event) => {
            openedFor.current = folder;
            // First, while what opened it still has the focus.
            returnFocus.opened();
            // On the swatch already chosen, as Tab into the swatches would,
            // so that Space does not choose the first of them instead.
            const checked = content.current?.querySelector<HTMLInputElement>('.color-swatch:checked');
            if (!checked) return;
            event.preventDefault();
            checked.focus();
          }}
          onCloseAutoFocus={(event) => {
            const opened = openedFor.current;
            openedFor.current = undefined;
            if (opened) returnFocus.closed(event, opened);
          }}
        >
          <Dialog.Title className="dialog-title">Colour</Dialog.Title>
          <Dialog.Description className="dialog-description">
            The colour {folder ? `“${folder.name}”` : 'the group'} is drawn in on your dashboard.
          </Dialog.Description>
          <form className="dialog-form" onSubmit={handleSubmit} noValidate>
            <span
              className="color-preview"
              style={{ '--cover-tint': shades.tint, '--cover-ink': shades.ink } as CSSProperties}
              data-testid="folder-color-preview"
            >
              <span className="color-preview-name">{folder?.name}</span>
              <span className="color-preview-label">{named ?? `Your own ${hueName(hue)}`}</span>
            </span>

            <fieldset className="color-swatches">
              <legend>One of nine</legend>
              <div className="color-swatch-row">
                {GROUP_COLORS.map((color) => (
                  <input
                    key={color.hex}
                    type="radio"
                    name="group-color"
                    className="color-swatch"
                    style={{ '--swatch': color.hex } as CSSProperties}
                    value={color.hex}
                    checked={chosen === color.hex}
                    onChange={() => setChosen(color.hex)}
                    aria-label={color.name}
                    data-testid="folder-color-option"
                  />
                ))}
              </div>
            </fieldset>

            <div className="field">
              <label htmlFor="folder-color-hue">Or any other colour</label>
              <input
                id="folder-color-hue"
                type="range"
                className="color-hue"
                style={{ '--track': TRACK } as CSSProperties}
                min={0}
                max={359}
                value={hue}
                onChange={(event) => setChosen(hueColor(Number(event.target.value)))}
                aria-valuetext={named ?? hueName(hue)}
                data-testid="folder-color-hue-input"
              />
            </div>

            {error ? (
              <p className="field-error" role="alert" data-testid="folder-color-dialog-error">
                {error}
              </p>
            ) : null}

            <div className="dialog-actions">
              <Dialog.Close asChild>
                <button type="button" className="button" data-testid="folder-color-dialog-cancel-button">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="submit"
                className="button button-primary"
                disabled={busy || !folder || chosen === folder.color}
                data-testid="folder-color-dialog-submit-button"
              >
                {busy ? 'Working…' : 'Save colour'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

import { useState, type ReactNode } from 'react';

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  testId: string;
  error?: string;
  hint?: ReactNode;
}

/**
 * A password input with a reveal toggle.
 *
 * It matters most when choosing a new password, where a typo is only
 * discovered at the next sign-in — and on this application there is no
 * password reset to fall back on.
 */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  testId,
  error,
  hint,
}: PasswordFieldProps) {
  const [revealed, setRevealed] = useState(false);
  // Nothing to say until it has been pressed.
  const [pressed, setPressed] = useState(false);
  const what = label.toLowerCase();

  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>

      <div className="password-input">
        <input
          id={id}
          type={revealed ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          data-testid={testId}
        />
        {/*
          Its name says what pressing it does next, as its word does, and
          contains that word (WCAG 2.5.3), so a voice user can say "click
          Hide". Until 23 December 2026 it was a toggle named "Show password"
          whatever it showed; a toggle's name must not change, so it is no
          longer one, and the line under it says what happened instead.
        */}
        <button
          type="button"
          className="password-reveal"
          aria-controls={id}
          aria-label={`${revealed ? 'Hide' : 'Show'} ${what}`}
          onClick={() => {
            setRevealed((current) => !current);
            setPressed(true);
          }}
          data-testid={`${testId}-reveal-toggle`}
        >
          {revealed ? 'Hide' : 'Show'}
        </button>
      </div>

      {/* A name that changes under focus is often not read out, so this says it. */}
      <span className="visually-hidden" role="status" data-testid={`${testId}-reveal-status`}>
        {pressed ? `Your ${what} is ${revealed ? 'shown' : 'hidden'}.` : ''}
      </span>

      {error ? (
        <p id={errorId} className="field-error" data-testid={`${testId}-error`}>
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="field-hint" data-testid={`${testId}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

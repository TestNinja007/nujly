import { useServerFlags } from '../hooks/useServerFlags';

/**
 * Shown only when the server reports DEMO_MODE=1, which the public deployment
 * sets and a local instance does not. Keeping it server-driven means a test
 * framework running locally never has to account for it.
 */
export function DemoBanner() {
  // The server writes it into the page too, so it is there from the first
  // frame rather than pushing everything down when /health answers.
  if (!useServerFlags().demoMode) return null;

  return (
    <div className="demo-banner" role="note" data-testid="demo-banner">
      <strong>Public sandbox.</strong> This is a demonstration instance. The
      sign-in details are published in the repository, anyone can use them, and
      everything stored here is visible to everybody. Please do not enter real
      or personal information — the data is reset without warning.
    </div>
  );
}

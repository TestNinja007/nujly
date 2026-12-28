/*
 * The small icons of the signed-in app, drawn on a 24-unit grid as in the
 * layout samples. Every one is decoration: the control it sits in carries
 * the name, so each is hidden from screen readers.
 */

interface IconProps {
  size?: number;
  className?: string;
}

function frame(size: number, className: string | undefined) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    className,
    'aria-hidden': true,
    focusable: false,
  } as const;
}

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function PlayIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...frame(size, className)} fill="currentColor">
      <path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z" />
    </svg>
  );
}

export function StopIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...frame(size, className)} fill="currentColor">
      <rect x="5" y="5" width="14" height="14" rx="3" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function PlusIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line} strokeWidth={2.3}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function SearchIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </svg>
  );
}

export function BellIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
      <path d="M10 21a2 2 0 0 0 4 0" />
    </svg>
  );
}

/** What a nudge sounds like: a speaker, and the sound leaving it. */
export function SpeakerIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
      <path d="M18.5 6.5a8 8 0 0 1 0 11" />
    </svg>
  );
}

/** A group: cards stacked, as the front page draws one. */
export function GroupIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <rect x="4" y="9" width="16" height="11" rx="2.5" />
      <path d="M6.5 5.5h11" />
    </svg>
  );
}

export function HomeIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />
    </svg>
  );
}

/** Configuration, where sequences are made: a list with a play mark. */
export function SequencesIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <path d="M4 6h10M4 12h10M4 18h7" />
      <path d="M17 14v6l5-3z" />
    </svg>
  );
}

export function SettingsIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...frame(size, className)} {...line}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  );
}

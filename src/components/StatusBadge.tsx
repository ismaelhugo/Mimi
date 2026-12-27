export type BadgeTone = 'calm' | 'warn' | 'alert';

interface StatusBadgeProps {
  tone: BadgeTone;
  label: string;
}

const TONE_STYLES: Record<BadgeTone, { pill: string; dot: string }> = {
  calm: {
    pill: 'border-status-calm/30 bg-status-calm/15 text-accent-lavender-soft',
    dot: 'bg-status-calm',
  },
  warn: {
    pill: 'border-accent-gold/30 bg-accent-gold/15 text-accent-gold',
    dot: 'bg-accent-gold',
  },
  alert: {
    pill: 'border-accent-rose/40 bg-accent-rose/20 text-accent-rose',
    dot: 'bg-accent-rose animate-pulse',
  },
};

export function StatusBadge({ tone, label }: StatusBadgeProps) {
  const styles = TONE_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.04em] ${styles.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

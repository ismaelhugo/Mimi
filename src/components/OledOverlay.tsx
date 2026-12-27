import { useEffect } from 'react';
import { Moon } from 'lucide-react';

interface OledOverlayProps {
  active: boolean;
  message: string;
  alertActive?: boolean;
  onDismiss: () => void;
}

export function OledOverlay({ active, message, alertActive = false, onDismiss }: OledOverlayProps) {
  useEffect(() => {
    if (active && alertActive) {
      onDismiss();
    }
  }, [active, alertActive, onDismiss]);

  if (!active) return null;

  return (
    <button
      type="button"
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-bg-oled text-text-muted transition-opacity focus:outline-none"
      aria-label={message}
    >
      <Moon className="h-6 w-6 opacity-40" aria-hidden="true" />
      <span className="text-xs font-semibold tracking-wide opacity-50">{message}</span>
    </button>
  );
}

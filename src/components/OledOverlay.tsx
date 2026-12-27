import { useEffect, useRef, useState } from 'react';
import { Moon } from 'lucide-react';

interface OledOverlayProps {
  active: boolean;
  message: string;
  alertActive?: boolean;
  requireDoubleTap?: boolean;
  onDismiss: () => void;
}

const DOUBLE_TAP_WINDOW_MS = 3000;

export function OledOverlay({
  active,
  message,
  alertActive = false,
  requireDoubleTap = false,
  onDismiss,
}: OledOverlayProps) {
  const [confirming, setConfirming] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (active && alertActive) {
      setConfirming(false);
      onDismiss();
    }
  }, [active, alertActive, onDismiss]);

  useEffect(() => {
    if (!active) {
      setConfirming(false);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [active]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!active) return null;

  const displayMessage = confirming
    ? 'Toque novamente para sair do Modo Noturno'
    : message;

  function handleClick() {
    if (!requireDoubleTap) {
      onDismiss();
      return;
    }

    if (confirming) {
      setConfirming(false);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      onDismiss();
      return;
    }

    setConfirming(true);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setConfirming(false);
      timerRef.current = null;
    }, DOUBLE_TAP_WINDOW_MS);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-bg-oled text-text-muted transition-opacity focus:outline-none"
      aria-label={displayMessage}
    >
      <Moon className="h-6 w-6 opacity-40" aria-hidden="true" />
      <span className="px-6 text-center text-xs font-semibold tracking-wide opacity-50">
        {displayMessage}
      </span>
    </button>
  );
}

import { BellRing, LogOut, X } from 'lucide-react';

interface MonitorSettingsSheetProps {
  open: boolean;
  roomLabel: string;
  onRoomLabelChange: (label: string) => void;
  signalLossAlarmEnabled: boolean;
  onSignalLossAlarmChange: (enabled: boolean) => void;
  onTestSound: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function MonitorSettingsSheet({
  open,
  roomLabel,
  onRoomLabelChange,
  signalLossAlarmEnabled,
  onSignalLossAlarmChange,
  onTestSound,
  onLeaveRoom,
  onClose,
}: MonitorSettingsSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Configurações do Monitor"
    >
      <div className="w-full max-w-md rounded-3xl border border-border-subtle bg-bg-surface p-5 text-text-primary shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Configurações</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-bg-surface-soft text-text-secondary transition hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-text-secondary">
              Nome do quarto
            </span>
            <input
              type="text"
              value={roomLabel}
              onChange={(event) => onRoomLabelChange(event.target.value)}
              placeholder="Quarto do Miguel"
              className="w-full rounded-2xl border border-border-subtle bg-bg-deep/70 px-4 py-3 text-sm font-semibold text-text-primary placeholder:text-text-muted focus:border-accent-lavender focus:outline-none"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-bg-surface-soft px-4 py-3">
            <div>
              <span className="block text-sm font-semibold">Alarme de perda de sinal</span>
              <span className="block text-xs text-text-secondary">
                Disparar alerta se ficar sem sinal por mais de 30s
              </span>
            </div>
            <input
              type="checkbox"
              checked={signalLossAlarmEnabled}
              onChange={(event) => onSignalLossAlarmChange(event.target.checked)}
              className="h-5 w-5 accent-accent-lavender"
            />
          </label>

          <button
            type="button"
            onClick={onTestSound}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-bg-surface-soft px-4 py-3 text-sm font-semibold text-accent-lavender-soft transition hover:bg-accent-lavender/20"
          >
            <BellRing className="h-4 w-4" />
            Testar som do alerta
          </button>

          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-accent-rose/30 bg-accent-rose/15 px-4 py-3 text-sm font-semibold text-accent-rose transition hover:bg-accent-rose/25"
          >
            <LogOut className="h-4 w-4" />
            Sair da sala
          </button>
        </div>
      </div>
    </div>
  );
}

import { BellRing, LogOut, Smartphone, X } from 'lucide-react';
import type { PushStatus } from '../services/push/pushClient';

interface MonitorSettingsSheetProps {
  open: boolean;
  roomLabel: string;
  onRoomLabelChange: (label: string) => void;
  signalLossAlarmEnabled: boolean;
  onSignalLossAlarmChange: (enabled: boolean) => void;
  pushStatus?: PushStatus;
  pushBusy?: boolean;
  pushError?: string | null;
  onTogglePush?: () => void;
  onTestSound: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

const PUSH_STATUS_LABELS: Record<PushStatus, string> = {
  enabled: 'Ativadas para esta sala',
  disabled: 'Desativadas',
  denied: 'Bloqueadas no navegador',
  'requires-ios-install': 'Requer adicionar à Tela de Início no iOS',
  unsupported: 'Não suportado neste navegador',
  unconfigured: 'Não configurado neste ambiente',
};

export function MonitorSettingsSheet({
  open,
  roomLabel,
  onRoomLabelChange,
  signalLossAlarmEnabled,
  onSignalLossAlarmChange,
  pushStatus = 'disabled',
  pushBusy = false,
  pushError = null,
  onTogglePush,
  onTestSound,
  onLeaveRoom,
  onClose,
}: MonitorSettingsSheetProps) {
  if (!open) return null;

  const canTogglePush =
    Boolean(onTogglePush) &&
    (pushStatus === 'enabled' || pushStatus === 'disabled');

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

          {onTogglePush && (
            <div className="rounded-2xl border border-border-subtle bg-bg-surface-soft px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <Smartphone className="h-4 w-4 shrink-0 text-accent-peach" aria-hidden="true" />
                    Notificações Push (app fechado)
                  </span>
                  <span className="mt-0.5 block text-xs text-text-secondary">
                    {PUSH_STATUS_LABELS[pushStatus]}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!canTogglePush || pushBusy}
                  onClick={onTogglePush}
                  className={`min-h-10 shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                    pushStatus === 'enabled'
                      ? 'bg-accent-lavender text-on-primary'
                      : 'border border-outline/30 bg-bg-deep text-text-primary hover:bg-surface-hover'
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {pushBusy ? 'Salvando...' : pushStatus === 'enabled' ? 'Desativar' : 'Ativar'}
                </button>
              </div>
              {pushError && (
                <p className="mt-2 text-xs font-semibold text-accent-rose" role="alert">
                  {pushError}
                </p>
              )}
            </div>
          )}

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

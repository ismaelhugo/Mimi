import { isValidRoomCode, sanitizeRoomCode } from '../../lib/roomCode';

export type PushStatus =
  | 'enabled'
  | 'disabled'
  | 'denied'
  | 'requires-ios-install'
  | 'unsupported'
  | 'unconfigured';

export interface PushAlertPayload {
  roomCode: string;
  level: number;
  timestamp: number;
}

function getPushConfig(): { functionUrl: string; anonKey: string; vapidPublicKey: string } | null {
  const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
  const vapidPublicKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() ?? '';

  if (!rawUrl || !anonKey || !vapidPublicKey) return null;

  let origin = rawUrl;
  try {
    origin = new URL(rawUrl).origin;
  } catch {
    return null;
  }

  return {
    functionUrl: `${origin}/functions/v1/push-notify`,
    anonKey,
    vapidPublicKey,
  };
}

export function isPushConfigured(): boolean {
  return getPushConfig() !== null;
}

export function isIosDevice(userAgent?: string, platform?: string, maxTouchPoints?: number): boolean {
  if (typeof navigator === 'undefined' && userAgent === undefined) return false;
  const ua = userAgent ?? navigator.userAgent ?? '';
  const plat = platform ?? navigator.platform ?? '';
  const touchPoints = maxTouchPoints ?? navigator.maxTouchPoints ?? 0;

  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh with touch points
  return /Mac/i.test(plat) && touchPoints > 1;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(display-mode: standalone)').matches;
  }
  return false;
}

export function needsIosInstallForPush(): boolean {
  return isIosDevice() && !isStandalonePwa();
}

export function isPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    typeof Notification !== 'undefined'
  );
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function callPushFunction(body: Record<string, unknown>): Promise<boolean> {
  const config = getPushConfig();
  if (!config) return false;

  try {
    const response = await fetch(config.functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
      },
      body: JSON.stringify(body),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!isPushConfigured()) return 'unconfigured';
  if (needsIosInstallForPush()) return 'requires-ios-install';
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';

  const existing = await getExistingPushSubscription();
  return existing ? 'enabled' : 'disabled';
}

export async function subscribeToRoomPush(
  roomCode: string,
): Promise<{ ok: boolean; status: PushStatus; error?: string }> {
  const sanitized = sanitizeRoomCode(roomCode);
  if (!isValidRoomCode(sanitized)) {
    return { ok: false, status: 'disabled', error: 'Código de sala inválido.' };
  }

  const config = getPushConfig();
  if (!config) {
    return {
      ok: false,
      status: 'unconfigured',
      error: 'Web Push ainda não configurado neste ambiente.',
    };
  }

  if (needsIosInstallForPush()) {
    return {
      ok: false,
      status: 'requires-ios-install',
      error: 'Adicione o Mimi à Tela de Início para ativar notificações no iPhone.',
    };
  }

  if (!isPushSupported()) {
    return {
      ok: false,
      status: 'unsupported',
      error: 'Este navegador não suporta notificações Push.',
    };
  }

  try {
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (permission !== 'granted') {
      return {
        ok: false,
        status: permission === 'denied' ? 'denied' : 'disabled',
        error:
          permission === 'denied'
            ? 'Notificações bloqueadas nas configurações do navegador.'
            : 'Permissão de notificação não concedida.',
      };
    }

    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.vapidPublicKey),
      });
    }

    const saved = await callPushFunction({
      action: 'subscribe',
      roomCode: sanitized,
      subscription: subscription.toJSON(),
    });

    if (!saved) {
      return {
        ok: false,
        status: 'disabled',
        error: 'Não foi possível registrar este aparelho no servidor de alertas.',
      };
    }

    return { ok: true, status: 'enabled' };
  } catch {
    return {
      ok: false,
      status: 'disabled',
      error: 'Falha ao ativar notificações Push.',
    };
  }
}

export async function unsubscribeFromRoomPush(roomCode: string): Promise<void> {
  const sanitized = sanitizeRoomCode(roomCode);
  const existing = await getExistingPushSubscription();
  if (!existing) return;

  const endpoint = existing.endpoint;
  try {
    await existing.unsubscribe();
  } catch {
    // Ignore unsubscribe errors
  }

  if (isValidRoomCode(sanitized)) {
    await callPushFunction({
      action: 'unsubscribe',
      roomCode: sanitized,
      endpoint,
    });
  }
}

export async function triggerRoomPushAlert(payload: PushAlertPayload): Promise<boolean> {
  const sanitized = sanitizeRoomCode(payload.roomCode);
  if (!isValidRoomCode(sanitized)) return false;

  return callPushFunction({
    action: 'notify',
    roomCode: sanitized,
    level: Math.round(payload.level),
    timestamp: payload.timestamp,
  });
}

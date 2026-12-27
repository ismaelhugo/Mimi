import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import webpush from 'npm:web-push@3.6.7';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SUBSCRIPTION_TTL_MS = 24 * 60 * 60 * 1000;
const ROOM_CODE_REGEX = /^[0-9]{6}$/;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function getEnv(name: string): string {
  return Deno.env.get(name)?.trim() ?? '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = getEnv('SUPABASE_URL');
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublicKey = getEnv('VAPID_PUBLIC_KEY');
  const vapidPrivateKey = getEnv('VAPID_PRIVATE_KEY');
  const vapidSubject = getEnv('VAPID_SUBJECT') || 'mailto:contato@exemplo.com';

  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    return jsonResponse({ error: 'Push service not configured' }, 503);
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const action = payload.action;
  const roomCode = typeof payload.roomCode === 'string' ? payload.roomCode.replace(/\D/g, '') : '';

  if (!ROOM_CODE_REGEX.test(roomCode)) {
    return jsonResponse({ error: 'Invalid roomCode' }, 400);
  }

  if (action === 'subscribe') {
    const subscription = payload.subscription as
      | { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
      | undefined;
    const endpoint = typeof subscription?.endpoint === 'string' ? subscription.endpoint : '';
    const p256dh = typeof subscription?.keys?.p256dh === 'string' ? subscription.keys.p256dh : '';
    const auth = typeof subscription?.keys?.auth === 'string' ? subscription.keys.auth : '';

    if (!endpoint || !p256dh || !auth) {
      return jsonResponse({ error: 'Invalid push subscription' }, 400);
    }

    const nowIso = new Date().toISOString();
    const expiredIso = new Date(Date.now() - SUBSCRIPTION_TTL_MS).toISOString();

    await supabase.from('push_subscriptions').delete().lt('updated_at', expiredIso);

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        room_code: roomCode,
        endpoint,
        p256dh,
        auth,
        updated_at: nowIso,
      },
      { onConflict: 'room_code,endpoint' },
    );

    if (error) {
      return jsonResponse({ error: 'Failed to save subscription' }, 500);
    }

    return jsonResponse({ ok: true });
  }

  if (action === 'unsubscribe') {
    const endpoint = typeof payload.endpoint === 'string' ? payload.endpoint : '';
    if (!endpoint) {
      return jsonResponse({ error: 'Missing endpoint' }, 400);
    }

    await supabase
      .from('push_subscriptions')
      .delete()
      .eq('room_code', roomCode)
      .eq('endpoint', endpoint);

    return jsonResponse({ ok: true });
  }

  if (action === 'notify') {
    const level = typeof payload.level === 'number' ? Math.round(payload.level) : 0;
    const timestamp = typeof payload.timestamp === 'number' ? payload.timestamp : Date.now();
    const expiredIso = new Date(Date.now() - SUBSCRIPTION_TTL_MS).toISOString();

    const { data: rows, error } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('room_code', roomCode)
      .gte('updated_at', expiredIso);

    if (error) {
      return jsonResponse({ error: 'Failed to fetch subscriptions' }, 500);
    }

    if (!rows || rows.length === 0) {
      return jsonResponse({ ok: true, sent: 0 });
    }

    const notificationBody = JSON.stringify({
      title: 'Mimi · Bebê inquieto',
      body: 'Ruído contínuo detectado no quarto',
      roomCode,
      level,
      timestamp,
    });

    let sent = 0;
    const staleIds: string[] = [];

    await Promise.all(
      rows.map(async (row) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: row.endpoint,
              keys: {
                p256dh: row.p256dh,
                auth: row.auth,
              },
            },
            notificationBody,
          );
          sent += 1;
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(row.id);
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', staleIds);
    }

    return jsonResponse({ ok: true, sent, pruned: staleIds.length });
  }

  return jsonResponse({ error: 'Unknown action' }, 400);
});

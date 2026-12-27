import { BroadcastChannelSignalingAdapter } from './broadcastAdapter';
import { SupabaseSignalingAdapter } from './supabaseAdapter';
import type { SignalingAdapter } from './types';

export function createSignalingAdapter(roomCode: string): SignalingAdapter {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (url && anonKey) {
    return new SupabaseSignalingAdapter({ url, anonKey, roomCode });
  }

  return new BroadcastChannelSignalingAdapter(roomCode);
}

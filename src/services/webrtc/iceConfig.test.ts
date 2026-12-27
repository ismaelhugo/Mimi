import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STUN_SERVERS,
  buildIceServers,
  hasTurnServer,
} from './iceConfig';

describe('iceConfig', () => {
  it('returns only free STUN servers by default and hasTurnServer is false', () => {
    const servers = buildIceServers({});
    expect(servers).toEqual(DEFAULT_STUN_SERVERS);
    expect(servers).toEqual([
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ]);
    expect(hasTurnServer(servers)).toBe(false);
  });

  it('parses optional VITE_TURN_* env vars into TURN server with comma-separated URLs', () => {
    const servers = buildIceServers({
      VITE_TURN_URLS: 'turn:turn1.example.com:3478, turns:turn2.example.com:5349',
      VITE_TURN_USERNAME: 'mimi-user',
      VITE_TURN_CREDENTIAL: 'mimi-secret',
    });

    expect(servers).toHaveLength(DEFAULT_STUN_SERVERS.length + 1);
    expect(servers[servers.length - 1]).toEqual({
      urls: ['turn:turn1.example.com:3478', 'turns:turn2.example.com:5349'],
      username: 'mimi-user',
      credential: 'mimi-secret',
    });
    expect(hasTurnServer(servers)).toBe(true);
  });

  it('ignores empty TURN urls or missing credentials gracefully', () => {
    const servers = buildIceServers({
      VITE_TURN_URLS: '   ',
      VITE_TURN_USERNAME: '',
      VITE_TURN_CREDENTIAL: '',
    });
    expect(hasTurnServer(servers)).toBe(false);
  });
});

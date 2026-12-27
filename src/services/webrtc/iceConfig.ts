export const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export interface IceEnvConfig {
  VITE_TURN_URLS?: string;
  VITE_TURN_USERNAME?: string;
  VITE_TURN_CREDENTIAL?: string;
}

export function buildIceServers(env: IceEnvConfig = import.meta.env as IceEnvConfig): RTCIceServer[] {
  const servers: RTCIceServer[] = DEFAULT_STUN_SERVERS.map((server) => ({ ...server }));
  const rawUrls = env.VITE_TURN_URLS?.trim();

  if (rawUrls) {
    const urls = rawUrls
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);

    if (urls.length > 0) {
      const turnServer: RTCIceServer = { urls };
      const username = env.VITE_TURN_USERNAME?.trim();
      const credential = env.VITE_TURN_CREDENTIAL?.trim();
      if (username) turnServer.username = username;
      if (credential) turnServer.credential = credential;
      servers.push(turnServer);
    }
  }

  return servers;
}

export function hasTurnServer(servers: RTCIceServer[]): boolean {
  return servers.some((server) => {
    const list = Array.isArray(server.urls) ? server.urls : [server.urls];
    return list.some((url) => url.startsWith('turn:') || url.startsWith('turns:'));
  });
}

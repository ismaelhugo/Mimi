export type ConnectionMode = 'lan' | 'relay' | 'unknown';

export interface RtcTelemetryStats {
  connectionMode: ConnectionMode;
  rttMs: number | null;
}

interface StatsLike {
  type?: string;
  id?: string;
  state?: string;
  nominated?: boolean;
  localCandidateId?: string;
  remoteCandidateId?: string;
  candidateType?: string;
  currentRoundTripTime?: number;
}

export function parseRtcStats(report: Iterable<StatsLike>): RtcTelemetryStats {
  const entries = Array.from(report);
  const candidatesById = new Map<string, StatsLike>();

  for (const stat of entries) {
    if ((stat.type === 'local-candidate' || stat.type === 'remote-candidate') && stat.id) {
      candidatesById.set(stat.id, stat);
    }
  }

  const activePair = entries.find(
    (stat) =>
      stat.type === 'candidate-pair' &&
      stat.state === 'succeeded' &&
      stat.nominated === true,
  );

  if (!activePair) {
    return { connectionMode: 'unknown', rttMs: null };
  }

  const localCandidate = activePair.localCandidateId
    ? candidatesById.get(activePair.localCandidateId)
    : undefined;
  const remoteCandidate = activePair.remoteCandidateId
    ? candidatesById.get(activePair.remoteCandidateId)
    : undefined;

  const isRelay =
    localCandidate?.candidateType === 'relay' || remoteCandidate?.candidateType === 'relay';
  const connectionMode: ConnectionMode = isRelay ? 'relay' : 'lan';

  const rttMs =
    typeof activePair.currentRoundTripTime === 'number'
      ? Math.round(activePair.currentRoundTripTime * 1000)
      : null;

  return { connectionMode, rttMs };
}

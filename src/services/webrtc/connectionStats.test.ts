import { describe, expect, it } from 'vitest';
import { parseRtcStats } from './connectionStats';

describe('parseRtcStats', () => {
  it('classifies host candidate pair as lan with rounded rttMs', () => {
    const report = [
      {
        type: 'candidate-pair',
        state: 'succeeded',
        nominated: true,
        localCandidateId: 'loc-1',
        remoteCandidateId: 'rem-1',
        currentRoundTripTime: 0.0146,
      },
      {
        type: 'local-candidate',
        id: 'loc-1',
        candidateType: 'host',
      },
      {
        type: 'remote-candidate',
        id: 'rem-1',
        candidateType: 'host',
      },
    ];

    expect(parseRtcStats(report)).toEqual({
      connectionMode: 'lan',
      rttMs: 15,
    });
  });

  it('classifies relay candidate pair as relay', () => {
    const report = [
      {
        type: 'candidate-pair',
        state: 'succeeded',
        nominated: true,
        localCandidateId: 'loc-2',
        remoteCandidateId: 'rem-2',
        currentRoundTripTime: 0.0821,
      },
      {
        type: 'local-candidate',
        id: 'loc-2',
        candidateType: 'relay',
      },
      {
        type: 'remote-candidate',
        id: 'rem-2',
        candidateType: 'srflx',
      },
    ];

    expect(parseRtcStats(report)).toEqual({
      connectionMode: 'relay',
      rttMs: 82,
    });
  });

  it('returns unknown when no succeeded nominated pair exists', () => {
    expect(parseRtcStats([])).toEqual({
      connectionMode: 'unknown',
      rttMs: null,
    });
  });
});

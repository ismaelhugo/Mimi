export type CameraFacing = 'environment' | 'user';

export function getCameraConstraints(facing: CameraFacing = 'environment'): MediaStreamConstraints {
  return {
    video: {
      facingMode: facing,
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 15 },
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
    },
  };
}

export async function replaceVideoTrack(
  peerConnections: Iterable<RTCPeerConnection>,
  nextTrack: MediaStreamTrack,
): Promise<void> {
  const tasks: Promise<void>[] = [];
  for (const pc of peerConnections) {
    const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
    if (sender) {
      tasks.push(sender.replaceTrack(nextTrack));
    }
  }
  await Promise.all(tasks);
}

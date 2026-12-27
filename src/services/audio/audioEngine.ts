import { calculateRms, rmsToDisplayDb } from './dbMeter';

export type AlertToneKind = 'cry' | 'signal-lost';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private silentGain: GainNode | null = null;
  private attachedStream: MediaStream | null = null;
  private dataBuffer: Float32Array<ArrayBuffer> = new Float32Array(
    new ArrayBuffer(1024 * Float32Array.BYTES_PER_ELEMENT),
  );

  async unlock(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.disconnectStream();
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state !== 'running') {
        await this.ctx.resume();
      }
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }

  isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  connectStream(stream: MediaStream | null): void {
    if (!stream) {
      this.disconnectStream();
      return;
    }
    if (this.attachedStream === stream && this.analyser) {
      return;
    }
    this.disconnectStream();

    if (!this.ctx || typeof stream.getAudioTracks !== 'function') return;
    if (stream.getAudioTracks().length === 0) return;

    try {
      const source = this.ctx.createMediaStreamSource(stream);
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = this.dataBuffer.length;
      analyser.smoothingTimeConstant = 0.8;

      const silentGain = this.ctx.createGain();
      silentGain.gain.value = 0;

      // MediaStreamAudioSourceNode -> AnalyserNode -> GainNode(0) -> destination
      // Forces WebKit/iOS Safari to keep processing audio frames for the VU meter even when <video> is muted.
      source.connect(analyser);
      analyser.connect(silentGain);
      silentGain.connect(this.ctx.destination);

      this.source = source;
      this.analyser = analyser;
      this.silentGain = silentGain;
      this.attachedStream = stream;
    } catch {
      this.disconnectStream();
    }
  }

  disconnectStream(): void {
    try {
      this.source?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    try {
      this.analyser?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    try {
      this.silentGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.source = null;
    this.analyser = null;
    this.silentGain = null;
    this.attachedStream = null;
  }

  sampleDb(): number {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.dataBuffer);
    const rms = calculateRms(this.dataBuffer);
    return rmsToDisplayDb(rms);
  }

  playAlertTone(kind: AlertToneKind): void {
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    oscillator.connect(gain);
    gain.connect(this.ctx.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };

    if (kind === 'cry') {
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(520, now);
      oscillator.frequency.exponentialRampToValueAtTime(760, now + 0.18);
      oscillator.frequency.exponentialRampToValueAtTime(520, now + 0.36);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      oscillator.start(now);
      oscillator.stop(now + 0.44);
      return;
    }

    // 'signal-lost': gentle two-step low alert
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(340, now);
    oscillator.frequency.setValueAtTime(240, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.04);
    gain.gain.setValueAtTime(0.18, now + 0.34);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    oscillator.start(now);
    oscillator.stop(now + 0.5);
  }
}

export const sharedAudioEngine = new AudioEngine();

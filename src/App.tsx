import { useCallback, useEffect, useRef, useState } from 'react';
import { SENSITIVITY_THRESHOLDS, type SensitivityPreset } from './components/VuMeterArc';
import { useCameraSession } from './hooks/useCameraSession';
import { useMonitorSession } from './hooks/useMonitorSession';
import { useWakeLock } from './hooks/useWakeLock';
import { clearReconnectToken } from './lib/reconnectStorage';
import { generateRoomCode, parseRoomCodeFromSearch } from './lib/roomCode';
import { CameraScreen } from './screens/CameraScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MonitorScreen } from './screens/MonitorScreen';
import { sharedAudioEngine } from './services/audio/audioEngine';
import { CRY_SUSTAIN_MS, CryThresholdTracker } from './services/audio/dbMeter';

const AUDIO_SAMPLE_INTERVAL_MS = 100;
const ALERT_COOLDOWN_MS = 5000;

type AppRoute =
  | { view: 'home' }
  | { view: 'camera'; roomCode: string }
  | { view: 'monitor'; roomCode: string; unlockPromise?: Promise<boolean> };

interface CameraContainerProps {
  roomCode: string;
  onEnd: () => void;
}

function CameraContainer({ roomCode, onEnd }: CameraContainerProps) {
  const wakeLock = useWakeLock(true);
  const session = useCameraSession(roomCode, wakeLock.active);

  return (
    <CameraScreen
      roomCode={session.roomCode}
      stream={session.localStream}
      connectedMonitors={session.connectedMonitors}
      pairingSecondsLeft={session.pairingWindowSecondsLeft}
      rttMs={session.rttMs}
      statusLabel={session.statusLabel}
      onExtendPairing={session.reopenPairingWindow}
      micMuted={session.micMuted}
      onToggleMic={session.toggleMic}
      onFlipCamera={() => {
        void session.switchCamera();
      }}
      wakeLockWarning={wakeLock.warning}
      errorMessage={session.cameraError}
      onEnd={onEnd}
    />
  );
}

interface MonitorContainerProps {
  roomCode: string;
  unlockPromise?: Promise<boolean>;
  onLeave: () => void;
}

function MonitorContainer({ roomCode, unlockPromise, onLeave }: MonitorContainerProps) {
  useWakeLock(true);
  const session = useMonitorSession(roomCode);
  const [audioDb, setAudioDb] = useState(0);
  const [sensitivity, setSensitivity] = useState<SensitivityPreset>('medium');
  const [soundAlertEnabled, setSoundAlertEnabled] = useState(true);
  const [signalLossAlarmEnabled, setSignalLossAlarmEnabled] = useState(true);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(
    () => !sharedAudioEngine.isUnlocked(),
  );
  const sensitivityRef = useRef<SensitivityPreset>(sensitivity);
  const soundAlertEnabledRef = useRef(soundAlertEnabled);
  const trackerRef = useRef(new CryThresholdTracker(CRY_SUSTAIN_MS));
  const lastCryToneAtRef = useRef(0);
  const prevSignalLostRef = useRef(false);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  useEffect(() => {
    soundAlertEnabledRef.current = soundAlertEnabled;
  }, [soundAlertEnabled]);

  useEffect(() => {
    if (!unlockPromise || sharedAudioEngine.isUnlocked()) return;
    let cancelled = false;
    void unlockPromise.then((ok) => {
      if (!cancelled && ok) {
        setNeedsAudioUnlock(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [unlockPromise]);

  const handleUnlockAudio = useCallback(() => {
    void sharedAudioEngine.unlock().then((unlocked) => {
      if (unlocked) {
        setNeedsAudioUnlock(false);
        sharedAudioEngine.connectStream(session.remoteStream);
      }
    });
  }, [session.remoteStream]);

  const handleTestAlertSound = useCallback(() => {
    void sharedAudioEngine.unlock().then((unlocked) => {
      if (unlocked) {
        setNeedsAudioUnlock(false);
        sharedAudioEngine.playAlertTone('cry');
      }
    });
  }, []);

  const handleLeave = useCallback(() => {
    sharedAudioEngine.disconnectStream();
    clearReconnectToken(roomCode);
    onLeave();
  }, [onLeave, roomCode]);

  useEffect(() => {
    const stream = session.remoteStream;
    sharedAudioEngine.connectStream(stream);
    if (!stream) {
      setAudioDb(0);
      trackerRef.current.reset();
      return () => {
        sharedAudioEngine.disconnectStream();
      };
    }

    const timer = window.setInterval(() => {
      const db = sharedAudioEngine.sampleDb();
      setAudioDb(db);
      const now = Date.now();
      const thresholdDb = SENSITIVITY_THRESHOLDS[sensitivityRef.current].thresholdDb;
      const shouldAlert = trackerRef.current.update(db, thresholdDb, now);
      if (
        shouldAlert &&
        soundAlertEnabledRef.current &&
        now - lastCryToneAtRef.current >= ALERT_COOLDOWN_MS
      ) {
        lastCryToneAtRef.current = now;
        sharedAudioEngine.playAlertTone('cry');
      }
    }, AUDIO_SAMPLE_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      sharedAudioEngine.disconnectStream();
    };
  }, [session.remoteStream]);

  useEffect(() => {
    if (session.signalLost && !prevSignalLostRef.current && signalLossAlarmEnabled) {
      sharedAudioEngine.playAlertTone('signal-lost');
    }
    prevSignalLostRef.current = session.signalLost;
  }, [session.signalLost, signalLossAlarmEnabled]);

  return (
    <MonitorScreen
      roomCode={roomCode}
      stream={session.remoteStream}
      statusLabel={session.statusLabel}
      statusTone={session.statusTone}
      needsAudioUnlock={needsAudioUnlock}
      onUnlockAudio={handleUnlockAudio}
      audioDb={audioDb}
      batteryPercent={session.cameraBatteryPercent}
      signalLost={session.signalLost}
      errorMessage={session.errorMessage}
      sensitivity={sensitivity}
      onSensitivityChange={setSensitivity}
      soundAlertEnabled={soundAlertEnabled}
      onSoundAlertChange={setSoundAlertEnabled}
      signalLossAlarmEnabled={signalLossAlarmEnabled}
      onSignalLossAlarmChange={setSignalLossAlarmEnabled}
      onTestSound={handleTestAlertSound}
      onLeave={handleLeave}
    />
  );
}

export default function App() {
  const [initialRoomCode] = useState(
    () => parseRoomCodeFromSearch(window.location.search) ?? '',
  );
  const [route, setRoute] = useState<AppRoute>({ view: 'home' });

  function handleStartCamera() {
    setRoute({ view: 'camera', roomCode: generateRoomCode() });
  }

  function handleJoinMonitor(roomCode: string) {
    // Unlock Web Audio inside the user click gesture before switching screens (iOS Safari requirement)
    const unlockPromise = sharedAudioEngine.unlock();
    setRoute({ view: 'monitor', roomCode, unlockPromise });
  }

  function handleBackHome() {
    setRoute({ view: 'home' });
  }

  if (route.view === 'camera') {
    return <CameraContainer roomCode={route.roomCode} onEnd={handleBackHome} />;
  }

  if (route.view === 'monitor') {
    return (
      <MonitorContainer
        roomCode={route.roomCode}
        unlockPromise={route.unlockPromise}
        onLeave={handleBackHome}
      />
    );
  }

  return (
    <HomeScreen
      initialRoomCode={initialRoomCode}
      onStartCamera={handleStartCamera}
      onJoinMonitor={handleJoinMonitor}
    />
  );
}

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { SENSITIVITY_THRESHOLDS, type SensitivityPreset } from './components/VuMeterArc';
import { useCameraSession } from './hooks/useCameraSession';
import { useMonitorSession } from './hooks/useMonitorSession';
import { useWakeLock } from './hooks/useWakeLock';
import { clearReconnectToken } from './lib/reconnectStorage';
import { generateRoomCode, parseRoomCodeFromSearch } from './lib/roomCode';
import {
  clearActiveSession,
  getActiveSession,
  patchActiveSession,
  saveActiveSession,
  type SavedSession,
} from './lib/sessionStorage';
import { CameraScreen } from './screens/CameraScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MonitorScreen } from './screens/MonitorScreen';
import { AudioEngine, sharedAudioEngine } from './services/audio/audioEngine';
import { CRY_SUSTAIN_MS, CryThresholdTracker } from './services/audio/dbMeter';
import { RestlessnessDetector } from './services/audio/restlessnessDetector';
import {
  getPushStatus,
  subscribeToRoomPush,
  triggerRoomPushAlert,
  unsubscribeFromRoomPush,
  type PushStatus,
} from './services/push/pushClient';

const LandingScreen = lazy(() => import('./screens/LandingScreen'));

const AUDIO_SAMPLE_INTERVAL_MS = 100;
const CAMERA_AUDIO_SAMPLE_INTERVAL_MS = 200;
const ALERT_COOLDOWN_MS = 5000;
const cameraAudioEngine = new AudioEngine();

function isAppPathname(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/app';
}

type AppRoute =
  | { view: 'home' }
  | { view: 'landing' }
  | { view: 'camera'; roomCode: string; initialNightMode?: boolean }
  | {
      view: 'monitor';
      roomCode: string;
      initialSensitivity?: SensitivityPreset;
      initialNightMode?: boolean;
      unlockPromise?: Promise<boolean>;
    };

interface CameraContainerProps {
  roomCode: string;
  initialNightMode?: boolean;
  onEnd: (roomCode: string) => void;
}

function CameraContainer({ roomCode, initialNightMode = false, onEnd }: CameraContainerProps) {
  const wakeLock = useWakeLock(true);
  const session = useCameraSession(roomCode, wakeLock.active);
  const [nightMode, setNightMode] = useState(initialNightMode);
  const sensitivityRef = useRef<SensitivityPreset>(session.sensitivity);
  const micMutedRef = useRef(session.micMuted);
  const restlessnessRef = useRef(new RestlessnessDetector());

  useEffect(() => {
    sensitivityRef.current = session.sensitivity;
  }, [session.sensitivity]);

  useEffect(() => {
    micMutedRef.current = session.micMuted;
    if (session.micMuted) {
      restlessnessRef.current.reset();
    }
  }, [session.micMuted]);

  useEffect(() => {
    const stream = session.localStream;
    cameraAudioEngine.connectStream(stream);
    if (!stream) {
      restlessnessRef.current.reset();
      return () => {
        cameraAudioEngine.disconnectStream();
      };
    }

    const timer = window.setInterval(() => {
      if (micMutedRef.current) return;
      const db = cameraAudioEngine.sampleDb();
      const thresholdDb = SENSITIVITY_THRESHOLDS[sensitivityRef.current].thresholdDb;
      const result = restlessnessRef.current.update(db, thresholdDb, Date.now());
      if (result.triggered) {
        void triggerRoomPushAlert({
          roomCode: session.roomCode,
          level: result.peakDb,
          timestamp: Date.now(),
        });
      }
    }, CAMERA_AUDIO_SAMPLE_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      cameraAudioEngine.disconnectStream();
    };
  }, [session.localStream, session.roomCode]);

  useEffect(() => {
    saveActiveSession({
      roomCode: session.roomCode,
      role: 'camera',
      sensitivity: session.sensitivity,
      nightMode,
    });
  }, [session.roomCode, session.sensitivity, nightMode]);

  const handleNightModeChange = useCallback((active: boolean) => {
    setNightMode(active);
    patchActiveSession({ nightMode: active });
  }, []);

  const handleEnd = useCallback(() => {
    clearActiveSession();
    clearReconnectToken(session.roomCode);
    onEnd(session.roomCode);
  }, [onEnd, session.roomCode]);

  return (
    <CameraScreen
      roomCode={session.roomCode}
      stream={session.localStream}
      connectedMonitors={session.connectedMonitors}
      pairingSecondsLeft={session.pairingWindowSecondsLeft}
      rttMs={session.rttMs}
      statusLabel={session.statusLabel}
      isReconnecting={session.isReconnecting}
      onExtendPairing={session.reopenPairingWindow}
      micMuted={session.micMuted}
      onToggleMic={session.toggleMic}
      onFlipCamera={() => {
        void session.switchCamera();
      }}
      wakeLockWarning={wakeLock.warning}
      errorMessage={session.cameraError}
      nightMode={nightMode}
      onNightModeChange={handleNightModeChange}
      onEnd={handleEnd}
    />
  );
}

interface MonitorContainerProps {
  roomCode: string;
  initialSensitivity?: SensitivityPreset;
  initialNightMode?: boolean;
  unlockPromise?: Promise<boolean>;
  onLeave: () => void;
}

function MonitorContainer({
  roomCode,
  initialSensitivity = 'medium',
  initialNightMode = false,
  unlockPromise,
  onLeave,
}: MonitorContainerProps) {
  useWakeLock(true);
  const session = useMonitorSession(roomCode);
  const [audioDb, setAudioDb] = useState(0);
  const [sensitivity, setSensitivity] = useState<SensitivityPreset>(initialSensitivity);
  const [nightMode, setNightMode] = useState(initialNightMode);
  const [soundAlertEnabled, setSoundAlertEnabled] = useState(true);
  const [signalLossAlarmEnabled, setSignalLossAlarmEnabled] = useState(true);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(
    () => !sharedAudioEngine.isUnlocked(),
  );
  const [pushStatus, setPushStatus] = useState<PushStatus>('disabled');
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const sensitivityRef = useRef<SensitivityPreset>(sensitivity);
  const soundAlertEnabledRef = useRef(soundAlertEnabled);
  const trackerRef = useRef(new CryThresholdTracker(CRY_SUSTAIN_MS));
  const lastCryToneAtRef = useRef(0);
  const prevSignalLostRef = useRef(false);
  const prevCameraOfflineRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void getPushStatus().then((status) => {
      if (!cancelled) setPushStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTogglePush = useCallback(() => {
    setPushError(null);
    setPushBusy(true);

    if (pushStatus === 'enabled') {
      void unsubscribeFromRoomPush(roomCode)
        .then(() => getPushStatus())
        .then((status) => setPushStatus(status))
        .finally(() => setPushBusy(false));
      return;
    }

    void subscribeToRoomPush(roomCode)
      .then((res) => {
        setPushStatus(res.status);
        if (!res.ok && res.error) {
          setPushError(res.error);
        }
      })
      .finally(() => setPushBusy(false));
  }, [pushStatus, roomCode]);

  useEffect(() => {
    saveActiveSession({
      roomCode,
      role: 'monitor',
      sensitivity,
      nightMode,
    });
  }, [roomCode, sensitivity, nightMode]);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
    session.sendSensitivity(sensitivity);
  }, [sensitivity, session.sendSensitivity]);

  useEffect(() => {
    soundAlertEnabledRef.current = soundAlertEnabled;
  }, [soundAlertEnabled]);

  const handleNightModeChange = useCallback((active: boolean) => {
    setNightMode(active);
    patchActiveSession({ nightMode: active });
  }, []);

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
    void unsubscribeFromRoomPush(roomCode);
    clearActiveSession();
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
    if (
      ((session.signalLost && !prevSignalLostRef.current) ||
        (session.cameraOffline && !prevCameraOfflineRef.current)) &&
      signalLossAlarmEnabled
    ) {
      sharedAudioEngine.playAlertTone('signal-lost');
    }
    prevSignalLostRef.current = session.signalLost;
    prevCameraOfflineRef.current = session.cameraOffline;
  }, [session.signalLost, session.cameraOffline, signalLossAlarmEnabled]);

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
      cameraOffline={session.cameraOffline}
      errorMessage={session.errorMessage}
      sensitivity={sensitivity}
      onSensitivityChange={setSensitivity}
      soundAlertEnabled={soundAlertEnabled}
      onSoundAlertChange={setSoundAlertEnabled}
      signalLossAlarmEnabled={signalLossAlarmEnabled}
      onSignalLossAlarmChange={setSignalLossAlarmEnabled}
      nightMode={nightMode}
      onNightModeChange={handleNightModeChange}
      pushStatus={pushStatus}
      pushBusy={pushBusy}
      pushError={pushError}
      onTogglePush={handleTogglePush}
      onTestSound={handleTestAlertSound}
      onLeave={handleLeave}
    />
  );
}

export default function App() {
  const [initialRoomCode] = useState(
    () => parseRoomCodeFromSearch(window.location.search) ?? '',
  );
  const [savedSession, setSavedSession] = useState<SavedSession | null>(() => getActiveSession());
  const [route, setRoute] = useState<AppRoute>(() => {
    const urlRoom = parseRoomCodeFromSearch(window.location.search);
    if (urlRoom) {
      return { view: 'monitor', roomCode: urlRoom };
    }
    if (isAppPathname(window.location.pathname)) {
      const stored = getActiveSession();
      if (stored?.role === 'monitor') {
        return {
          view: 'monitor',
          roomCode: stored.roomCode,
          initialSensitivity: stored.sensitivity,
          initialNightMode: stored.nightMode,
        };
      }
      return { view: 'home' };
    }
    return { view: 'landing' };
  });

  useEffect(() => {
    document.title =
      route.view === 'landing'
        ? 'Mimi — Babá Eletrônica Web P2P Gratuita e Open Source'
        : 'Mimi — Babá Eletrônica P2P';
  }, [route.view]);

  useEffect(() => {
    const onPopState = () => {
      if (isAppPathname(window.location.pathname)) {
        setSavedSession(getActiveSession());
        setRoute({ view: 'home' });
      } else {
        setRoute({ view: 'landing' });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  function handleOpenAbout() {
    if (isAppPathname(window.location.pathname)) {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo?.({ top: 0 });
    setRoute({ view: 'landing' });
  }

  function handleOpenAppFromLanding() {
    if (!isAppPathname(window.location.pathname)) {
      window.history.pushState({}, '', '/app');
    }
    window.scrollTo?.({ top: 0 });
    const stored = getActiveSession();
    setSavedSession(stored);
    if (stored?.role === 'monitor') {
      const unlockPromise = sharedAudioEngine.unlock();
      setRoute({
        view: 'monitor',
        roomCode: stored.roomCode,
        initialSensitivity: stored.sensitivity,
        initialNightMode: stored.nightMode,
        unlockPromise,
      });
      return;
    }
    setRoute({ view: 'home' });
  }

  function handleStartCamera() {
    void cameraAudioEngine.unlock();
    const roomCode = generateRoomCode();
    saveActiveSession({
      roomCode,
      role: 'camera',
      sensitivity: 'medium',
      nightMode: false,
    });
    setRoute({ view: 'camera', roomCode, initialNightMode: false });
  }

  function handleJoinMonitor(roomCode: string) {
    // Unlock Web Audio inside the user click gesture before switching screens (iOS Safari requirement)
    const unlockPromise = sharedAudioEngine.unlock();
    saveActiveSession({
      roomCode,
      role: 'monitor',
      sensitivity: 'medium',
      nightMode: false,
    });
    setRoute({ view: 'monitor', roomCode, unlockPromise });
  }

  function handleResumeSession(session: SavedSession) {
    if (session.role === 'camera') {
      void cameraAudioEngine.unlock();
      setRoute({
        view: 'camera',
        roomCode: session.roomCode,
        initialNightMode: session.nightMode,
      });
      return;
    }
    const unlockPromise = sharedAudioEngine.unlock();
    setRoute({
      view: 'monitor',
      roomCode: session.roomCode,
      initialSensitivity: session.sensitivity,
      initialNightMode: session.nightMode,
      unlockPromise,
    });
  }

  function handleDiscardSession() {
    if (savedSession) {
      clearReconnectToken(savedSession.roomCode);
    }
    clearActiveSession();
    setSavedSession(null);
  }

  function handleBackHome() {
    setSavedSession(getActiveSession());
    setRoute({ view: 'home' });
  }

  if (route.view === 'landing') {
    return (
      <Suspense
        fallback={
          <div className="twilight-sky flex min-h-screen items-center justify-center text-sm font-bold text-text-secondary">
            Carregando história do Mimi…
          </div>
        }
      >
        <LandingScreen onOpenApp={handleOpenAppFromLanding} />
      </Suspense>
    );
  }

  if (route.view === 'camera') {
    return (
      <CameraContainer
        roomCode={route.roomCode}
        initialNightMode={route.initialNightMode}
        onEnd={handleBackHome}
      />
    );
  }

  if (route.view === 'monitor') {
    return (
      <MonitorContainer
        roomCode={route.roomCode}
        initialSensitivity={route.initialSensitivity}
        initialNightMode={route.initialNightMode}
        unlockPromise={route.unlockPromise}
        onLeave={handleBackHome}
      />
    );
  }

  return (
    <HomeScreen
      initialRoomCode={initialRoomCode}
      savedSession={savedSession}
      onResumeSession={handleResumeSession}
      onDiscardSession={handleDiscardSession}
      onOpenAbout={handleOpenAbout}
      onStartCamera={handleStartCamera}
      onJoinMonitor={handleJoinMonitor}
    />
  );
}

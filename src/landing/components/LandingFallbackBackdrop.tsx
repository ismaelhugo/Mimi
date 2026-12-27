import type { SceneIndex } from '../types';

interface LandingFallbackBackdropProps {
  activeScene: SceneIndex;
  noiseActive: boolean;
}

/**
 * Graceful static twilight/OLED backdrop rendered when WebGL is unavailable or context is lost.
 */
export function LandingFallbackBackdrop({
  activeScene,
  noiseActive,
}: LandingFallbackBackdropProps) {
  const isOled = activeScene === 4;
  const isStarryFinale = activeScene === 5;

  return (
    <div
      aria-hidden="true"
      data-testid="landing-webgl-fallback"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-700"
      style={{
        background: isOled
          ? '#05040A'
          : isStarryFinale
            ? 'linear-gradient(180deg, #0D0920 0%, #161036 55%, #1E1742 100%)'
            : 'linear-gradient(180deg, #120D29 0%, #1E1742 60%, #241D52 100%)',
      }}
    >
      {/* Subtle static stars */}
      <svg
        className="absolute inset-0 h-full w-full transition-opacity duration-700"
        style={{ opacity: isOled ? 0.14 : isStarryFinale ? 0.9 : 0.55 }}
        viewBox="0 0 1200 800"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="140" cy="120" r="2.2" fill="#F9CE8C" fillOpacity="0.85" />
        <circle cx="310" cy="190" r="1.5" fill="#EDE9FF" fillOpacity="0.65" />
        <circle cx="540" cy="95" r="2" fill="#F5A67E" fillOpacity="0.7" />
        <circle cx="790" cy="150" r="2.4" fill="#F9CE8C" fillOpacity="0.85" />
        <circle cx="1020" cy="115" r="1.8" fill="#EDE9FF" fillOpacity="0.7" />
        <circle cx="940" cy="290" r="2" fill="#F5A67E" fillOpacity="0.6" />
        <circle cx="240" cy="410" r="1.6" fill="#EDE9FF" fillOpacity="0.5" />
        <circle cx="670" cy="340" r="1.5" fill="#F9CE8C" fillOpacity="0.6" />
        <circle cx="1090" cy="420" r="2.1" fill="#F9CE8C" fillOpacity="0.7" />
        <circle cx="430" cy="260" r="1.4" fill="#EDE9FF" fillOpacity="0.55" />
      </svg>

      {/* Soft ambient moon halo */}
      <div
        className="absolute left-1/2 top-1/3 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-700 md:left-[68%]"
        style={{
          background: noiseActive
            ? 'radial-gradient(circle, rgba(232, 93, 136, 0.34) 0%, rgba(245, 166, 126, 0.14) 45%, rgba(5, 4, 10, 0) 74%)'
            : isOled
              ? 'radial-gradient(circle, rgba(124, 92, 255, 0.14) 0%, rgba(5, 4, 10, 0) 68%)'
              : 'radial-gradient(circle, rgba(249, 206, 140, 0.22) 0%, rgba(124, 92, 255, 0.14) 45%, rgba(18, 13, 41, 0) 75%)',
        }}
      />

      {/* Soft layered cloud silhouettes at the horizon */}
      <svg
        className="absolute inset-x-0 bottom-0 h-56 w-full transition-opacity duration-700"
        style={{ opacity: isOled ? 0.15 : 0.75 }}
        viewBox="0 0 1440 260"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M0 190C110 130 220 135 310 175C410 115 570 110 680 165C790 105 970 100 1090 160C1210 115 1340 120 1440 170V260H0V190Z"
          fill="#261E4F"
          fillOpacity="0.55"
        />
        <path
          d="M0 220C140 165 290 175 410 210C540 155 710 160 830 205C960 155 1130 160 1260 200C1340 175 1400 180 1440 195V260H0V220Z"
          fill="#1C153D"
          fillOpacity="0.85"
        />
      </svg>
    </div>
  );
}

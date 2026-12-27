interface SimulatedVuPreviewProps {
  db: number;
  alertActive: boolean;
}

const THRESHOLD_DB = 65;
const MIN_DB = 20;
const MAX_DB = 95;
const CX = 110;
const CY = 86;
const RADIUS = 70;

function ratio(db: number): number {
  return Math.min(1, Math.max(0, (db - MIN_DB) / (MAX_DB - MIN_DB)));
}

function pointOnArc(r: number): { x: number; y: number } {
  const angle = Math.PI * (1 - r);
  return {
    x: CX + RADIUS * Math.cos(angle),
    y: CY - RADIUS * Math.sin(angle),
  };
}

function arcPath(startR: number, endR: number): string {
  const start = pointOnArc(startR);
  const end = pointOnArc(endR);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Interactive miniature VU Meter synced with the Scene 5 "Simular ruído" button.
 */
export function SimulatedVuPreview({ db, alertActive }: SimulatedVuPreviewProps) {
  const valueR = ratio(db);
  const thresholdR = ratio(THRESHOLD_DB);
  const marker = pointOnArc(thresholdR);
  const displayDb = Math.round(db);

  return (
    <div className="flex flex-col gap-2 rounded-[20px] border border-border-subtle bg-bg-oled/90 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-bold tracking-[0.04em] text-text-secondary uppercase">
          VU Meter · Modo Noturno
        </span>
        <span
          className={`tabular-nums rounded-full px-2.5 py-0.5 text-[12px] font-bold transition-colors ${
            alertActive
              ? 'bg-accent-rose/20 text-accent-rose'
              : 'bg-bg-surface text-accent-gold'
          }`}
        >
          {displayDb} dB · {alertActive ? 'Alerta coral-rosa!' : 'Quarto calmo'}
        </span>
      </div>

      <svg
        viewBox="0 0 220 96"
        className="mx-auto block w-full max-w-[220px]"
        role="img"
        aria-label={`Simulação do medidor acústico em ${displayDb} decibéis. ${alertActive ? 'Limite ultrapassado, alerta ativo.' : 'Ambiente tranquilo.'}`}
      >
        <defs>
          <linearGradient id="landing-vu-grad" x1="20" y1="86" x2="200" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C5CFF" />
            <stop offset="55%" stopColor="#F5A67E" />
            <stop offset="100%" stopColor="#F9CE8C" />
          </linearGradient>
        </defs>

        <path
          d={arcPath(0, 1)}
          fill="none"
          stroke="#1C153D"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d={arcPath(thresholdR, 1)}
          fill="none"
          stroke="#E85D88"
          strokeOpacity="0.4"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {valueR > 0.01 && (
          <path
            d={arcPath(0, valueR)}
            fill="none"
            stroke={alertActive ? '#E85D88' : 'url(#landing-vu-grad)'}
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}
        <circle
          cx={marker.x}
          cy={marker.y}
          r="5"
          fill="#E85D88"
          stroke="#05040A"
          strokeWidth="2.2"
        />
        <text
          x={CX}
          y="66"
          textAnchor="middle"
          className="tabular-nums fill-text-primary text-[20px] font-extrabold"
        >
          {displayDb} dB
        </text>
        <text
          x={CX}
          y="85"
          textAnchor="middle"
          className="tabular-nums fill-text-secondary text-[10px] font-bold"
        >
          LIMITE {THRESHOLD_DB} dB
        </text>
      </svg>
    </div>
  );
}

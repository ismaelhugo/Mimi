export type SensitivityPreset = 'low' | 'medium' | 'high';

export const SENSITIVITY_THRESHOLDS: Record<
  SensitivityPreset,
  { label: string; thresholdDb: number }
> = {
  low: { label: 'Baixa', thresholdDb: 75 },
  medium: { label: 'Média', thresholdDb: 65 },
  high: { label: 'Alta', thresholdDb: 52 },
};

interface VuMeterArcProps {
  db: number;
  sensitivity: SensitivityPreset;
  onSensitivityChange: (preset: SensitivityPreset) => void;
  alertActive: boolean;
}

const MIN_DB = 20;
const MAX_DB = 95;
const CX = 130;
const CY = 98;
const RADIUS = 84;

function clampRatio(db: number): number {
  return Math.min(1, Math.max(0, (db - MIN_DB) / (MAX_DB - MIN_DB)));
}

function pointOnArc(ratio: number): { x: number; y: number } {
  const angle = Math.PI * (1 - ratio);
  return {
    x: CX + RADIUS * Math.cos(angle),
    y: CY - RADIUS * Math.sin(angle),
  };
}

function arcPath(startRatio: number, endRatio: number): string {
  const start = pointOnArc(startRatio);
  const end = pointOnArc(endRatio);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const PRESET_ORDER: SensitivityPreset[] = ['low', 'medium', 'high'];

export function VuMeterArc({
  db,
  sensitivity,
  onSensitivityChange,
  alertActive,
}: VuMeterArcProps) {
  const { thresholdDb } = SENSITIVITY_THRESHOLDS[sensitivity];
  const valueRatio = clampRatio(db);
  const thresholdRatio = clampRatio(thresholdDb);
  const marker = pointOnArc(thresholdRatio);
  const displayDb = Math.round(db);

  return (
    <section
      aria-label="Nível de Áudio (VU Meter)"
      className="flex flex-col gap-2 rounded-[24px] border border-outline/25 bg-bg-surface p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[16px] leading-[22px] font-bold text-text-primary">
          Nível de Áudio (VU Meter)
        </h2>
        <span
          className={`tabular-nums text-[12px] leading-[16px] font-bold ${
            alertActive ? 'text-accent-rose' : 'text-accent-gold'
          }`}
        >
          {displayDb} dB · {alertActive ? 'Ruído alto' : 'Tranquilo'}
        </span>
      </div>

      <div className="flex flex-col items-center justify-center py-1">
        <svg
          viewBox="0 0 260 112"
          className="mx-auto block w-full max-w-[260px]"
          role="img"
          aria-label={`Volume atual ${displayDb} decibéis. Alerta acima de ${thresholdDb} decibéis.`}
        >
          <defs>
            <linearGradient id="mimi-vu-grad" x1="22" y1="98" x2="238" y2="98" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7C5CFF" />
              <stop offset="55%" stopColor="#F5A67E" />
              <stop offset="100%" stopColor="#F9CE8C" />
            </linearGradient>
          </defs>

          {/* Trilha de fundo */}
          <path
            d={arcPath(0, 1)}
            fill="none"
            stroke="#120D29"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Zona de alerta acima do limite */}
          <path
            d={arcPath(thresholdRatio, 1)}
            fill="none"
            stroke="#E85D88"
            strokeOpacity="0.45"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Arco ativo */}
          {valueRatio > 0.01 && (
            <path
              d={arcPath(0, valueRatio)}
              fill="none"
              stroke={alertActive ? '#E85D88' : 'url(#mimi-vu-grad)'}
              strokeWidth="14"
              strokeLinecap="round"
            />
          )}

          {/* Marcador do limite */}
          <circle cx={marker.x} cy={marker.y} r="5.5" fill="#E85D88" stroke="#120D29" strokeWidth="2.5" />

          <text
            x={CX}
            y="74"
            textAnchor="middle"
            className="tabular-nums fill-text-primary text-[22px] font-extrabold"
          >
            {displayDb} dB
          </text>
          <text
            x={CX}
            y="95"
            textAnchor="middle"
            className="tabular-nums fill-text-secondary text-[11px] font-bold"
          >
            ALERTA ACIMA DE {thresholdDb} dB
          </text>
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-outline/20 pt-3">
        <span className="text-[12px] leading-[16px] font-bold text-text-secondary">
          Sensibilidade
        </span>
        <div
          className="inline-flex items-center rounded-full border border-outline/25 bg-bg-deep p-1"
          role="group"
          aria-label="Sensibilidade do alerta"
        >
          {PRESET_ORDER.map((preset) => {
            const active = sensitivity === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onSensitivityChange(preset)}
                aria-pressed={active}
                className={`rounded-full px-3.5 py-1.5 text-[12px] leading-[16px] font-bold transition-colors duration-[180ms] ${
                  active
                    ? 'bg-accent-lavender text-on-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {SENSITIVITY_THRESHOLDS[preset].label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

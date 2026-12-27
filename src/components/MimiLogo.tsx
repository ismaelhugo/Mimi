interface MimiLogoProps {
  size?: number;
  className?: string;
}

export function MimiLogo({ size = 64, className = '' }: MimiLogoProps) {
  return (
    <div className={`relative flex items-center justify-center ${className}`.trim()}>
      <div
        className="w-24 h-24 rounded-full moon-halo absolute pointer-events-none"
        aria-hidden="true"
      />
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Símbolo oficial Mimi"
        className="relative"
      >
        <defs>
          <linearGradient id="moonGradHome" x1="14" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF2DC" />
            <stop offset="45%" stopColor="#F9CE8C" />
            <stop offset="80%" stopColor="#F5A67E" />
            <stop offset="100%" stopColor="#B9A6FF" />
          </linearGradient>
        </defs>
        <circle cx="49" cy="15" r="1.8" fill="#F9CE8C" />
        <circle cx="54" cy="24" r="1.1" fill="#EDE9FF" fillOpacity="0.8" />
        <path
          d="M40.5 11.5C27.5 11.5 17 22 17 35C17 48 27.5 56.5 40.5 56.5C44.8 56.5 48.8 55.3 52.2 53.2C41.8 51.8 33.8 43 33.8 32.2C33.8 22.8 39.9 14.9 48.4 12.1C45.9 11.7 43.2 11.5 40.5 11.5Z"
          fill="url(#moonGradHome)"
        />
        <path
          d="M22.5 32.5C24.2 35.1 27.3 35.3 29.2 32.8"
          stroke="#1C153D"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <ellipse cx="23.5" cy="38.8" rx="2.6" ry="1.6" fill="#E85D88" fillOpacity="0.45" />
        <path
          d="M27.8 39.5C29.1 40.6 30.8 40.5 31.8 39.4"
          stroke="#1C153D"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

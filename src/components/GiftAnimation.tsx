import { useReducedMotion } from 'framer-motion';
import type { CSSProperties } from 'react';

const SPARKS = [
  { x: 78, y: 100, dx: '-24px', dy: '-18px', r: 4.6, color: '#fde68a' },
  { x: 142, y: 100, dx: '24px', dy: '-18px', r: 4.6, color: '#fef3c7' },
  { x: 96, y: 80, dx: '-12px', dy: '-28px', r: 3.8, color: '#ffffff' },
  { x: 124, y: 80, dx: '12px', dy: '-28px', r: 3.8, color: '#fde68a' },
  { x: 110, y: 66, dx: '0px', dy: '-32px', r: 4.2, color: '#fef3c7' },
  { x: 68, y: 122, dx: '-28px', dy: '-4px', r: 3.4, color: '#fde68a' },
  { x: 152, y: 122, dx: '28px', dy: '-4px', r: 3.4, color: '#ffffff' },
  { x: 110, y: 112, dx: '0px', dy: '-22px', r: 3, color: '#ffffff' },
] as const;

function starPath(radius: number): string {
  const inner = radius * 0.32;
  return `M0 ${-radius} L${inner} ${-inner} L${radius} 0 L${inner} ${inner} L0 ${radius} L${-inner} ${inner} L${-radius} 0 L${-inner} ${-inner} Z`;
}

function sparkStyle(dx: string, dy: string): CSSProperties {
  return { '--dx': dx, '--dy': dy } as unknown as CSSProperties;
}

interface Props {
  className?: string;
}

// Regalo dibujado a mano (SVG) para controlar que el moño nunca se recorte y
// para sincronizar el mecido, la apertura, el destello y el reinicio del loop.
export default function GiftAnimation({ className = 'h-64 w-64' }: Props) {
  const reduced = useReducedMotion();
  const anim = (name: string) => (reduced ? undefined : name);

  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 220 220"
        className="h-full w-full overflow-visible"
        role="presentation"
      >
        <defs>
          <linearGradient id="gift-box" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="55%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>
          <linearGradient id="gift-lid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="55%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>
          <linearGradient id="gift-ribbon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef3c7" />
            <stop offset="45%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
          <linearGradient id="gift-bow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="45%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id="gift-highlight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gift-beam" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#fff7d6" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#fde68a" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="gift-flash" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#fef3c7" stopOpacity="0.65" />
            <stop offset="70%" stopColor="#fbbf24" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="gift-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#f97316" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <clipPath id="gift-box-clip">
            <rect x="64" y="118" width="92" height="72" rx="8" />
          </clipPath>
          <clipPath id="gift-lid-clip">
            <rect x="56" y="96" width="108" height="24" rx="7" />
          </clipPath>
        </defs>

        <ellipse cx="110" cy="196" rx="52" ry="8" fill="#7f1d1d" opacity="0.16" />
        <ellipse cx="110" cy="122" rx="92" ry="82" fill="url(#gift-glow)" />

        <g className={anim('gift-wobble')}>
          {/* Caja */}
          <rect
            x="64"
            y="118"
            width="92"
            height="72"
            rx="8"
            fill="url(#gift-box)"
            stroke="#7f1d1d"
            strokeOpacity="0.3"
            strokeWidth="1.5"
          />
          <g clipPath="url(#gift-box-clip)">
            <rect x="102" y="118" width="16" height="72" fill="url(#gift-ribbon)" />
            <rect x="64" y="146" width="92" height="14" fill="url(#gift-ribbon)" />
            <rect x="64" y="118" width="92" height="72" fill="url(#gift-highlight)" opacity="0.35" />
          </g>

          {/* Luz que sale al abrir */}
          <path
            className={anim('gift-beam')}
            d="M96 118 C90 96 93 72 110 50 C127 72 130 96 124 118 Z"
            fill="url(#gift-beam)"
          />

          {/* Tapa + moño */}
          <g className={anim('gift-lid')}>
            <rect
              x="56"
              y="96"
              width="108"
              height="24"
              rx="7"
              fill="url(#gift-lid)"
              stroke="#7f1d1d"
              strokeOpacity="0.3"
              strokeWidth="1.5"
            />
            <g clipPath="url(#gift-lid-clip)">
              <rect x="102" y="96" width="16" height="24" fill="url(#gift-ribbon)" />
              <rect x="56" y="96" width="108" height="24" fill="url(#gift-highlight)" opacity="0.3" />
            </g>

            <path
              d="M105 88 C100 98 99 108 104 116 L112 114 C107 106 108 96 110 88 Z"
              fill="url(#gift-bow)"
              stroke="#92400e"
              strokeOpacity="0.35"
              strokeWidth="1.2"
            />
            <path
              d="M115 88 C120 98 121 108 116 116 L108 114 C113 106 112 96 110 88 Z"
              fill="url(#gift-bow)"
              stroke="#92400e"
              strokeOpacity="0.35"
              strokeWidth="1.2"
            />
            <path
              d="M110 84 C98 64 76 58 70 72 C65 84 88 94 110 84 Z"
              fill="url(#gift-bow)"
              stroke="#92400e"
              strokeOpacity="0.35"
              strokeWidth="1.2"
            />
            <path
              d="M110 84 C122 64 144 58 150 72 C155 84 132 94 110 84 Z"
              fill="url(#gift-bow)"
              stroke="#92400e"
              strokeOpacity="0.35"
              strokeWidth="1.2"
            />
            <path
              d="M106 82 C97 68 82 64 77 72 C73 79 88 86 104 82 Z"
              fill="#ffffff"
              opacity="0.28"
            />
            <path
              d="M114 82 C123 68 138 64 143 72 C147 79 132 86 116 82 Z"
              fill="#ffffff"
              opacity="0.28"
            />
            <ellipse
              cx="110"
              cy="84"
              rx="9.5"
              ry="8"
              fill="url(#gift-bow)"
              stroke="#92400e"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <ellipse cx="107.5" cy="81.5" rx="3.2" ry="2.4" fill="#ffffff" opacity="0.3" />
          </g>

          {/* Chispas */}
          {SPARKS.map((spark, index) => (
            <g key={index} transform={`translate(${spark.x} ${spark.y})`}>
              <path
                className={anim('gift-spark')}
                style={sparkStyle(spark.dx, spark.dy)}
                d={starPath(spark.r)}
                fill={spark.color}
              />
            </g>
          ))}
        </g>

        {/* Destello final */}
        <circle
          className={anim('gift-flash')}
          cx="110"
          cy="94"
          r="84"
          fill="url(#gift-flash)"
        />
      </svg>
    </div>
  );
}

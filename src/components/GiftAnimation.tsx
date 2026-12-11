import { motion, useReducedMotion, type Transition } from 'framer-motion';
import { useEffect, useState } from 'react';
import { burst } from '../lib/client/confetti';

// Regalo en 3D (SVG + Framer Motion). Ciclo: flota → se comprime → la tapa
// salta con un haz de luz, destello y confeti → la tapa cae rebotando.
// Al tocarlo se abre al instante y dispara el confeti de la página.

type Phase = 'idle' | 'open';

const CONFETTI = [
  { dx: -78, dy: -70, rot: -220, c: '#e11d2e', s: 'r' },
  { dx: -58, dy: -104, rot: 180, c: '#ffc93c', s: 'c' },
  { dx: -30, dy: -122, rot: -160, c: '#16a34a', s: 'r' },
  { dx: -6, dy: -132, rot: 240, c: '#ff5da2', s: 'r' },
  { dx: 18, dy: -126, rot: -200, c: '#ffffff', s: 'c' },
  { dx: 44, dy: -112, rot: 210, c: '#ff7a1a', s: 'r' },
  { dx: 70, dy: -90, rot: -260, c: '#ffc93c', s: 'r' },
  { dx: 88, dy: -60, rot: 190, c: '#e11d2e', s: 'c' },
  { dx: -92, dy: -36, rot: 170, c: '#ff7a1a', s: 'c' },
  { dx: 96, dy: -28, rot: -170, c: '#16a34a', s: 'r' },
  { dx: -42, dy: -86, rot: 300, c: '#ffffff', s: 'r' },
  { dx: 30, dy: -80, rot: -300, c: '#ff5da2', s: 'c' },
] as const;

const TWINKLES = [
  { x: 34, y: 70, r: 7, d: 0 },
  { x: 206, y: 58, r: 9, d: 0.8 },
  { x: 214, y: 160, r: 6, d: 1.6 },
  { x: 26, y: 168, r: 6, d: 2.2 },
  { x: 120, y: 18, r: 5, d: 1.2 },
] as const;

const RAYS = Array.from({ length: 16 }, (_, i) => i * (360 / 16));

const svgOrigin = (x: number, y: number) =>
  ({ transformBox: 'fill-box', originX: x, originY: y }) as const;

function star(r: number): string {
  const i = r * 0.28;
  return `M0 ${-r} L${i} ${-i} L${r} 0 L${i} ${i} L0 ${r} L${-i} ${i} L${-r} 0 L${-i} ${-i} Z`;
}

interface Props {
  className?: string;
}

export default function GiftAnimation({ className = 'h-64 w-64' }: Props) {
  const reduced = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>('idle');
  const [cycle, setCycle] = useState(0);
  const open = phase === 'open';

  useEffect(() => {
    if (reduced) return;
    const wait = open ? 2000 : cycle === 0 ? 1200 : 3800;
    const t = window.setTimeout(() => {
      if (open) {
        setPhase('idle');
        setCycle((c) => c + 1);
      } else {
        setPhase('open');
      }
    }, wait);
    return () => window.clearTimeout(t);
  }, [open, cycle, reduced]);

  const handleTap = () => {
    if (reduced) return;
    burst(false);
    if (!open) setPhase('open');
  };

  // Con movimiento reducido: regalo estático, sin loops.
  const a = <T,>(value: T): T | undefined => (reduced ? undefined : value);
  const loop = (duration: number, extra: Transition = {}): Transition => ({
    duration,
    repeat: Infinity,
    ease: 'easeInOut',
    ...extra,
  });

  return (
    <motion.button
      type="button"
      onClick={handleTap}
      aria-label="Abrir el regalo"
      className={`relative block cursor-pointer rounded-full outline-none focus-visible:ring-4 focus-visible:ring-amber-300 ${className}`}
      whileHover={a({ scale: 1.04 })}
      whileTap={a({ scale: 0.96 })}
      initial={a({ opacity: 0, y: -40, scale: 0.8 })}
      animate={a({ opacity: 1, y: 0, scale: 1 })}
      transition={{ type: 'spring', stiffness: 260, damping: 16 }}
    >
      <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible" role="presentation">
        <defs>
          <linearGradient id="gh-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f43f4e" />
            <stop offset="1" stopColor="#b3121f" />
          </linearGradient>
          <linearGradient id="gh-side" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b3121f" />
            <stop offset="1" stopColor="#7a0b14" />
          </linearGradient>
          <linearGradient id="gh-top" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#ff6b75" />
            <stop offset="1" stopColor="#e11d2e" />
          </linearGradient>
          <linearGradient id="gh-rib" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#f59e0b" />
            <stop offset=".45" stopColor="#fde68a" />
            <stop offset="1" stopColor="#d97706" />
          </linearGradient>
          <linearGradient id="gh-ribd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d97706" />
            <stop offset="1" stopColor="#92400e" />
          </linearGradient>
          <linearGradient id="gh-bow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fef3c7" />
            <stop offset=".5" stopColor="#fbbf24" />
            <stop offset="1" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id="gh-beam" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fffbea" stopOpacity="1" />
            <stop offset=".5" stopColor="#fde68a" stopOpacity=".55" />
            <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gh-sheen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".45" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="gh-rays" cx="120" cy="116" r="118" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffc93c" stopOpacity=".55" />
            <stop offset="1" stopColor="#ffc93c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="gh-glow" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#ffd166" stopOpacity=".7" />
            <stop offset=".6" stopColor="#ff7a1a" stopOpacity=".18" />
            <stop offset="1" stopColor="#ff7a1a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="gh-flash" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset=".4" stopColor="#fef3c7" stopOpacity=".7" />
            <stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>
          <clipPath id="gh-front-clip">
            <rect x="59" y="130" width="100" height="72" rx="3" />
          </clipPath>
        </defs>

        {/* Rayos de fondo que giran lento y se encienden al abrir */}
        <motion.g
          style={svgOrigin(0.5, 0.5)}
          animate={a(open ? { rotate: 360, scale: 1.25, opacity: 1 } : { rotate: 360, scale: 1, opacity: 0.55 })}
          transition={{
            rotate: { duration: 40, repeat: Infinity, ease: 'linear' },
            scale: { duration: 0.6, ease: 'easeOut' },
            opacity: { duration: 0.6 },
          }}
        >
          <circle cx="120" cy="116" r="118" fill="none" />
          {RAYS.map((deg) => (
            <path
              key={deg}
              d="M120 116 L113 0 L127 0 Z"
              fill="url(#gh-rays)"
              transform={`rotate(${deg} 120 116)`}
            />
          ))}
        </motion.g>

        <motion.circle
          cx="120" cy="120" r="92" fill="url(#gh-glow)"
          style={svgOrigin(0.5, 0.5)}
          animate={a({ scale: [1, 1.08, 1], opacity: [0.8, 1, 0.8] })}
          transition={loop(3)}
        />

        {/* Destellos que titilan alrededor */}
        {TWINKLES.map((t) => (
          <g key={`${t.x}-${t.y}`} transform={`translate(${t.x} ${t.y})`}>
            <motion.path
              d={star(t.r)} fill="#fff7cc"
              style={svgOrigin(0.5, 0.5)}
              initial={a({ scale: 0, opacity: 0 })}
              animate={a({ scale: [0, 1, 0], opacity: [0, 1, 0], rotate: [0, 90] })}
              transition={loop(2.4, { delay: t.d, repeatDelay: 0.6 })}
            />
          </g>
        ))}

        {/* Sombra: se achica cuando el regalo sube */}
        <motion.ellipse
          cx="117" cy="210" rx="62" ry="8" fill="#7f1d1d"
          style={svgOrigin(0.5, 0.5)}
          animate={a({ scaleX: [1, 0.86, 1], opacity: [0.2, 0.12, 0.2] })}
          transition={loop(3)}
          opacity={0.2}
        />

        {/* Flotación */}
        <motion.g animate={a({ y: [0, -8, 0] })} transition={loop(3)}>
          <g transform="translate(-11 4)">
            {/* Compresión antes de abrir */}
            <motion.g
              key={`squash-${cycle}`}
              style={svgOrigin(0.5, 1)}
              animate={a(open ? { scaleX: [1, 1.07, 0.96, 1], scaleY: [1, 0.9, 1.05, 1] } : { scaleX: 1, scaleY: 1 })}
              transition={{ duration: 0.55, times: [0, 0.3, 0.65, 1] }}
            >
              {/* Caja */}
              <rect x="70" y="130" width="100" height="72" rx="3" fill="url(#gh-front)" />
              <path d="M170 130 L192 117 L192 189 L170 202 Z" fill="url(#gh-side)" />
              <rect x="112" y="130" width="16" height="72" fill="url(#gh-rib)" />
              <rect x="70" y="160" width="100" height="14" fill="url(#gh-rib)" />
              <path d="M170 160 L192 147 L192 161 L170 174 Z" fill="url(#gh-ribd)" />
              <path d="M178.8 124.8 L183.2 122.2 L183.2 194.2 L178.8 196.8 Z" fill="url(#gh-ribd)" />
              {/* Brillo que barre el frente */}
              <g clipPath="url(#gh-front-clip)" transform="translate(11 0)">
                <motion.rect
                  y="110" width="34" height="110" fill="url(#gh-sheen)"
                  transform="skewX(-20)"
                  initial={{ x: -60 }}
                  animate={a({ x: [-60, 220] })}
                  transition={loop(1.4, { ease: 'easeInOut', repeatDelay: 3.2, delay: 0.6 })}
                />
              </g>

              {/* Haz de luz desde adentro */}
              <motion.path
                d="M74 124 L188 116 L222 -10 L34 -10 Z"
                fill="url(#gh-beam)"
                style={svgOrigin(0.5, 1)}
                initial={{ opacity: 0, scaleY: 0.1 }}
                animate={a(open ? { opacity: [0, 1, 0.85, 0], scaleY: [0.1, 1, 1.05, 1.1] } : { opacity: 0, scaleY: 0.1 })}
                transition={open ? { duration: 1.7, delay: 0.25, times: [0, 0.2, 0.6, 1] } : { duration: 0.2 }}
              />

              {/* Tapa + moño */}
              <motion.g
                style={svgOrigin(0.5, 1)}
                animate={a(open ? { y: [0, 3, -74, -64], rotate: [0, 0, -14, -10] } : { y: 0, rotate: 0 })}
                transition={
                  open
                    ? { duration: 0.85, delay: 0.12, times: [0, 0.2, 0.7, 1], ease: 'easeOut' }
                    : { type: 'spring', stiffness: 420, damping: 11 }
                }
              >
                <path d="M62 112 L84 99 L200 99 L178 112 Z" fill="url(#gh-top)" />
                <rect x="62" y="112" width="116" height="22" rx="2" fill="url(#gh-front)" />
                <path d="M178 112 L200 99 L200 121 L178 134 Z" fill="url(#gh-side)" />
                <rect x="112" y="112" width="16" height="22" fill="url(#gh-rib)" />
                <path d="M112 112 L128 112 L150 99 L134 99 Z" fill="url(#gh-rib)" />
                <path d="M70.4 107 L186.4 107 L191.6 104 L75.6 104 Z" fill="url(#gh-rib)" />
                <path d="M186.8 106.8 L191.2 104.2 L191.2 126.2 L186.8 128.8 Z" fill="url(#gh-ribd)" />
                <path d="M62 112 L178 112" stroke="#fff" strokeOpacity=".35" strokeWidth="1" />
                <path d="M128 104 L114 128 L121 125 L124 132 L133 106 Z" fill="url(#gh-ribd)" />
                <path d="M134 104 L146 127 L139 125 L136 131 L130 106 Z" fill="url(#gh-rib)" />
                <path d="M131 102 C116 80 92 74 88 89 C85 101 110 108 131 102 Z" fill="url(#gh-bow)" stroke="#92400e" strokeOpacity=".35" />
                <path d="M131 102 C146 80 170 74 174 89 C177 101 152 108 131 102 Z" fill="url(#gh-bow)" stroke="#92400e" strokeOpacity=".35" />
                <path d="M126 98 C115 86 100 83 97 89 C95 94 110 99 124 99 Z" fill="#fff" opacity=".35" />
                <ellipse cx="131" cy="101" rx="9" ry="7.5" fill="url(#gh-bow)" stroke="#92400e" strokeOpacity=".45" />
              </motion.g>
            </motion.g>

            {/* Confeti que sale de la caja */}
            {CONFETTI.map((p, i) => (
              <motion.g
                key={`${cycle}-${i}`}
                initial={{ opacity: 0, x: 0, y: 0 }}
                animate={a(
                  open
                    ? {
                        opacity: [0, 1, 1, 0],
                        x: [0, p.dx * 0.7, p.dx, p.dx * 1.05],
                        y: [0, p.dy, p.dy * 0.8, p.dy * 0.3 + 30],
                        rotate: [0, p.rot],
                      }
                    : { opacity: 0 },
                )}
                transition={open ? { duration: 1.5, delay: 0.3 + i * 0.02, ease: 'easeOut', times: [0, 0.35, 0.6, 1] } : { duration: 0.1 }}
              >
                <g transform="translate(128 112)">
                  {p.s === 'r' ? (
                    <rect x="-3" y="-5" width="6" height="10" rx="1" fill={p.c} />
                  ) : (
                    <circle r="3.4" fill={p.c} />
                  )}
                </g>
              </motion.g>
            ))}

            {/* Destello */}
            <motion.circle
              cx="128" cy="108" r="70" fill="url(#gh-flash)"
              style={svgOrigin(0.5, 0.5)}
              initial={{ opacity: 0, scale: 0.3 }}
              animate={a(open ? { opacity: [0, 0.95, 0], scale: [0.3, 1, 1.6] } : { opacity: 0, scale: 0.3 })}
              transition={open ? { duration: 0.7, delay: 0.3, ease: 'easeOut' } : { duration: 0.1 }}
            />
          </g>
        </motion.g>
      </svg>
    </motion.button>
  );
}

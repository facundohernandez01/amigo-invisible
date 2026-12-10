import confetti from 'canvas-confetti';

const COLORES = ['#e11d2e', '#ff7a1a', '#ffc93c', '#16a34a', '#ffffff', '#ff5da2'];

// Todas las explosiones chequean prefers-reduced-motion antes de dispararse.
export function burst(reducedMotion = false, kind: 'normal' | 'grand' = 'normal'): void {
  if (reducedMotion) return;

  if (kind === 'grand') {
    confetti({ particleCount: 160, spread: 100, startVelocity: 45, origin: { y: 0.55 }, colors: COLORES });
    window.setTimeout(() => {
      confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0, y: 0.75 }, colors: COLORES });
      confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1, y: 0.75 }, colors: COLORES });
    }, 250);
    return;
  }

  confetti({ particleCount: 100, spread: 75, origin: { y: 0.65 }, colors: COLORES });
}

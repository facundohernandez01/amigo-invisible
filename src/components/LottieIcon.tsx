import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

type LottieComponent = React.ComponentType<{
  animationData: unknown;
  loop?: boolean;
  className?: string;
}>;

interface Props {
  src: string;
  emoji: string;
  className?: string;
}

// Cargamos Lottie de forma dinámica y solo en el navegador: así el HTML que
// renderiza Astro en el servidor nunca depende de lottie-web (que usa DOM).
export default function LottieIcon({ src, emoji, className = 'h-32 w-32' }: Props) {
  const reduced = useReducedMotion();
  const [Component, setComponent] = useState<LottieComponent | null>(null);
  const [data, setData] = useState<unknown>(null);

  useEffect(() => {
    if (reduced) return;
    let alive = true;
    Promise.all([
      import('lottie-react'),
      fetch(src).then((response) => {
        if (!response.ok) throw new Error('No se pudo cargar la animación');
        return response.json();
      }),
    ])
      .then(([module, json]) => {
        if (!alive) return;
        setComponent(() => module.default as unknown as LottieComponent);
        setData(json);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [src, reduced]);

  if (reduced || !Component || !data) {
    return (
      <span className={`${className} flex items-center justify-center text-[4rem]`} aria-hidden="true">
        {emoji}
      </span>
    );
  }
  return <Component animationData={data} loop className={className} />;
}

/** Número que "conta" até o valor final quando aparece na tela. */
import { useEffect, useRef } from 'react';
import { animate, useInView } from 'motion/react';

export function AnimatedNumber({ value, pad = 2, duration = 1.4 }: { value: number; pad?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const controls = animate(0, value, {
      duration, ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => { el.textContent = String(Math.round(v)).padStart(pad, '0'); },
    });
    return () => controls.stop();
  }, [inView, value, pad, duration]);
  return <span ref={ref}>{'0'.repeat(pad)}</span>;
}

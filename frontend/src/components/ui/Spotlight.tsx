/** Cartão com um "holofote" de luz que acompanha o mouse. */
import { useRef, type HTMLAttributes, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';

type Props = HTMLAttributes<HTMLElement> & { to?: string; as?: 'div' | 'article' | 'section' };

export function SpotlightCard({ to, as = 'div', className = '', children, ...rest }: Props) {
  const ref = useRef<HTMLElement>(null);
  const onMove = (e: MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  const cls = `card spotlight ${to ? 'card-link' : ''} ${className}`.trim();
  if (to) return <Link to={to} className={cls} onMouseMove={onMove} {...(rest as any)}>{children}</Link>;
  const Tag = as as any;
  return <Tag ref={ref} className={cls} onMouseMove={onMove} {...rest}>{children}</Tag>;
}

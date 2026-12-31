/** Cabeçalho das páginas da plataforma (sobrancelha, título e descrição). */
import type { ReactNode } from 'react';

interface Props { eyebrow: string; title: string; highlight: string; subtitle: string; actions?: ReactNode }

export function PageHeader({ eyebrow, title, highlight, subtitle, actions }: Props) {
  return (
    <header className="page-head">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="page-title">{title}{highlight}</h1>
        <p className="page-sub">{subtitle}</p>
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}

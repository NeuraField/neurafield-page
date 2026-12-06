/** Cabeçalho das páginas da plataforma (sobrancelha, título em duas cores e descrição). */
import type { ReactNode } from 'react';
import { motion } from 'motion/react';

interface Props { eyebrow: string; title: string; highlight: string; subtitle: string; actions?: ReactNode }

export function PageHeader({ eyebrow, title, highlight, subtitle, actions }: Props) {
  return (
    <header className="page-head grid-bg">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="page-title">{title}<span>{highlight}</span></h1>
        <p className="page-sub">{subtitle}</p>
      </motion.div>
      {actions && (
        <motion.div className="row" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}>
          {actions}
        </motion.div>
      )}
    </header>
  );
}

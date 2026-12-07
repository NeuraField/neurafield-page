/** Link de suporte: abre o e-mail (VITE_SUPPORT_EMAIL) ou, sem ele, o formulário de contato do NeuraPartners. */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { config } from '../../lib/config';

export function SupportLink({ className, children }: { className?: string; children: ReactNode }) {
  if (config.SUPPORT_EMAIL) return <a className={className} href={`mailto:${config.SUPPORT_EMAIL}`}>{children}</a>;
  return <Link className={className} to="/neurapartners#parceiro">{children}</Link>;
}

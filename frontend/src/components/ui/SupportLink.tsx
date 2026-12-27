/** Link "fale com a gente": o e-mail de suporte (VITE_SUPPORT_EMAIL) ou, sem ele, o chat Ajuda do canto da tela. */
import type { ReactNode } from 'react';
import { config } from '../../lib/config';

/** Abre o chat Ajuda (o SuporteChat escuta este evento). */
export const abrirAjuda = () => window.dispatchEvent(new Event('nf:ajuda'));

export function SupportLink({ className, children }: { className?: string; children: ReactNode }) {
  if (config.SUPPORT_EMAIL) return <a className={className} href={`mailto:${config.SUPPORT_EMAIL}`}>{children}</a>;
  return <button type="button" className={`link-botao ${className ?? ''}`} onClick={abrirAjuda}>{children}</button>;
}

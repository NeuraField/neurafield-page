/**
 * Aviso no topo para quem ainda não confirmou o e-mail, com o botão de reenviar o link.
 * Some quando o e-mail é confirmado (o perfil é recarregado ao abrir o link) ou ao clicar em "depois" (até recarregar a página).
 */
import { useState } from 'react';
import { MailWarning, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';

/** Botão "Reenviar link" (usado no aviso e no Perfil). */
export function BotaoReenviar({ size = 'sm' as 'sm' | 'md' }) {
  const toast = useToast();
  const [enviando, setEnviando] = useState(false);
  const reenviar = async () => {
    setEnviando(true);
    try { toast((await api.usuario.reenviarConfirmacao()).mensagem, 'success'); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setEnviando(false); }
  };
  return <Button size={size} variant="outline" loading={enviando} onClick={reenviar}>Reenviar link</Button>;
}

export function AvisoEmail() {
  const { user, isDemo } = useAuth();
  const [fechado, setFechado] = useState(false);
  if (!user || isDemo || user.emailVerificado || fechado) return null;
  return (
    <div className="notice notice-warn aviso-email" role="status">
      <MailWarning className="icon" aria-hidden />
      <p style={{ flex: 1 }}><b>Confirme seu e-mail.</b> Mandamos um link para <b>{user.email}</b>. Veja também a caixa de spam.</p>
      <BotaoReenviar />
      <Button size="sm" variant="ghost" icon aria-label="Fechar aviso" onClick={() => setFechado(true)}><X className="icon icon-sm" /></Button>
    </div>
  );
}

/**
 * Teste grátis do Core (7 dias): o convite para começar e o aviso de quantos dias faltam.
 * A API decide quem pode (uma vez por conta, só quem nunca pagou); aqui só escondemos quando já se sabe que não dá.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gift, Hourglass } from 'lucide-react';
import { Button } from '../ui/Button';
import { Reveal } from '../ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { config } from '../../lib/config';

const diasAte = (data: string) => Math.max(0, Math.ceil((new Date(data).getTime() - Date.now()) / 86_400_000));
const dataBR = (data: string) => new Date(data).toLocaleDateString('pt-BR');

/** Quem ainda pode começar o teste (sem conta também: o convite leva ao cadastro). */
export function usePodeTestar() {
  const { user, isDemo } = useAuth();
  if (!config.TESTE_DIAS || isDemo) return false;
  if (!user) return true;
  return !user.proprietario && !user.testeUsado && !user.nivel;
}

/** Botão que começa o teste e abre o NeuraManager. */
export function BotaoTeste({ size = 'md' as 'sm' | 'md' | 'lg' }) {
  const { user, setUser, refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [carregando, setCarregando] = useState(false);
  // O cadastro já sabe que é para o teste e leva direto ao NeuraManager, onde ele começa
  if (!user) return <Button size={size} to="/cadastro" state={{ from: '/neuramanager', teste: true }}>Testar grátis por {config.TESTE_DIAS} dias</Button>;
  const iniciar = async () => {
    const r = await api.usuario.comecarTeste();
    setUser(r.usuario);
    toast(`Seu teste do Core começou! Vai até ${dataBR(r.usuario.teste!.expiraEm)}.`, 'success');
    navigate('/neuramanager');
  };
  const pedirConfirmacao = async () => {
    try {
      await api.usuario.reenviarConfirmacao();
      toast(`Falta confirmar seu e-mail. Mandamos o link para ${user.email}: abra e o teste começa em seguida.`);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 429) toast(`Falta confirmar seu e-mail. O link já foi para ${user.email}: abra e o teste começa em seguida.`);
      else if (status === 409) { await refresh(); await iniciar(); }   // confirmou agora há pouco, em outro aparelho
      else throw e;
    }
  };
  const comecar = async () => {
    setCarregando(true);
    try {
      // Quem sabe se o e-mail foi confirmado é a API: a pessoa pode ter aberto o link no celular
      await iniciar().catch((e) => {
        if (e instanceof ApiError && e.status === 403 && e.campo === 'email') return pedirConfirmacao();
        throw e;
      });
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally { setCarregando(false); }
  };
  return <Button size={size} loading={carregando} onClick={comecar}>Começar teste grátis</Button>;
}

/** Faixa da página de planos: convite (quem pode) ou contagem (quem está testando). */
export function FaixaTeste() {
  const { user } = useAuth();
  const pode = usePodeTestar();
  if (user?.teste) return <AvisoTeste />;
  if (!pode) return null;
  return (
    <Reveal className="loja-desconto">
      <Gift className="icon" aria-hidden />
      <p><b>Teste o Core grátis por {config.TESTE_DIAS} dias.</b> Os três produtos e a memória integrada, sem cartão.
        Depois, se não assinar, a IA pausa e nada do que você criou é apagado.</p>
      <BotaoTeste size="sm" />
    </Reveal>
  );
}

/** "Faltam N dias do seu teste" (some quando não há teste). */
export function AvisoTeste() {
  const { user } = useAuth();
  if (!user?.teste) return null;
  const dias = diasAte(user.teste.expiraEm);
  return (
    <div className="notice notice-warn notice-teste" style={{ alignItems: 'center' }}>
      <Hourglass className="icon" aria-hidden />
      <p style={{ flex: 1 }}><b>Teste grátis do Core:</b> {dias <= 1 ? 'acaba hoje' : `faltam ${dias} dias`} (até {dataBR(user.teste.expiraEm)}).
        No teste a cota de IA é menor que a do Core pago.</p>
      <Button size="sm" to="/planos">Assinar</Button>
    </div>
  );
}

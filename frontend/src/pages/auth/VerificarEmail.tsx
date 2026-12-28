/** Destino do link do e-mail de confirmação: confirma o e-mail e atualiza a conta de quem estiver logado. */
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CircleCheck, CircleX, Loader2, LogIn } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { BotaoTeste, usePodeTestar } from '../../components/loja/TesteGratis';
import { useAuth } from '../../context/AuthContext';
import { api, ApiError } from '../../lib/api';
import { config } from '../../lib/config';
import { AuthLayout } from './AuthLayout';

export default function VerificarEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { user, refresh } = useAuth();
  const podeTestar = usePodeTestar();
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'entrar' | 'erro'>(token ? 'carregando' : 'erro');
  const [mensagem, setMensagem] = useState(token ? '' : 'Link inválido. Entre na sua conta e peça um novo e-mail de confirmação.');
  const feito = useRef(false);

  useEffect(() => {
    // Uma chamada só (o React em desenvolvimento roda o efeito duas vezes, e o link só vale uma vez)
    if (!token || feito.current) return;
    feito.current = true;
    api.auth.verificarEmail(token)
      .then(() => { setEstado('ok'); refresh(); })
      .catch(async (e) => {
        const status = e instanceof ApiError ? e.status : 0;
        if (status === 403 && e.campo === 'login') { setEstado('entrar'); setMensagem(e.message); return; }
        // O link vale uma vez só: na segunda abertura, o que importa é se a conta já está confirmada
        const conta = status === 400 ? await refresh() : null;
        if (conta?.emailVerificado) { setEstado('ok'); return; }
        setEstado('erro');
        setMensagem(status === 400 && !conta
          ? 'Este link não vale mais. Se você já confirmou, é só entrar. Se não, entre e peça um novo link.' : (e as Error).message);
      });
  }, [token, refresh]);

  return (
    <AuthLayout title="Confirmação de e-mail" subtitle="Confirmar o e-mail protege a sua conta e libera o teste grátis.">
      <div className="verificar-email" role="status" aria-live="polite">
        {estado === 'carregando' && <><Loader2 className="icon icon-lg spin" aria-hidden /><p>Confirmando seu e-mail...</p></>}
        {estado === 'ok' && <>
          <CircleCheck className="icon icon-lg" style={{ color: 'var(--success)' }} aria-hidden />
          <p><b>E-mail confirmado!</b> Tudo certo com a sua conta.</p>
          {user && podeTestar ? <>
            <p>Seu teste de {config.TESTE_DIAS} dias está liberado.</p>
            <BotaoTeste size="lg" />
          </> : <Button size="lg" block to={user ? '/neuramanager' : '/login'} state={{ from: '/neuramanager' }}>{user ? 'Ir para o NeuraManager' : 'Entrar na conta'}</Button>}
        </>}
        {estado === 'entrar' && <>
          <LogIn className="icon icon-lg" aria-hidden />
          <p>{mensagem}</p>
          <Button size="lg" block to="/login" state={{ from: `/verificar-email?token=${encodeURIComponent(token)}` }}>Entrar e confirmar</Button>
        </>}
        {estado === 'erro' && <>
          <CircleX className="icon icon-lg" style={{ color: 'var(--danger)' }} aria-hidden />
          <p>{mensagem}</p>
          <Button size="lg" block to={user ? '/conta/perfil' : '/login'}>{user ? 'Pedir um novo link' : 'Entrar na conta'}</Button>
        </>}
      </div>
    </AuthLayout>
  );
}

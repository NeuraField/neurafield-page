import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Fingerprint, KeyRound, Mail } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { PasswordField } from '../../components/ui/PasswordField';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import type { User } from '../../lib/types';
import { AuthLayout, FormError } from './AuthLayout';

/** Login com senha (e o código do 2FA, se estiver ligado) ou com passkey. */
export default function Login() {
  const { login, login2fa, loginPasskey } = useAuth();
  const { play } = useSound();
  const toast = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from || '/';
  const compra = from.startsWith('/checkout');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [etapa, setEtapa] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [usarRecuperacao, setUsarRecuperacao] = useState(false);
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);
  const temPasskey = typeof window !== 'undefined' && 'PublicKeyCredential' in window;

  const entrou = (u: User) => {
    play('submit');
    toast(`Bem-vindo de volta, ${u.nome.split(' ')[0]}!`, 'success');
    navigate(from, { replace: true });
  };

  const executar = async (fn: () => Promise<void>) => {
    setErro(''); setLoading(true);
    try { await fn(); } catch (err) {
      play('error');
      const e = err as Error;
      // Cancelar o pedido da passkey não é erro
      if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') setErro(e.message);
    } finally { setLoading(false); }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    executar(async () => {
      const r = await login(email, senha);
      if ('etapa' in r) { setEtapa(r.etapa); setCodigo(''); return; }
      entrou(r);
    });
  };

  const enviarCodigo = (e: FormEvent) => {
    e.preventDefault();
    executar(async () => entrou(await login2fa(etapa!, codigo)));
  };

  if (etapa) {
    return (
      <AuthLayout title="Verificação em duas etapas"
        subtitle={usarRecuperacao ? 'Digite um dos códigos de recuperação que você guardou. Cada um vale uma vez.'
          : 'Abra o app autenticador e digite o código de 6 dígitos da NeuraField.'}>
        <FormError message={erro} />
        <form onSubmit={enviarCodigo}>
          <div className="field"><label htmlFor="codigo">{usarRecuperacao ? 'Código de recuperação' : 'Código do app'}</label>
            <div className="input-wrap"><KeyRound className="icon icon-sm" aria-hidden />
              <input id="codigo" className="input mono" required autoFocus autoComplete="one-time-code"
                inputMode={usarRecuperacao ? 'text' : 'numeric'} placeholder={usarRecuperacao ? 'XXXXX-XXXXX' : '000000'}
                maxLength={usarRecuperacao ? 11 : 7} value={codigo} onChange={(e) => setCodigo(e.target.value)} /></div></div>
          <Button type="submit" size="lg" block loading={loading}>Confirmar</Button>
        </form>
        <p className="auth-links">
          <button type="button" className="link" onClick={() => { setUsarRecuperacao((v) => !v); setCodigo(''); }}>
            {usarRecuperacao ? 'Usar o código do app' : 'Perdeu o app? Use um código de recuperação'}</button>
          {' · '}<button type="button" className="link" onClick={() => setEtapa(null)}>Voltar</button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={compra ? 'Entre para comprar' : 'Bem-vindo de volta'}
      subtitle={compra ? 'A compra fica ligada à sua conta. Depois de entrar, você volta direto para o pagamento.' : 'Acesse sua conta para continuar.'}>
      <FormError message={erro} />
      <form onSubmit={enviar}>
        <div className="field"><label htmlFor="email">E-mail</label>
          <div className="input-wrap"><Mail className="icon icon-sm" aria-hidden />
            <input id="email" className="input" type="email" required autoComplete="username webauthn" placeholder="seu@email.com"
              value={email} onChange={(e) => setEmail(e.target.value)} /></div></div>
        <PasswordField label="Senha" required autoComplete="current-password" placeholder="••••••••"
          value={senha} onChange={(e) => setSenha(e.target.value)} />
        <Link to="/recuperar-senha" className="link" style={{ alignSelf: 'flex-end', fontSize: 13.5 }}>Esqueceu sua senha?</Link>
        <Button type="submit" size="lg" block loading={loading}>{compra ? 'Entrar e continuar' : 'Entrar'}</Button>
      </form>
      {temPasskey && (
        <Button variant="ghost" size="lg" block onClick={() => executar(async () => entrou(await loginPasskey()))}>
          <Fingerprint className="icon icon-sm" /> Entrar com passkey
        </Button>
      )}
      <p className="auth-links">Não tem uma conta? <Link to="/cadastro" state={{ from }}>{compra ? 'Criar conta e continuar' : 'Criar conta'}</Link></p>
    </AuthLayout>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { PasswordField } from '../../components/ui/PasswordField';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { AuthLayout, FormError } from './AuthLayout';

export default function Login() {
  const { login } = useAuth();
  const { play } = useSound();
  const toast = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from || '/';
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(''); setLoading(true);
    try {
      const u = await login(email, senha);
      play('submit');
      toast(`Bem-vindo de volta, ${u.nome.split(' ')[0]}!`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      play('error');
      setErro((err as Error).message);
    } finally { setLoading(false); }
  };

  return (
    <AuthLayout title="Bem-vindo de volta" subtitle="Acesse sua conta para continuar.">
      <FormError message={erro} />
      <form onSubmit={enviar}>
        <div className="field"><label htmlFor="email">E-mail</label>
          <div className="input-wrap"><Mail className="icon icon-sm" aria-hidden />
            <input id="email" className="input" type="email" required autoComplete="email" placeholder="seu@email.com"
              value={email} onChange={(e) => setEmail(e.target.value)} /></div></div>
        <PasswordField label="Senha" required autoComplete="current-password" placeholder="••••••••"
          value={senha} onChange={(e) => setSenha(e.target.value)} />
        <Link to="/recuperar-senha" className="link" style={{ alignSelf: 'flex-end', fontSize: 13.5 }}>Esqueceu sua senha?</Link>
        <Button type="submit" size="lg" block loading={loading}>Entrar na plataforma</Button>
      </form>
      <p className="auth-links">Não tem uma conta? <Link to="/cadastro" state={{ from }}>Criar conta</Link></p>
    </AuthLayout>
  );
}

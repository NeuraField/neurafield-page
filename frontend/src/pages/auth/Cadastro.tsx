import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, User } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { PasswordField } from '../../components/ui/PasswordField';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../lib/api';
import { config } from '../../lib/config';
import { AuthLayout, FormError } from './AuthLayout';

export default function Cadastro() {
  const { cadastro } = useAuth();
  const { play } = useSound();
  const toast = useToast();
  const navigate = useNavigate();
  const estado = useLocation().state as { from?: string; teste?: boolean } | null;
  const from = estado?.from || '/';
  const teste = Boolean(estado?.teste);
  const compra = from.startsWith('/checkout');
  const [form, setForm] = useState({ nome: '', email: '', senha: '' });
  const [erro, setErro] = useState('');
  const [erroEmail, setErroEmail] = useState('');
  const [aceite, setAceite] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(''); setErroEmail('');
    if (form.senha.length < 8 || !/[A-Za-z]/.test(form.senha) || !/[0-9]/.test(form.senha)) {
      play('error');
      return setErro('A senha precisa ter pelo menos 8 caracteres, com letras e números.');
    }
    if (!aceite) { play('error'); return setErro('Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.'); }
    setLoading(true);
    try {
      const u = await cadastro(form.nome.trim(), form.email.trim(), form.senha);
      play('submit');
      toast(`Conta criada! Bem-vindo, ${u.nome.split(' ')[0]}. Mandamos um link para confirmar seu e-mail.`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      play('error');
      // Erros do e-mail (domínio inexistente, temporário, já cadastrado) aparecem embaixo do campo
      if (err instanceof ApiError && (err.status === 422 || err.status === 409 || err.campo === 'email')) setErroEmail(err.message);
      else setErro((err as Error).message);
    } finally { setLoading(false); }
  };

  return (
    <AuthLayout title={teste ? `Teste grátis por ${config.TESTE_DIAS} dias` : 'Criar conta'}
      subtitle={compra ? 'Leva um minuto. Depois você volta direto para o pagamento.'
        : teste ? 'Sem cartão. Crie a conta, confirme o e-mail e comece a usar.' : 'Leva um minuto e é gratuito.'}>
      <FormError message={erro} />
      <form onSubmit={enviar}>
        <div className="field"><label htmlFor="nome">Nome completo</label>
          <div className="input-wrap"><User className="icon icon-sm" aria-hidden />
            <input id="nome" className="input" required minLength={2} maxLength={80} autoComplete="name" placeholder="Seu nome"
              value={form.nome} onChange={set('nome')} /></div></div>
        <div className="field"><label htmlFor="email">E-mail</label>
          <div className="input-wrap"><Mail className="icon icon-sm" aria-hidden />
            <input id="email" className="input" type="email" required autoComplete="email" placeholder="seu@email.com"
              aria-invalid={Boolean(erroEmail)} aria-describedby="email-help" value={form.email} onChange={set('email')} /></div>
          {erroEmail ? <span id="email-help" className="field-error">{erroEmail}</span>
            : <span id="email-help" className="field-hint">Use um e-mail real: conferimos se o domínio existe.</span>}
        </div>
        <PasswordField label="Senha" required autoComplete="new-password" placeholder="Crie uma senha"
          showStrength value={form.senha} onChange={set('senha')} />
        <label className="check-row aceite-termos">
          <input type="checkbox" required checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
          <span>Li e aceito os <Link className="link" to="/termos" target="_blank">Termos de Uso</Link> e
            a <Link className="link" to="/privacidade" target="_blank">Política de Privacidade</Link></span>
        </label>
        <Button type="submit" size="lg" block loading={loading}>{compra ? 'Criar conta e continuar' : teste ? 'Criar conta e testar' : 'Criar conta'}</Button>
      </form>
      <p className="auth-links">Já tem uma conta? <Link to="/login" state={estado}>Entrar</Link></p>
    </AuthLayout>
  );
}

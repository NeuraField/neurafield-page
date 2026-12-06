import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { PasswordField } from '../../components/ui/PasswordField';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { AuthLayout, FormError } from './AuthLayout';

export default function RedefinirSenha() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const toast = useToast();
  const { play } = useSound();
  const [senha, setSenha] = useState('');
  const [conf, setConf] = useState('');
  const [erro, setErro] = useState(token ? '' : 'Link inválido. Peça uma nova recuperação de senha.');
  const [loading, setLoading] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (senha !== conf) { play('error'); return setErro('As senhas não são iguais.'); }
    setErro(''); setLoading(true);
    try {
      const r = await api.auth.redefinir(token, senha);
      play('submit');
      toast(r.mensagem, 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      play('error');
      setErro((err as Error).message);
    } finally { setLoading(false); }
  };

  return (
    <AuthLayout title="Criar nova senha" subtitle="Escolha uma senha forte que você não usa em outros sites.">
      <FormError message={erro} />
      <form onSubmit={enviar}>
        <PasswordField label="Nova senha" required autoComplete="new-password" showStrength value={senha} onChange={(e) => setSenha(e.target.value)} />
        <PasswordField label="Confirmar nova senha" required autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} />
        <Button type="submit" size="lg" block loading={loading} disabled={!token}>Salvar nova senha</Button>
      </form>
      <p className="auth-links"><Link to="/recuperar-senha">Pedir um novo link</Link></p>
    </AuthLayout>
  );
}

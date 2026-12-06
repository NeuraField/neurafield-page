import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Mail } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useSound } from '../../context/SoundContext';
import { api } from '../../lib/api';
import { AuthLayout, FormError } from './AuthLayout';

export default function RecuperarSenha() {
  const { play } = useSound();
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [loading, setLoading] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(''); setLoading(true);
    try {
      await api.auth.recuperar(email);
      play('submit');
      setEnviado(true);
    } catch (err) {
      play('error');
      setErro((err as Error).message);
    } finally { setLoading(false); }
  };

  return (
    <AuthLayout title="Recuperar senha" subtitle="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.">
      <FormError message={erro} />
      {enviado ? (
        <div className="notice notice-success" role="status"><CircleCheck className="icon" />
          <p>Se o e-mail tiver uma conta, você vai receber as instruções em instantes. Confira também a caixa de spam.</p></div>
      ) : (
        <form onSubmit={enviar}>
          <div className="field"><label htmlFor="email">E-mail</label>
            <div className="input-wrap"><Mail className="icon icon-sm" aria-hidden />
              <input id="email" className="input" type="email" required autoComplete="email" placeholder="seu@email.com"
                value={email} onChange={(e) => setEmail(e.target.value)} /></div></div>
          <Button type="submit" size="lg" block loading={loading}>Enviar instruções</Button>
        </form>
      )}
      <p className="auth-links">Lembrou a senha? <Link to="/login">Voltar ao login</Link></p>
    </AuthLayout>
  );
}

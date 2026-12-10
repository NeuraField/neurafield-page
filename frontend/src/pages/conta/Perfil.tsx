import { useState, type FormEvent } from 'react';
import { BadgeCheck, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { BotaoReenviar } from '../../components/layout/AvisoEmail';
import { PasswordField } from '../../components/ui/PasswordField';
import { Reveal } from '../../components/ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { initials } from '../../lib/format';

export default function Perfil() {
  const { user, setUser, isDemo } = useAuth();
  const toast = useToast();
  const { play } = useSound();
  const [foto, setFoto] = useState<string | null>(user?.foto || null);
  const [dados, setDados] = useState({ nome: user?.nome || '', email: user?.email || '' });
  const [senha, setSenha] = useState({ atual: '', nova: '', conf: '' });
  const [salvando, setSalvando] = useState<'dados' | 'senha' | null>(null);

  const falha = (err: unknown) => { play('error'); toast((err as Error).message, 'error'); };

  const salvarDados = async (e: FormEvent) => {
    e.preventDefault();
    if (isDemo) return toast('Modo demonstração: conecte o backend para salvar.');
    setSalvando('dados');
    try {
      const { usuario } = await api.usuario.atualizar({ nome: dados.nome.trim(), email: dados.email.trim() });
      setUser(usuario); play('submit'); toast('Dados salvos.', 'success');
    } catch (err) { falha(err); } finally { setSalvando(null); }
  };

  const salvarSenha = async (e: FormEvent) => {
    e.preventDefault();
    if (senha.nova !== senha.conf) return falha(new Error('As senhas não são iguais.'));
    if (isDemo) return toast('Modo demonstração: conecte o backend para salvar.');
    setSalvando('senha');
    try {
      await api.usuario.trocarSenha(senha.atual, senha.nova);
      setSenha({ atual: '', nova: '', conf: '' }); play('submit'); toast('Senha atualizada.', 'success');
    } catch (err) { falha(err); } finally { setSalvando(null); }
  };

  return (
    <div className="content narrow">
      <Reveal><h1 className="h1-settings">Minha conta</h1>
        <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Gerencie sua foto, seus dados de acesso e sua senha.</p></Reveal>

      <Reveal className="panel" delay={0.05}><div className="profile-row">
        <span className="avatar avatar-xl" style={foto ? { backgroundImage: `url("${foto}")` } : undefined}>{!foto && initials(user?.nome)}</span>
        <div style={{ flex: '1 1 240px' }}><h2>Foto de perfil</h2><p className="card-text">PNG ou JPG quadrado, com pelo menos 256 × 256 px.</p></div>
        <div className="row">
          <label className="btn btn-primary" htmlFor="foto"><Upload className="icon" />Enviar nova foto</label>
          <input id="foto" type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => {
            const f = e.target.files?.[0]; if (!f) return;
            setFoto(URL.createObjectURL(f));
            toast('Prévia atualizada. O envio da foto para o servidor ainda será ligado ao backend.');
          }} />
          <Button variant="ghost" onClick={() => setFoto(null)}>Remover</Button>
        </div>
      </div></Reveal>

      <Reveal delay={0.1}><form className="panel" onSubmit={salvarDados}>
        <h2>Dados pessoais</h2>
        <div className="form-grid">
          <div className="field"><label htmlFor="nome">Nome</label>
            <input id="nome" className="input" autoComplete="name" required minLength={2} maxLength={80}
              value={dados.nome} onChange={(e) => setDados((d) => ({ ...d, nome: e.target.value }))} /></div>
          <div className="field"><label htmlFor="email">E-mail</label>
            <input id="email" className="input" type="email" autoComplete="email" required
              value={dados.email} onChange={(e) => setDados((d) => ({ ...d, email: e.target.value }))} />
            {user?.emailVerificado
              ? <span className="field-ok"><BadgeCheck className="icon icon-sm" />E-mail verificado</span>
              : <span className="field-hint row-wrap">E-mail ainda não confirmado: abra o link que mandamos. <BotaoReenviar /></span>}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" loading={salvando === 'dados'}>Salvar alterações</Button></div>
      </form></Reveal>

      <Reveal delay={0.15}><form className="panel" onSubmit={salvarSenha}>
        <div><h2>Trocar senha</h2><p className="card-text">Use pelo menos 8 caracteres, com letras, números e, de preferência, símbolos.</p></div>
        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <PasswordField icon={false} label="Senha atual" autoComplete="current-password" required value={senha.atual} onChange={(e) => setSenha((s) => ({ ...s, atual: e.target.value }))} />
          <PasswordField icon={false} label="Nova senha" autoComplete="new-password" required showStrength value={senha.nova} onChange={(e) => setSenha((s) => ({ ...s, nova: e.target.value }))} />
          <PasswordField icon={false} label="Confirmar nova senha" autoComplete="new-password" required value={senha.conf} onChange={(e) => setSenha((s) => ({ ...s, conf: e.target.value }))} />
        </div>
        <div className="row-between" style={{ paddingTop: 18, borderTop: '1px solid var(--border)' }}>
          <Link className="link" to="/recuperar-senha">Esqueci minha senha</Link>
          <Button type="submit" loading={salvando === 'senha'}>Atualizar senha</Button>
        </div>
      </form></Reveal>

      <Reveal delay={0.2} className="panel panel-danger row-between" style={{ flexDirection: 'row' }}>
        <div style={{ maxWidth: 520 }}><h2>Excluir conta</h2>
          <p className="card-text">Apaga sua conta e todos os dados permanentemente. Essa ação não pode ser desfeita.</p></div>
        <Button variant="danger" onClick={() => toast('A exclusão de conta será ligada ao backend em breve.')}>Excluir minha conta</Button>
      </Reveal>
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { BadgeCheck, Upload } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { BotaoReenviar } from '../../components/layout/AvisoEmail';
import { PasswordField } from '../../components/ui/PasswordField';
import { Reveal } from '../../components/ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { initials } from '../../lib/format';

/** Recorta o quadrado do meio e reduz para 256×256 em JPEG (fica com uns 15–30 KB). */
async function reduzirFoto(arquivo: File): Promise<string> {
  const img = await createImageBitmap(arquivo).catch(() => { throw new Error('Não foi possível abrir essa imagem.'); });
  const lado = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Seu navegador não conseguiu preparar a foto.');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 256, 256);   // PNG transparente não fica preto no JPEG
  ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
  img.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function Perfil() {
  const { user, setUser, trocarToken, isDemo } = useAuth();
  const toast = useToast();
  const { play } = useSound();
  const [foto, setFoto] = useState<string | null>(user?.foto || null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  const enviarFoto = async (arquivo: File) => {
    if (isDemo) { setFoto(URL.createObjectURL(arquivo)); return; }
    if (arquivo.size > 15 * 1024 * 1024) { toast('Essa imagem é grande demais (máximo 15 MB).', 'error'); return; }
    setEnviandoFoto(true);
    try {
      const { usuario } = await api.usuario.salvarFoto(await reduzirFoto(arquivo));
      setUser(usuario); setFoto(usuario.foto || null); play('submit'); toast('Foto atualizada.', 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Não foi possível enviar a foto.', 'error'); }
    finally { setEnviandoFoto(false); }
  };
  const removerFoto = async () => {
    if (isDemo) { setFoto(null); return; }
    setEnviandoFoto(true);
    try { const { usuario } = await api.usuario.removerFoto(); setUser(usuario); setFoto(null); toast('Foto removida.'); }
    catch (err) { toast(err instanceof Error ? err.message : 'Não foi possível remover a foto.', 'error'); }
    finally { setEnviandoFoto(false); }
  };
  const [dados, setDados] = useState({ nome: user?.nome || '', email: user?.email || '' });
  // Trocar o e-mail pede a senha: quem controla o e-mail controla a conta
  const [prova, setProva] = useState({ senha: '', codigo: '' });
  const trocouEmail = dados.email.trim().toLowerCase() !== (user?.email || '').toLowerCase();
  const [senha, setSenha] = useState({ atual: '', nova: '', conf: '' });
  const [salvando, setSalvando] = useState<'dados' | 'senha' | null>(null);

  const falha = (err: unknown) => { play('error'); toast((err as Error).message, 'error'); };

  const salvarDados = async (e: FormEvent) => {
    e.preventDefault();
    if (isDemo) return toast('Modo demonstração: conecte o backend para salvar.');
    setSalvando('dados');
    try {
      const { usuario } = await api.usuario.atualizar({ nome: dados.nome.trim(), email: dados.email.trim(),
        ...(trocouEmail ? { senha: prova.senha, ...(user?.twoFactorAtivo ? { codigo: prova.codigo } : {}) } : {}) });
      setUser(usuario); setDados({ nome: usuario.nome, email: usuario.email }); setProva({ senha: '', codigo: '' });
      play('submit');
      toast(trocouEmail ? `Dados salvos. Agora abra o link que mandamos para ${usuario.email}.` : 'Dados salvos.', 'success');
    } catch (err) { falha(err); } finally { setSalvando(null); }
  };

  const salvarSenha = async (e: FormEvent) => {
    e.preventDefault();
    if (senha.nova !== senha.conf) return falha(new Error('As senhas não são iguais.'));
    if (isDemo) return toast('Modo demonstração: conecte o backend para salvar.');
    setSalvando('senha');
    try {
      const r = await api.usuario.trocarSenha(senha.atual, senha.nova);
      if (r.token) trocarToken(r.token);   // o token antigo parou de valer em todos os aparelhos, inclusive neste
      setSenha({ atual: '', nova: '', conf: '' }); play('submit'); toast(r.mensagem, 'success');
    } catch (err) { falha(err); } finally { setSalvando(null); }
  };

  return (
    <div className="content narrow">
      <Reveal><h1 className="h1-settings">Minha conta</h1>
        <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Gerencie sua foto, seus dados de acesso e sua senha.</p></Reveal>

      <Reveal className="panel" delay={0.05}><div className="profile-row">
        <span className="avatar avatar-xl" style={foto ? { backgroundImage: `url("${foto}")` } : undefined}>{!foto && initials(user?.nome)}</span>
        <div style={{ flex: '1 1 240px' }}><h2>Foto de perfil</h2><p className="card-text">JPG, PNG ou WebP. A gente recorta no meio e reduz para 256 × 256 px.</p></div>
        <div className="row">
          <label className="btn btn-primary" htmlFor="foto" aria-disabled={enviandoFoto} style={enviandoFoto ? { opacity: 0.6, pointerEvents: 'none' } : undefined}>
            <Upload className="icon" />{enviandoFoto ? 'Enviando…' : 'Enviar nova foto'}</label>
          <input id="foto" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={enviandoFoto} onChange={(e) => {
            const f = e.target.files?.[0]; e.target.value = ''; if (f) enviarFoto(f);
          }} />
          {foto && <Button variant="ghost" disabled={enviandoFoto} onClick={removerFoto}>Remover</Button>}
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
            {trocouEmail ? <span className="field-hint">Vamos mandar um link para o endereço novo. Até abrir o link, ele fica sem confirmar.</span>
              : user?.emailVerificado
              ? <span className="field-ok"><BadgeCheck className="icon icon-sm" />E-mail verificado</span>
              : <span className="field-hint row-wrap">E-mail ainda não confirmado: abra o link que mandamos.
                  {user?.confirmarParaLiberar && ' Os acessos da equipe NeuraField só valem depois disso.'} <BotaoReenviar /></span>}
          </div>
          {trocouEmail && (
            <PasswordField icon={false} label="Sua senha (para trocar o e-mail)" autoComplete="current-password" required value={prova.senha}
              onChange={(e) => setProva((p) => ({ ...p, senha: e.target.value }))} />
          )}
          {trocouEmail && user?.twoFactorAtivo && (
            <div className="field"><label htmlFor="pf-codigo">Código do app autenticador (ou um código de recuperação)</label>
              <input id="pf-codigo" className="input" required autoComplete="one-time-code" maxLength={20} value={prova.codigo}
                onChange={(e) => setProva((p) => ({ ...p, codigo: e.target.value }))} /></div>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" loading={salvando === 'dados'}>Salvar alterações</Button></div>
      </form></Reveal>

      <Reveal delay={0.15}><form className="panel" onSubmit={salvarSenha}>
        <div><h2>Trocar senha</h2><p className="card-text">Use pelo menos 8 caracteres, com letras, números e, de preferência, símbolos.
          Os outros aparelhos conectados saem da conta; você continua aqui.</p></div>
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

      <Reveal delay={0.2}><ExcluirConta /></Reveal>
    </div>
  );
}

/**
 * Exclusão da conta de verdade: senha, código do 2º fator (se ligado) e digitar EXCLUIR.
 * O backend cancela as assinaturas, apaga os dados dos produtos e da conta; pedidos pagos ficam sem nome nem e-mail.
 */
function ExcluirConta() {
  const { user, logout, isDemo } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState({ senha: '', codigo: '', confirmacao: '' });
  const [excluindo, setExcluindo] = useState(false);

  const excluir = async (e: FormEvent) => {
    e.preventDefault();
    if (isDemo) return toast('Modo demonstração: conecte o backend para excluir.');
    setExcluindo(true);
    try {
      const r = await api.usuario.excluirConta({ senha: f.senha, confirmacao: f.confirmacao.trim().toUpperCase(),
        ...(user?.twoFactorAtivo ? { codigo: f.codigo } : {}) });
      logout();
      toast(r.mensagem, 'success');
      navigate('/', { replace: true });
    } catch (err) { toast((err as Error).message, 'error'); } finally { setExcluindo(false); }
  };

  return (
    <div className="panel panel-danger">
      <div className="row-between" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ maxWidth: 560 }}><h2>Excluir conta</h2>
          <p className="card-text">Apaga sua conta e tudo o que você criou nos produtos (conversas, publicações, planilhas e memórias da IA)
            e cancela as assinaturas. Não dá para desfazer. Pagamentos já feitos ficam guardados sem seu nome e e-mail, porque a lei fiscal exige.</p></div>
        {!aberto && <Button variant="danger" onClick={() => setAberto(true)}>Excluir minha conta</Button>}
      </div>
      {aberto && (
        <form onSubmit={excluir} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
          <p className="card-text" style={{ margin: 0 }}>Antes, se quiser, baixe uma cópia dos seus dados em <Link className="link" to="/conta/seguranca">Segurança</Link>.</p>
          <PasswordField icon={false} label="Sua senha" autoComplete="current-password" required value={f.senha}
            onChange={(e) => setF((x) => ({ ...x, senha: e.target.value }))} />
          {user?.twoFactorAtivo && (
            <div className="field"><label htmlFor="ex-codigo">Código do app autenticador (ou um código de recuperação)</label>
              <input id="ex-codigo" className="input" required autoComplete="one-time-code" maxLength={20} value={f.codigo}
                onChange={(e) => setF((x) => ({ ...x, codigo: e.target.value }))} /></div>
          )}
          <div className="field"><label htmlFor="ex-conf">Digite <b>EXCLUIR</b> para confirmar</label>
            <input id="ex-conf" className="input" required autoComplete="off" value={f.confirmacao}
              onChange={(e) => setF((x) => ({ ...x, confirmacao: e.target.value }))} /></div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <Button type="submit" variant="danger" loading={excluindo} disabled={f.confirmacao.trim().toUpperCase() !== 'EXCLUIR'}>
              Excluir minha conta para sempre</Button>
            <Button type="button" variant="ghost" onClick={() => { setAberto(false); setF({ senha: '', codigo: '', confirmacao: '' }); }}>Cancelar</Button>
          </div>
          {excluindo && <p className="card-text" style={{ margin: 0 }}>Isso pode levar até um minuto se os produtos estiverem acordando…</p>}
        </form>
      )}
    </div>
  );
}

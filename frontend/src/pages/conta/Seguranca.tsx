/**
 * Privacidade e segurança: verificação em duas etapas (app autenticador), códigos de recuperação, passkeys,
 * sessões, exportação dos dados, backups e o histórico de acessos. Tudo ligado ao backend.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { Archive, Download, ExternalLink, Fingerprint, History, KeyRound, Lock, LogOut, Smartphone, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { PasswordField } from '../../components/ui/PasswordField';
import { Reveal } from '../../components/ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { bytes, dateTime, salvarArquivo } from '../../lib/format';
import type { Backup, ResumoSeguranca } from '../../lib/neura';

const EVENTOS: Record<string, string> = {
  login: 'Entrou com senha', login_2fa: 'Entrou com senha + código', login_passkey: 'Entrou com passkey',
  login_codigo_recuperacao: 'Entrou com código de recuperação', '2fa_falhou': 'Código de verificação errado',
  '2fa_ligado': 'Verificação em duas etapas ligada', '2fa_desligado': 'Verificação em duas etapas desligada',
  codigos_recuperacao_novos: 'Novos códigos de recuperação', passkey_criada: 'Passkey criada', passkey_removida: 'Passkey removida',
  sair_de_todos: 'Saiu de todos os aparelhos', senha_trocada: 'Senha trocada', dados_exportados: 'Dados exportados',
  backup_criado: 'Backup criado', senha_redefinida: 'Senha criada de novo pelo link do e-mail', email_trocado: 'E-mail da conta trocado',
  cargo_alterado: 'Cargo na equipe alterado', cargo_removido: 'Cargo na equipe removido',
};

function aparelho(agente: string | null) {
  if (!agente) return 'Aparelho desconhecido';
  const so = /Windows/.test(agente) ? 'Windows' : /Android/.test(agente) ? 'Android' : /iPhone|iPad/.test(agente) ? 'iPhone/iPad'
    : /Mac OS/.test(agente) ? 'Mac' : /Linux/.test(agente) ? 'Linux' : 'Outro sistema';
  const nav = /Edg\//.test(agente) ? 'Edge' : /Chrome\//.test(agente) ? 'Chrome' : /Firefox\//.test(agente) ? 'Firefox'
    : /Safari\//.test(agente) ? 'Safari' : 'Navegador';
  return `${nav} · ${so}`;
}

export default function Seguranca() {
  const { user, refresh, trocarToken } = useAuth();
  const toast = useToast();
  const [resumo, setResumo] = useState<ResumoSeguranca | null>(null);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [ocupado, setOcupado] = useState('');
  const [erro, setErro] = useState('');
  const [novaPasskey, setNovaPasskey] = useState<{ senha: string; codigo: string; nome: string } | null>(null);

  const carregar = useCallback(() => {
    setErro('');
    api.seguranca.resumo().then(setResumo).catch((e) => setErro(e.message));
    api.seguranca.backups().then((b) => setBackups(b.itens)).catch(() => {});
  }, []);
  useEffect(carregar, [carregar]);

  const acao = async (nome: string, fn: () => Promise<void>) => {
    setOcupado(nome);
    try { await fn(); } catch (e) {
      const err = e as Error;
      if (err.name !== 'NotAllowedError' && err.name !== 'AbortError') toast(err.message, 'error');
    } finally { setOcupado(''); }
  };

  if (!resumo) return (
    <div className="content narrow">
      <h1 className="h1-settings">Privacidade e segurança</h1>
      {erro ? (
        <div className="notice notice-error" role="alert"><p style={{ flex: 1 }}>Não foi possível carregar esta página. {erro}</p>
          <Button size="sm" variant="ghost" onClick={carregar}>Tentar de novo</Button></div>
      ) : <div className="skeleton" role="status" aria-label="Carregando" style={{ height: 420 }} />}
    </div>
  );

  const criarPasskey = (e: FormEvent) => {
    e.preventDefault();
    if (!novaPasskey) return;
    acao('passkey', async () => {
      const { startRegistration } = await import('@simplewebauthn/browser');
      const { desafioId, opcoes } = await api.seguranca.passkeyOpcoes(novaPasskey.senha, novaPasskey.codigo || undefined);
      const resposta = await startRegistration({ optionsJSON: opcoes });
      await api.seguranca.criarPasskey(desafioId, resposta, novaPasskey.nome.trim() || 'Passkey');
      setNovaPasskey(null);
      toast('Passkey criada. Da próxima vez, entre sem senha.', 'success');
      carregar();
    });
  };

  const pontos = 1 + Number(resumo.twoFactorAtivo) + Number(resumo.passkeys.length > 0) + Number(resumo.codigosRestantes > 0);
  const nivel = ['Baixo', 'Básico', 'Bom', 'Muito bom', 'Excelente'][pontos];

  return (
    <div className="content narrow">
      <Reveal><h1 className="h1-settings">Privacidade e segurança</h1>
        <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Proteja sua conta e tenha sempre uma cópia dos seus dados.</p></Reveal>

      <Reveal className="cta-band" style={{ padding: '24px 28px', justifyContent: 'flex-start' }}>
        <div className="score-ring" style={{ ['--deg' as string]: `${pontos * 90}deg` }}><b>{pontos}/4</b></div>
        <div style={{ flex: '1 1 260px' }}><h2 className="card-title">Proteção: {nivel}</h2>
          <p className="card-text">Senha, verificação em duas etapas, códigos de recuperação guardados e uma passkey: com os quatro,
            mesmo quem descobrir sua senha não entra.</p></div>
      </Reveal>

      <DuasEtapas resumo={resumo} onMudou={() => { carregar(); refresh(); }} />

      <Reveal className="panel">
        <div className="row-between"><h2><Fingerprint className="icon" /> Passkeys</h2>
          {!novaPasskey && <Button size="sm" onClick={() => setNovaPasskey({ senha: '', codigo: '', nome: aparelho(navigator.userAgent) })}>
            Criar passkey</Button>}</div>
        <p className="card-text">Entre com a digital, o rosto ou o PIN do aparelho, sem digitar senha. A chave fica só no seu aparelho
          ou no seu gerenciador de senhas; a NeuraField guarda apenas a parte pública.</p>
        {novaPasskey && (
          <form onSubmit={criarPasskey} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <PasswordField icon={false} label="Sua senha" autoComplete="current-password" required value={novaPasskey.senha}
              onChange={(e) => setNovaPasskey((n) => n && { ...n, senha: e.target.value })} />
            {resumo.twoFactorAtivo && (
              <div className="field"><label htmlFor="pk-codigo">Código do app autenticador (ou um código de recuperação)</label>
                <input id="pk-codigo" className="input" required autoComplete="one-time-code" maxLength={20} value={novaPasskey.codigo}
                  onChange={(e) => setNovaPasskey((n) => n && { ...n, codigo: e.target.value })} /></div>
            )}
            <div className="field"><label htmlFor="pk-nome">Nome da passkey (ex.: Celular, Notebook)</label>
              <input id="pk-nome" className="input" maxLength={60} value={novaPasskey.nome}
                onChange={(e) => setNovaPasskey((n) => n && { ...n, nome: e.target.value })} /></div>
            <div className="row" style={{ gap: 8 }}>
              <Button type="submit" loading={ocupado === 'passkey'}>Continuar</Button>
              <Button variant="ghost" onClick={() => setNovaPasskey(null)}>Cancelar</Button>
            </div>
          </form>
        )}
        {resumo.passkeys.length === 0 ? <p className="muted">Nenhuma passkey ainda.</p> : (
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {resumo.passkeys.map((p) => (
              <li key={p.id} className="list-row"><KeyRound className="icon" />
                <div style={{ flex: '1 1 200px' }}><strong>{p.nome}</strong>
                  <div className="card-text" style={{ fontSize: 12.5 }}>Criada em {dateTime(p.criadaEm)}
                    {p.ultimoUso ? ` · último uso ${dateTime(p.ultimoUso)}` : ' · ainda não usada'}</div></div>
                <Button variant="ghost" size="sm" aria-label={`Remover ${p.nome}`} onClick={() => acao('rm' + p.id, async () => {
                  if (!window.confirm(`Remover a passkey "${p.nome}"?`)) return;
                  await api.seguranca.removerPasskey(p.id); carregar();
                })}><Trash2 className="icon icon-sm" /></Button>
              </li>
            ))}
          </ul>
        )}
      </Reveal>

      <Reveal className="panel">
        <div className="row-between"><h2><LogOut className="icon" /> Sessões</h2>
          <Button variant="danger" size="sm" loading={ocupado === 'sair'} onClick={() => acao('sair', async () => {
            if (!window.confirm('Desconectar todos os outros aparelhos? Você continua conectado aqui.')) return;
            const r = await api.seguranca.sairDeTodos();
            trocarToken(r.token);
            toast('Os outros aparelhos foram desconectados.', 'success');
            carregar();
          })}>Sair de todos os outros aparelhos</Button></div>
        <p className="card-text">Use se perdeu um aparelho ou entrou num computador que não é seu. Trocar a senha também
          desconecta os outros aparelhos.</p>
      </Reveal>

      <Reveal className="panel">
        <div className="row-between"><h2><Archive className="icon" /> Backups e seus dados</h2>
          <div className="row" style={{ gap: 8 }}>
            <Button variant="ghost" size="sm" loading={ocupado === 'exportar'} onClick={() => acao('exportar', async () => {
              const { blob, nome } = await api.seguranca.exportar(); salvarArquivo(blob, nome);
              if (nome.includes('sem-produtos')) toast('Baixamos os dados da conta, mas não conseguimos buscar os dos produtos. Tente de novo em alguns minutos.', 'error');
            })}><Download className="icon icon-sm" /> Baixar meus dados</Button>
            <Button size="sm" loading={ocupado === 'backup'} onClick={() => acao('backup', async () => {
              const b = await api.seguranca.criarBackup();
              if (b.parcial) toast('Backup feito só com os dados da conta: os dos produtos não responderam. Tente de novo em alguns minutos.', 'error');
              else toast('Backup feito.', 'success');
              carregar();
            })}>Fazer backup agora</Button>
          </div></div>
        <p className="card-text">O backup guarda sua conta, pedidos, configurações e o que está na NeuraFlow: prompts, memórias da Neura e
          planilhas (na versão atual, até 2 MB no total; as maiores ficam só na NeuraSheet). {user?.nivel ? `Com seu plano, fazemos um backup automático por dia e guardamos por ${resumo.backupDias} dias.`
            : `Backups ficam guardados por ${resumo.backupDias} dias.`} Cada planilha também guarda as versões anteriores a cada mudança.</p>
        {backups.length > 0 && (
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {backups.map((b) => (
              <li key={b.id} className="list-row"><Archive className="icon" />
                <div style={{ flex: '1 1 200px' }}><strong>{dateTime(b.criadoEm)}</strong>
                  <div className="card-text" style={{ fontSize: 12.5 }}>{b.origem === 'automatico' ? 'Automático' : 'Manual'} · {bytes(b.tamanho)}
                    {b.parcial && <> <span className="tag tag-warn">Só a conta, sem os dados dos produtos</span></>}</div></div>
                <Button variant="ghost" size="sm" aria-label="Baixar backup" onClick={() => acao('b' + b.id, async () => {
                  const { blob, nome } = await api.seguranca.baixarBackup(b.id); salvarArquivo(blob, nome);
                })}><Download className="icon icon-sm" /></Button>
                <Button variant="ghost" size="sm" aria-label="Apagar backup" onClick={() => acao('d' + b.id, async () => {
                  if (!window.confirm('Apagar este backup?')) return;
                  await api.seguranca.apagarBackup(b.id); carregar();
                })}><Trash2 className="icon icon-sm" /></Button>
              </li>
            ))}
          </ul>
        )}
      </Reveal>

      <Reveal className="panel">
        <h2><History className="icon" /> Atividade recente</h2>
        {resumo.eventos.length === 0 ? <p className="muted">Nada registrado ainda.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>O quê</th><th>Quando</th><th>Aparelho</th></tr></thead>
            <tbody>{resumo.eventos.map((e, i) => (
              <tr key={i} className={e.tipo === '2fa_falhou' ? 'muted' : undefined}>
                <td>{EVENTOS[e.tipo] || e.tipo}</td><td>{dateTime(e.em)}</td><td>{aparelho(e.agente)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Reveal>
    </div>
  );
}

/** Apps autenticadores gratuitos, com o link oficial de cada loja. */
const AUTENTICADORES: { nome: string; nota: string; links: [string, string][] }[] = [
  { nome: 'Google Authenticator', nota: 'O mais conhecido. Faz cópia dos códigos na sua conta Google.', links: [
    ['Android', 'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2'],
    ['iPhone', 'https://apps.apple.com/app/google-authenticator/id388497605']] },
  { nome: 'Microsoft Authenticator', nota: 'Bom se você já usa conta Microsoft. Tem backup na nuvem.', links: [
    ['Android e iPhone', 'https://www.microsoft.com/security/mobile-authenticator-app']] },
  { nome: '2FAS', nota: 'Grátis, código aberto e sem precisar criar conta.', links: [['Android e iPhone', 'https://2fas.com/']] },
  { nome: 'Aegis', nota: 'Código aberto, com backup criptografado. Só para Android.', links: [['Android', 'https://getaegis.app/']] },
];

function Autenticadores() {
  return (
    <div className="notice" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
      <p style={{ margin: 0 }}><Smartphone className="icon icon-sm" /> <strong>Ainda não tem um app autenticador?</strong> Baixe um destes
        no celular (todos são grátis) e volte aqui para ler o QR Code.</p>
      <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, margin: 0, padding: 0, listStyle: 'none' }}>
        {AUTENTICADORES.map((a) => (
          <li key={a.nome} className="list-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
            <strong>{a.nome}</strong>
            <span className="card-text" style={{ fontSize: 12.5 }}>{a.nota}</span>
            <span className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              {a.links.map(([rotulo, url]) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="link">
                  {rotulo} <ExternalLink className="icon icon-sm" aria-hidden="true" /></a>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="card-text" style={{ fontSize: 12.5, margin: 0 }}>Dica: se trocar de celular, passe os códigos para o aparelho novo antes
        de apagar o antigo. E guarde os códigos de recuperação que aparecem quando você liga a verificação.</p>
    </div>
  );
}

/** Ligar/desligar o 2FA e gerar códigos de recuperação. */
function DuasEtapas({ resumo, onMudou }: { resumo: ResumoSeguranca; onMudou: () => void }) {
  const toast = useToast();
  const { trocarToken } = useAuth();
  const [config, setConfig] = useState<{ segredo: string; qr: string } | null>(null);
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [modo, setModo] = useState<'' | 'ligar' | 'desligar' | 'novos'>('');
  const [carregando, setCarregando] = useState(false);

  const rodar = async (fn: () => Promise<void>) => {
    setCarregando(true);
    try { await fn(); } catch (e) { toast((e as Error).message, 'error'); } finally { setCarregando(false); }
  };

  const confirmar = (e: FormEvent) => { e.preventDefault(); rodar(async () => {
    const r = await api.seguranca.confirmar2fa(codigo);
    trocarToken(r.token);   // os outros aparelhos saíram; este continua com o token novo
    setCodigos(r.codigos); setConfig(null); setCodigo(''); onMudou();
  }); };

  const enviarModo = (e: FormEvent) => { e.preventDefault(); rodar(async () => {
    if (modo === 'ligar') {
      const r = await api.seguranca.iniciar2fa(senha);
      setConfig({ segredo: r.segredo, qr: await QRCode.toDataURL(r.url, { margin: 1, width: 200 }) });
      setModo(''); setSenha('');
      return;
    }
    if (modo === 'desligar') { await api.seguranca.desligar2fa(senha, codigo); toast('Verificação em duas etapas desligada.'); }
    else { const r = await api.seguranca.novosCodigos(senha); setCodigos(r.codigos); }
    setModo(''); setSenha(''); setCodigo(''); onMudou();
  }); };

  const baixarCodigos = () => salvarArquivo(new Blob([
    `Códigos de recuperação da NeuraField\nCada código vale uma vez. Guarde num lugar seguro.\n\n${codigos!.join('\n')}\n`,
  ], { type: 'text/plain' }), 'neurafield-codigos-de-recuperacao.txt');

  return (
    <Reveal className="panel">
      <div className="row-between">
        <h2><Lock className="icon" /> Verificação em duas etapas{' '}
          <span className={`tag ${resumo.twoFactorAtivo ? 'tag-green' : 'tag-warn'}`}>{resumo.twoFactorAtivo ? 'Ligada' : 'Desligada'}</span></h2>
        {!resumo.twoFactorAtivo && !config && !modo && <Button size="sm" onClick={() => setModo('ligar')}>Ligar</Button>}
        {resumo.twoFactorAtivo && !modo && (
          <div className="row" style={{ gap: 8 }}>
            <Button variant="ghost" size="sm" onClick={() => setModo('novos')}>Novos códigos de recuperação</Button>
            <Button variant="ghost" size="sm" onClick={() => setModo('desligar')}>Desligar</Button>
          </div>
        )}
      </div>
      <p className="card-text">Além da senha, o login pede um código de 6 dígitos do app autenticador (Google Authenticator, Microsoft
        Authenticator, 2FAS...). {resumo.twoFactorAtivo ? `Você tem ${resumo.codigosRestantes} código(s) de recuperação sem usar.`
          : 'É opcional, mas recomendamos: mesmo quem descobrir sua senha não consegue entrar.'}</p>

      {!resumo.twoFactorAtivo && <Autenticadores />}

      {config && (
        <form onSubmit={confirmar} className="tfa-config">
          <img src={config.qr} alt="QR Code para o app autenticador" width={200} height={200} className="tfa-qr" />
          <div className="tfa-passos">
            <ol className="card-text">
              <li>Abra o app autenticador e leia o QR Code.</li>
              <li>Sem câmera? Digite esta chave no app:
                <span className="tfa-chave">
                  <code className="mono">{config.segredo.match(/.{1,4}/g)?.join(' ')}</code>
                  <button type="button" className="link" onClick={() => navigator.clipboard?.writeText(config.segredo)
                    .then(() => toast('Chave copiada.', 'success'), () => {})}>Copiar</button>
                </span>
              </li>
              <li>Digite o código de 6 dígitos que aparecer. Seus outros aparelhos vão precisar entrar de novo.</li>
            </ol>
            <input className="input mono tfa-codigo" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={7}
              required aria-label="Código do app" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <Button type="submit" loading={carregando}>Confirmar e ligar</Button>
              <Button variant="ghost" onClick={() => setConfig(null)}>Cancelar</Button>
            </div>
          </div>
        </form>
      )}

      {modo && (
        <form onSubmit={enviarModo} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <PasswordField icon={false} label="Sua senha" autoComplete="current-password" required value={senha}
            onChange={(e) => setSenha(e.target.value)} />
          {modo === 'desligar' && (
            <input className="input mono" placeholder="Código do app ou de recuperação" required aria-label="Código"
              value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          )}
          <div className="row" style={{ gap: 8 }}>
            <Button type="submit" variant={modo === 'desligar' ? 'danger' : 'primary'} loading={carregando}>
              {modo === 'ligar' ? 'Continuar' : modo === 'desligar' ? 'Desligar' : 'Gerar novos códigos'}</Button>
            <Button variant="ghost" onClick={() => { setModo(''); setSenha(''); setCodigo(''); }}>Cancelar</Button>
          </div>
        </form>
      )}

      {codigos && (
        <div className="notice notice-success" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <p><strong>Guarde estes códigos de recuperação agora.</strong> Eles não aparecem de novo. Se perder o celular, cada código
            entra uma vez no lugar do código do app. Os códigos antigos deixaram de valer.</p>
          <div className="mono" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 6, margin: '10px 0' }}>
            {codigos.map((c) => <span key={c}>{c}</span>)}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Button size="sm" onClick={baixarCodigos}><Download className="icon icon-sm" /> Baixar .txt</Button>
            <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard?.writeText(codigos.join('\n')); toast('Copiados.'); }}>Copiar</Button>
            <Button size="sm" variant="ghost" onClick={() => setCodigos(null)}>Já guardei</Button>
          </div>
        </div>
      )}
    </Reveal>
  );
}

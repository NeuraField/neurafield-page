/**
 * NeuraWave: as escolhas que o TikTok exige na tela de postar (Content Posting API, Direct Post).
 *
 * Regras do TikTok seguidas aqui: mostrar a conta que vai postar; quem pode ver sem opção marcada de
 * início, só com as opções que a conta permite; comentários, dueto e costura desmarcados de início e
 * travados se a conta desligou; divulgação de conteúdo comercial (Sua marca / Conteúdo de marca);
 * conteúdo de marca não pode ser "Só eu"; e o aviso de concordância com as políticas do TikTok.
 */
import type { CriadorTikTok, OpcoesTikTok, PrivacidadeTikTok } from '../../lib/neuraflow';
import { Switch } from '../ui/Switch';

export const OPCOES_TIKTOK_INICIAIS: OpcoesTikTok = {
  privacidade: '', comentarios: false, dueto: false, costura: false, divulgar: false, marca_propria: false, patrocinado: false,
};

const PRIVACIDADE: Record<PrivacidadeTikTok, string> = {
  PUBLIC_TO_EVERYONE: 'Todo mundo',
  MUTUAL_FOLLOW_FRIENDS: 'Amigos (quem você segue e segue você de volta)',
  FOLLOWER_OF_CREATOR: 'Seguidores',
  SELF_ONLY: 'Só eu',
};

/** Faltou algo para poder agendar? Devolve o motivo (ou null se está tudo certo). */
export function faltaNoTikTok(o: OpcoesTikTok): string | null {
  if (!o.privacidade) return 'Escolha quem pode ver o vídeo.';
  if (o.divulgar && !o.marca_propria && !o.patrocinado) return 'Na divulgação comercial, marque “Sua marca”, “Conteúdo de marca” ou os dois.';
  if (o.patrocinado && o.privacidade === 'SELF_ONLY') return 'Conteúdo de marca não pode ficar como “Só eu”.';
  return null;
}

export function OpcoesTikTokForm({ criador, erro, valor, onChange }: {
  criador: CriadorTikTok | null; erro: string; valor: OpcoesTikTok; onChange: (o: OpcoesTikTok) => void;
}) {
  if (erro) return <div className="notice notice-error"><p>{erro}</p></div>;
  if (!criador) return <div className="skeleton" style={{ height: 220 }} />;
  const muda = (p: Partial<OpcoesTikTok>) => onChange({ ...valor, ...p });
  const interacoes: [keyof OpcoesTikTok, string, boolean][] = [
    ['comentarios', 'Comentários', criador.comentarios_desligados],
    ['dueto', 'Dueto', criador.dueto_desligado],
    ['costura', 'Costura (Stitch)', criador.costura_desligada],
  ];
  const rotulo = valor.patrocinado ? '“Parceria paga”' : valor.marca_propria ? '“Conteúdo promocional”' : null;

  return (
    <fieldset className="panel" style={{ display: 'grid', gap: 14, padding: 16 }}>
      <legend style={{ fontWeight: 600, padding: '0 6px' }}>Opções do TikTok</legend>

      <div className="row" style={{ gap: 10 }}>
        {criador.foto
          ? <img src={criador.foto} alt="" width={32} height={32} style={{ borderRadius: '50%' }} />
          : <span className="avatar" style={{ width: 32, height: 32 }}>{criador.apelido.slice(0, 1)}</span>}
        <span className="card-text" style={{ fontSize: 14 }}>Postando como <strong>{criador.apelido}</strong>{criador.usuario && ` (@${criador.usuario})`}</span>
      </div>

      <div className="field"><label htmlFor="tt-priv">Quem pode ver este vídeo</label>
        <select id="tt-priv" className="input" required value={valor.privacidade}
          onChange={(e) => muda({ privacidade: e.target.value as PrivacidadeTikTok })}>
          <option value="" disabled>Escolha uma opção…</option>
          {criador.privacidades.map((p) => (
            <option key={p} value={p} disabled={p === 'SELF_ONLY' && valor.patrocinado}>
              {PRIVACIDADE[p] || p}{p === 'SELF_ONLY' && valor.patrocinado ? ' (indisponível para conteúdo de marca)' : ''}
            </option>
          ))}
        </select></div>

      <div className="field"><span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)' }}>Permitir que as pessoas usem</span>
        <div className="row" style={{ gap: 18 }}>
          {interacoes.map(([k, nome, desligado]) => (
            <label key={k} className="check-row" title={desligado ? 'Desligado nas configurações da sua conta do TikTok' : undefined}
              style={desligado ? { opacity: 0.5 } : undefined}>
              <input type="checkbox" disabled={desligado} checked={Boolean(valor[k]) && !desligado} onChange={(e) => muda({ [k]: e.target.checked })} />
              <span>{nome}</span>
            </label>
          ))}
        </div>
        {interacoes.some(([, , d]) => d) && <span className="field-hint">O que aparece apagado está desligado nas configurações da sua conta do TikTok.</span>}
      </div>

      <div className="field">
        <div className="row-between" style={{ gap: 12 }}>
          <div><strong style={{ fontSize: 14 }}>Divulgação de conteúdo comercial</strong>
            <div className="field-hint">Ligue se este vídeo promove uma marca, um produto ou um serviço.</div></div>
          <Switch label="Divulgação de conteúdo comercial" checked={valor.divulgar}
            onChange={(v) => muda({ divulgar: v, ...(v ? {} : { marca_propria: false, patrocinado: false }) })} />
        </div>
        {valor.divulgar && (
          <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
            <label className="check-row" style={{ alignItems: 'flex-start' }}>
              <input type="checkbox" checked={valor.marca_propria} onChange={(e) => muda({ marca_propria: e.target.checked })} />
              <span><strong>Sua marca</strong> — você está promovendo você mesmo ou o seu negócio.</span>
            </label>
            <label className="check-row" style={{ alignItems: 'flex-start' }}
              title={valor.privacidade === 'SELF_ONLY' ? 'Conteúdo de marca não pode ser “Só eu”' : undefined}>
              <input type="checkbox" checked={valor.patrocinado} disabled={valor.privacidade === 'SELF_ONLY'}
                onChange={(e) => muda({ patrocinado: e.target.checked })} />
              <span><strong>Conteúdo de marca</strong> — você está promovendo outra marca ou um parceiro (ex.: recebeu para postar).</span>
            </label>
            {rotulo
              ? <span className="field-hint">O vídeo vai aparecer no TikTok com o rótulo {rotulo}.</span>
              : <span className="field-hint" style={{ color: 'var(--danger)' }}>Marque pelo menos uma das opções acima.</span>}
          </div>
        )}
      </div>

      <p className="field-hint" style={{ margin: 0 }}>
        Ao publicar, você concorda com a{' '}
        <a className="link" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Confirmação de Uso de Música</a>
        {valor.patrocinado && <> e a <a className="link" href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Política de Conteúdo de Marca</a></>}
        {' '}do TikTok.
      </p>
    </fieldset>
  );
}

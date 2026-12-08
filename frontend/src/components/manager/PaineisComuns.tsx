/**
 * Abas que todo produto tem no NeuraManager: Métricas, Personalizar e Acessibilidade.
 * A configuração fica no backend do site (PATCH /manager/produtos/:slug/config), por produto e por usuário.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button } from '../ui/Button';
import { ChipGroup } from '../ui/ChipGroup';
import { Switch } from '../ui/Switch';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { infoProduto, type MetricasProduto, type ProdutoNeura } from '../../lib/neuraflow';
import type { Ativacao, ConfigProduto, ProdutoSettings, RedeGerenciada } from '../../lib/types';

// ─── Métricas ────────────────────────────────────────────────

const ROTULOS: Record<string, string> = {
  conversas: 'Conversas', mensagens_recebidas: 'Mensagens recebidas', respostas: 'Respostas enviadas',
  transferidas_para_humano: 'Passadas para você', resolvidas_pela_ia_pct: 'Resolvidas sem você',
  analises: 'Análises', relatorios: 'Relatórios em Excel', com_ia: 'Com análise da IA',
  planos_gerados: 'Planos de posts', posts_agendados: 'Agendados', posts_publicados: 'Publicados', posts_com_erro: 'Com erro',
  visualizacoes: 'Visualizações', curtidas: 'Curtidas', comentarios: 'Comentários', compartilhamentos: 'Compartilhamentos', salvos: 'Salvos',
};
const CANAIS: Record<string, string> = { site: 'Teste no site', telegram: 'Telegram', whatsapp: 'WhatsApp', instagram: 'Instagram', tiktok: 'TikTok' };
const numero = new Intl.NumberFormat('pt-BR');
const diaCurto = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

export function PainelMetricas({ slug, diasPadrao = 30, descrever }: { slug: ProdutoNeura; diasPadrao?: number; descrever?: boolean }) {
  const [dias, setDias] = useState(String(diasPadrao) as '7' | '30' | '90');
  const [m, setM] = useState<MetricasProduto | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    setM(null); setErro('');
    api.neuraflow.metricas(slug, Number(dias)).then(setM).catch((e) => setErro((e as Error).message));
  }, [slug, dias]);

  const resumo = useMemo(() => {
    if (!m) return '';
    const total = m.serie.reduce((s, p) => s + p.total, 0);
    const pico = m.serie.reduce((a, b) => (b.total > a.total ? b : a), m.serie[0]);
    return `${m.serie_rotulo} nos últimos ${m.dias} dias: ${numero.format(total)} no total` +
      (pico?.total ? `; o dia com mais foi ${diaCurto.format(new Date(pico.dia + 'T12:00'))}, com ${pico.total}.` : '.');
  }, [m]);

  return (
    <section className="panel">
      <div className="row-between">
        <h2>Métricas</h2>
        <ChipGroup segmented label="Período" value={dias} onChange={setDias}
          options={[{ value: '7', label: '7 dias' }, { value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }]} />
      </div>
      {erro && <div className="notice notice-error"><p>{erro}</p></div>}
      {!m && !erro && <div className="skeleton" style={{ height: 220 }} />}
      {m && (
        <>
          <div className="kpis">
            {Object.entries(m.totais).map(([k, v]) => (
              <div key={k} className="kpi">
                <b>{v === null ? '—' : k.endsWith('_pct') ? `${v}%` : numero.format(v)}</b>
                <span>{ROTULOS[k] || k}</span>
              </div>
            ))}
          </div>

          <figure className="chart">
            <figcaption className="field-hint">{m.serie_rotulo} por dia</figcaption>
            <Barras serie={m.serie} resumo={resumo} />
          </figure>
          {descrever ? <p className="card-text">{resumo}</p> : <p className="sr-only">{resumo}</p>}
          {descrever && (
            <details><summary className="link">Ver os números de cada dia</summary>
              <table className="table-simple"><thead><tr><th>Dia</th><th>{m.serie_rotulo}</th></tr></thead>
                <tbody>{m.serie.filter((p) => p.total).map((p) => <tr key={p.dia}><td>{diaCurto.format(new Date(p.dia + 'T12:00'))}</td><td>{p.total}</td></tr>)}</tbody>
              </table></details>
          )}

          {Object.keys(m.por_canal).length > 0 && (
            <div className="por-canal">
              {Object.entries(m.por_canal).map(([c, n]) => <span key={c} className="tag tag-muted">{CANAIS[c] || c}: {n}</span>)}
            </div>
          )}
          {Object.values(m.totais).every((v) => !v) && (
            <p className="card-text">Ainda não há uso neste período. Os números aparecem aqui conforme você usa o produto.</p>
          )}
        </>
      )}
    </section>
  );
}

/** Gráfico de barras simples (sem biblioteca). */
function Barras({ serie, resumo }: { serie: { dia: string; total: number }[]; resumo: string }) {
  const max = Math.max(1, ...serie.map((p) => p.total));
  return (
    <div className="bars" role="img" aria-label={resumo}>
      {serie.map((p) => (
        <span key={p.dia} className="bar" style={{ height: `${Math.max(2, (p.total / max) * 100)}%` }}
          title={`${diaCurto.format(new Date(p.dia + 'T12:00'))}: ${p.total}`} data-vazio={p.total === 0 || undefined} />
      ))}
    </div>
  );
}

// ─── Personalizar ────────────────────────────────────────────

const CORES = ['#7aa7c7', '#8fb39a', '#c4a27a', '#b591c2', '#c98f8f', '#8e9bb5'];

export function PainelPersonalizar({ slug, settings, onSalvo }:
  { slug: ProdutoNeura; settings: ProdutoSettings; onSalvo: (s: ProdutoSettings) => void }) {
  const toast = useToast();
  const info = infoProduto(slug)!;
  const [pers, setPers] = useState<NonNullable<ConfigProduto['personalizacao']>>(settings.config.personalizacao || {});
  const [notif, setNotif] = useState<NonNullable<ConfigProduto['notificacoes']>>(
    { email: true, resumoSemanal: false, alertas: true, ...settings.config.notificacoes });
  const [conta, setConta] = useState<Ativacao>(settings.ativacao || { usuario: '', email: '', redes: info.redes.map((r) => r.id) });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(''); setSalvando(true);
    try {
      const temConta = info.redes.length > 0 && conta.usuario.trim();
      const s = await api.manager.salvarConfig(slug, {
        config: { personalizacao: pers, notificacoes: notif },
        ...(temConta ? { ativacao: conta } : {}),
      });
      onSalvo(s);
      toast('Preferências salvas.', 'success');
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não foi possível salvar.');
    } finally { setSalvando(false); }
  }

  const alternarRede = (r: RedeGerenciada) =>
    setConta((c) => ({ ...c, redes: c.redes.includes(r) ? c.redes.filter((x) => x !== r) : [...c.redes, r] }));

  return (
    <form className="panel" onSubmit={salvar}>
      <h2>Personalizar</h2>
      {erro && <div className="notice notice-error"><p>{erro}</p></div>}

      <div className="form-grid">
        <div className="field"><label htmlFor="apelido">Nome que aparece no topo</label>
          <input id="apelido" className="input" maxLength={60} placeholder={`Ex.: ${info.nome} da loja`}
            value={pers.apelido || ''} onChange={(e) => setPers((p) => ({ ...p, apelido: e.target.value }))} /></div>
        <div className="field"><span className="field-label">Período padrão das métricas</span>
          <ChipGroup segmented label="Período padrão" value={String(pers.periodoMetricas || 30) as '7' | '30' | '90'}
            onChange={(v) => setPers((p) => ({ ...p, periodoMetricas: Number(v) as 7 | 30 | 90 }))}
            options={[{ value: '7', label: '7 dias' }, { value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }]} /></div>
      </div>

      <div className="field"><span className="field-label">Cor do produto</span>
        <div className="swatches" role="radiogroup" aria-label="Cor do produto">
          <button type="button" role="radio" aria-checked={!pers.cor} className="swatch swatch-padrao" title="Padrão"
            onClick={() => setPers((p) => ({ ...p, cor: undefined }))}>{!pers.cor && <Check className="icon icon-sm" />}</button>
          {CORES.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={pers.cor === c} aria-label={`Cor ${c}`} className="swatch"
              style={{ background: c }} onClick={() => setPers((p) => ({ ...p, cor: c }))}>
              {pers.cor === c && <Check className="icon icon-sm" />}</button>
          ))}
        </div></div>

      <div className="field"><span className="field-label">Espaçamento</span>
        <ChipGroup segmented label="Espaçamento" value={pers.densidade || 'confortavel'}
          onChange={(v) => setPers((p) => ({ ...p, densidade: v }))}
          options={[{ value: 'confortavel', label: 'Confortável' }, { value: 'compacta', label: 'Compacto' }]} /></div>

      <div>
        <h3 className="sub-title">Avisos</h3>
        {([
          ['email', 'Avisos por e-mail', 'Quando algo precisa da sua atenção'],
          ['resumoSemanal', 'Resumo semanal', 'Os números da semana, toda segunda-feira'],
          ['alertas', 'Alertas de limite', 'Quando a IA do mês estiver perto de acabar'],
        ] as const).map(([k, t, d]) => (
          <div key={k} className="setting-row"><div className="txt"><strong>{t}</strong><span>{d}</span></div>
            <Switch label={t} checked={Boolean(notif[k])} onChange={(v) => setNotif((n) => ({ ...n, [k]: v }))} /></div>
        ))}
      </div>

      {info.redes.length > 0 && (
        <fieldset className="checkout-conta">
          <legend>Conta que o {info.nome} cuida</legend>
          <div className="form-grid">
            <div className="field"><label htmlFor="pc-usuario">Nome de usuário</label>
              <input id="pc-usuario" className="input" maxLength={60} value={conta.usuario}
                onChange={(e) => setConta((c) => ({ ...c, usuario: e.target.value }))} /></div>
            <div className="field"><label htmlFor="pc-email">E-mail dessa conta</label>
              <input id="pc-email" className="input" type="email" maxLength={254} value={conta.email}
                onChange={(e) => setConta((c) => ({ ...c, email: e.target.value }))} /></div>
          </div>
          <div className="chips" role="group" aria-label="Redes">
            {info.redes.map((r) => (
              <button key={r.id} type="button" className="chip" aria-pressed={conta.redes.includes(r.id)} onClick={() => alternarRede(r.id)}>
                {conta.redes.includes(r.id) && <Check className="icon icon-sm" />}{r.nome}</button>
            ))}
          </div>
        </fieldset>
      )}

      <div><Button type="submit" loading={salvando}>Salvar</Button></div>
    </form>
  );
}

// ─── Acessibilidade ──────────────────────────────────────────

export function PainelAcessibilidade({ slug, settings, onSalvo }:
  { slug: ProdutoNeura; settings: ProdutoSettings; onSalvo: (s: ProdutoSettings) => void }) {
  const toast = useToast();
  const a = settings.config.acessibilidade || {};

  async function mudar(k: keyof NonNullable<ConfigProduto['acessibilidade']>, v: boolean) {
    const nova = { ...a, [k]: v };
    onSalvo({ ...settings, config: { ...settings.config, acessibilidade: nova } });   // aplica na hora
    try {
      onSalvo(await api.manager.salvarConfig(slug, { config: { acessibilidade: nova } }));
    } catch (e) {
      onSalvo(settings);
      toast((e as Error).message, 'error');
    }
  }

  return (
    <section className="panel">
      <h2>Acessibilidade</h2>
      <p className="card-text">Vale só para este produto e fica salvo na sua conta. As opções gerais do site
        (tema, fonte, sons) ficam em <Link className="link" to="/conta/acessibilidade">Acessibilidade da conta</Link>.</p>
      {([
        ['textoMaior', 'Texto maior', 'Aumenta o tamanho de tudo nesta página'],
        ['altoContraste', 'Mais contraste', 'Textos e bordas mais fortes'],
        ['leituraSimples', 'Leitura facilitada', 'Fonte mais legível e linhas mais espaçadas'],
        ['reduzirAnimacoes', 'Sem animações', 'Nada se mexe nesta página'],
        ['descreverGraficos', 'Descrever gráficos', 'Mostra em texto o que cada gráfico diz, com os números de cada dia'],
      ] as const).map(([k, t, d]) => (
        <div key={k} className="setting-row"><div className="txt"><strong>{t}</strong><span>{d}</span></div>
          <Switch label={t} checked={Boolean(a[k])} onChange={(v) => mudar(k, v)} /></div>
      ))}
    </section>
  );
}

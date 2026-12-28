/**
 * Moldura das páginas dos produtos NeuraFlow no NeuraManager:
 * cabeçalho, aviso de modo demonstração da IA, conta gerenciada, abas e bloqueio para quem não comprou.
 *
 * Todo produto ganha as abas Métricas, Personalizar e Acessibilidade (PaineisComuns.tsx).
 * A personalização (nome, cor, espaçamento) e a acessibilidade (texto maior, contraste, leitura
 * facilitada, sem animações) são aplicadas a toda a página do produto.
 */
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Lock } from 'lucide-react';
import { Button } from '../ui/Button';
import { PageHeader } from '../ui/PageHeader';
import { PainelAcessibilidade, PainelMetricas, PainelPersonalizar } from './PaineisComuns';
import { PainelNeura } from './PainelNeura';
import { AcoesEncerrado, acessoEncerrado, tituloEncerrado } from './AcessoEncerrado';
import { ManagerNav } from './ManagerNav';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import type { ProdutoNeura, UsoIA } from '../../lib/neuraflow';
import type { ProdutoSettings } from '../../lib/types';

const COMUNS = [
  { id: 'neura', label: 'Prompt e memória' },
  { id: 'metricas', label: 'Métricas' },
  { id: 'personalizar', label: 'Personalizar' },
  { id: 'acessibilidade', label: 'Acessibilidade' },
] as const;
type Comum = (typeof COMUNS)[number]['id'];

interface Props<A extends string> {
  slug: ProdutoNeura;
  nome: string;
  subtitulo: string;
  abas: readonly { id: A; label: string }[];
  aba: A;
  onAba: (a: A) => void;
  children: ReactNode;
}

export function ProdutoPage<A extends string>({ slug, nome, subtitulo, abas, aba, onAba, children }: Props<A>) {
  const { user, isDemo } = useAuth();
  const [ia, setIa] = useState<'conectada' | 'demonstracao' | 'fora' | null>(null);
  const [uso, setUso] = useState<UsoIA | null>(null);
  const [settings, setSettings] = useState<ProdutoSettings | null>(null);
  const [erroSettings, setErroSettings] = useState(false);
  const [comum, setComum] = useState<Comum | null>(null);
  const liberado = Boolean(user?.produtos.includes(slug)) && !isDemo;

  // Um aviso aponta para uma aba do produto (?aba=...): sai de Métricas, Personalizar etc. para ela aparecer
  const { key, search } = useLocation();
  useEffect(() => { if (search) setComum(null); }, [key, search]);

  const lerSettings = useCallback(() => {
    setErroSettings(false);
    api.manager.config(slug).then(setSettings).catch(() => setErroSettings(true));
  }, [slug]);
  useEffect(() => {
    if (!liberado) return;
    api.neuraflow.status().then((s) => setIa(s.ia)).catch(() => setIa('fora'));
    api.neuraflow.uso().then(setUso).catch(() => {});
    lerSettings();
  }, [liberado, lerSettings]);

  const [titulo, destaque] = [nome.slice(0, 5), nome.slice(5)];

  if (!liberado) {
    return (
      <>
        <PageHeader eyebrow="NeuraManager" title={titulo} highlight={destaque} subtitle={subtitulo} />
        <div className="content narrow">
          <div className="panel" style={{ alignItems: 'center', textAlign: 'center' }}>
            <Lock className="icon icon-lg" />
            {!isDemo && acessoEncerrado(user) ? <><h2>{tituloEncerrado(user)}</h2><AcoesEncerrado /></> : (
              <>
                <h2>{nome} ainda não está liberado na sua conta</h2>
                <p className="card-text">Assim que a compra for confirmada, você configura tudo por aqui.</p>
                <Button to={`/checkout?produto=${slug}`}>Assinar o {nome}</Button>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  const cfg = settings?.config || {};
  const pers = cfg.personalizacao || {};
  const acess = cfg.acessibilidade || {};
  const classes = ['produto-page',
    acess.textoMaior && 'pp-texto-maior', acess.altoContraste && 'pp-contraste', acess.leituraSimples && 'pp-leitura',
    acess.reduzirAnimacoes && 'pp-sem-animacao', pers.densidade === 'compacta' && 'pp-compacto'].filter(Boolean).join(' ');
  const estilo = pers.cor ? ({ '--accent': pers.cor, '--accent-ink': '#10141a' } as CSSProperties) : undefined;

  // Um formulário vazio no lugar do que não carregou apagaria, ao salvar, o que a pessoa já tinha escolhido
  const semSettings = erroSettings
    ? <div className="empty" role="alert"><p>Não conseguimos carregar as suas preferências. O que você já salvou continua guardado.</p>
        <Button onClick={lerSettings}>Tentar de novo</Button></div>
    : <div className="skeleton" style={{ height: 300 }} />;

  const tab = (id: string, label: string, ativo: boolean, onClick: () => void) => (
    <button key={id} type="button" role="tab" className="tab" aria-selected={ativo} onClick={onClick}>{label}</button>
  );

  return (
    <MotionConfig reducedMotion={acess.reduzirAnimacoes ? 'always' : 'user'}>
      <div className={classes} style={estilo}>
        <PageHeader eyebrow={pers.apelido ? `NeuraManager · ${pers.apelido}` : 'NeuraManager'} title={titulo} highlight={destaque}
          subtitle={subtitulo} />
        <div className="content">
          <ManagerNav />
          {ia === 'demonstracao' && (
            <div className="notice notice-warn"><p>
              <strong>Modo demonstração.</strong> A IA ainda não está ligada no servidor: as respostas são de exemplo.
            </p></div>
          )}
          {ia === 'fora' && (
            <div className="notice notice-error"><p>Os produtos NeuraFlow estão fora do ar no momento. Tente em instantes.</p></div>
          )}

          {uso && <BarraUso uso={uso.produtos?.[slug] ? { ...uso, ...uso.produtos[slug] } : uso} nome={nome} />}

          <div className="tabs" role="tablist" aria-label={`Seções do ${nome}`}>
            {abas.map((a) => tab(a.id, a.label, comum === null && aba === a.id, () => { setComum(null); onAba(a.id); }))}
            <span className="tabs-sep" aria-hidden />
            {COMUNS.map((c) => tab(c.id, c.label, comum === c.id, () => setComum(c.id)))}
          </div>

          {comum === null && children}
          {comum === 'neura' && <PainelNeura escopo={slug} />}
          {comum === 'metricas' && (
            <PainelMetricas key={pers.periodoMetricas} slug={slug} diasPadrao={pers.periodoMetricas || 30} descrever={acess.descreverGraficos} />
          )}
          {comum === 'personalizar' && (settings
            ? <PainelPersonalizar slug={slug} settings={settings} onSalvo={setSettings} /> : semSettings)}
          {comum === 'acessibilidade' && (settings
            ? <PainelAcessibilidade slug={slug} settings={settings} onSalvo={setSettings} /> : semSettings)}
        </div>
      </div>
    </MotionConfig>
  );
}

/** Quanto da cota de IA do mês o cliente já usou. A cota é só dele: não afeta os outros clientes. */
function BarraUso({ uso, nome }: { uso: UsoIA; nome: string }) {
  if (uso.ilimitado) {
    return <p className="card-text" style={{ fontSize: 13, margin: 0 }}>IA sem limite nesta conta · {uso.chamadas} usos este mês</p>;
  }
  const p = uso.percentual ?? 0;
  const cor = p >= 90 ? 'var(--danger)' : p >= 70 ? 'var(--warning)' : 'var(--accent)';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div className="row-between" style={{ fontSize: 13 }}>
        <span><strong>IA do {nome} este mês:</strong> {Math.round(p)}% usado{uso.limite != null && ` (${Math.round(uso.usado).toLocaleString('pt-BR')} de ${uso.limite.toLocaleString('pt-BR')} créditos)`}</span>
        <span className="card-text">renova em {uso.renova_em}</span>
      </div>
      <div role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label="Uso da IA no mês"
        style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
        <div style={{ width: `${p}%`, height: '100%', background: cor }} />
      </div>
      {p >= 100 && (
        <div className="notice notice-warn"><p>A IA do {nome} acabou este mês. O resto continua funcionando; para mais IA agora,
          mude para o Core em <Link className="link" to="/planos">Planos</Link>.</p></div>
      )}
    </div>
  );
}

/** Tag colorida do tipo de conta conectada. */
export function TagCanal({ tipo }: { tipo: string }) {
  const nomes: Record<string, string> = { telegram: 'Telegram', whatsapp: 'WhatsApp', instagram: 'Instagram', tiktok: 'TikTok' };
  return <span className="tag tag-cyan">{nomes[tipo] || tipo}</span>;
}

/** Canal a mais para o plano de hoje: continua guardado, mas não funciona. */
export function ForaDoPlano() {
  return (
    <div style={{ marginTop: 6 }}><span className="tag tag-warn">Fora do plano</span>
      <p className="card-text" style={{ fontSize: 13, marginTop: 4 }}>Seu plano atual não inclui este canal. Desconecte outro
        ou <Link className="link" to="/planos">mude de plano</Link>.</p></div>
  );
}

/** Aviso de formulário aberto com o que a pessoa escreveu antes e ainda não salvou. */
export function AvisoRascunho({ onDescartar, children }: { onDescartar: () => void; children?: ReactNode }) {
  return (
    <div className="notice notice-warn" role="status"><div>
      <p><strong>Você tem mudanças não salvas.</strong> {children || 'Elas só valem depois que você salvar.'}</p>
      <Button variant="ghost" size="sm" onClick={() => { if (confirm('Descartar o que você escreveu e voltar para o que está salvo?')) onDescartar(); }}>
        Descartar mudanças</Button></div></div>
  );
}

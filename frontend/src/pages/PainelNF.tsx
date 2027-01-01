/**
 * Painel interno da NeuraField (só a equipe, por cargo; em produção exige verificação em duas etapas).
 * Abas: Visão geral (financeiro), Clientes (quem está em teste vem primeiro), Suporte, Depoimentos, Parceiros, Comissões e Equipe (só o dono).
 * Clientes por plano e produto, receita x despesas x custo de IA mês a mês, consumo de IA, maiores consumidores,
 * despesas lançadas à mão e chamados que o bot de suporte passou para a equipe.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { Mail, Phone, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { PainelComissoes } from '../components/indicacao/PainelComissoes';
import { Button } from '../components/ui/Button';
import { ChipGroup } from '../components/ui/ChipGroup';
import { PageHeader } from '../components/ui/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { date, money } from '../lib/format';
import type { Chamado, ClienteNF, DepoimentoModeracao, Despesa, Equipe, FiltroClientes, PaginaClientes, Parceria, PainelNF as Painel } from '../lib/neura';
import type { Cargo, Permissao } from '../lib/types';

const CATEGORIAS = { ia: 'IA (Anthropic)', infraestrutura: 'Servidores e banco', ferramentas: 'Ferramentas', marketing: 'Marketing',
  pessoas: 'Pessoas', impostos: 'Impostos e taxas', outros: 'Outros' } as const;
const NIVEIS = { core: 'Core', essencial: 'Essencial', teste: 'Em teste grátis', sem_plano: 'Cadastro sem plano', proprietario: 'Conta da NF' } as const;
const PRODUTOS = { neurabot: 'NeuraBot', neurasheet: 'NeuraSheet', neurawave: 'NeuraWave' } as const;
const n = (v: number) => Math.round(v).toLocaleString('pt-BR');
const mesAtual = () => { const h = new Date(); return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}`; };
/** "1.234,56", "1.234", "89,9" e "120.50" (ponto com 1 ou 2 algarismos no fim é decimal). */
const lerCentavos = (v: string) => {
  const t = v.trim();
  return Math.round(Number(/\.\d{1,2}$/.test(t) ? t.replace(/[.,](?=.*\.)/g, '') : t.replace(/\./g, '').replace(',', '.')) * 100);
};
const nomeMes = (m: string) => { const [a, mm] = m.split('-'); return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(mm) - 1]}/${a.slice(2)}`; };

type Aba = 'visao' | 'clientes' | 'suporte' | 'depoimentos' | 'parceiros' | 'comissoes' | 'equipe';
/** Abas do painel e a permissão que cada uma pede (o backend confere de novo em cada rota). */
const ABAS: [Aba, string, Permissao][] = [
  ['visao', 'Visão geral', 'financeiro'], ['clientes', 'Clientes', 'usuarios'], ['suporte', 'Suporte', 'suporte'], ['depoimentos', 'Depoimentos', 'suporte'], ['parceiros', 'Parceiros', 'parceiros'],
  ['comissoes', 'Comissões', 'financeiro'], ['equipe', 'Equipe', 'equipe'],
];

export default function PainelNF() {
  const { user } = useAuth();
  const toast = useToast();
  const perms = user?.equipe?.permissoes || [];
  const abas = ABAS.filter(([, , perm]) => perms.includes(perm));
  const [aba, setAba] = useState<Aba | null>(null);
  const atual = aba && abas.some(([id]) => id === aba) ? aba : abas[0]?.[0];
  const [p, setP] = useState<Painel | null>(null);
  const [erro, setErro] = useState('');
  const [meses, setMeses] = useState(12);
  const podeVisao = perms.includes('financeiro');

  const carregar = useCallback(() => {
    setErro(''); api.painel.resumo(meses).then(setP).catch((e) => setErro(e.message));
  }, [meses]);
  useEffect(() => { if (podeVisao) carregar(); }, [podeVisao, carregar]);

  if (user && !abas.length) return <Navigate to="/" replace />;

  return (
    <>
      <PageHeader eyebrow={`Interno · equipe NF${user?.equipe ? ` · ${user.equipe.nome}` : ''}`} title="Painel da" highlight=" NF"
        subtitle="Cada cargo vê só a sua parte. Os números de IA vêm da neura-api; receita, dos pagamentos aprovados."
        actions={atual === 'visao' && <>
          <select className="input" style={{ width: 'auto' }} value={meses} onChange={(e) => setMeses(Number(e.target.value))} aria-label="Período">
            {[6, 12, 24].map((m) => <option key={m} value={m}>Últimos {m} meses</option>)}
          </select>
          <Button variant="ghost" onClick={() => { carregar(); toast('Atualizado.', 'success'); }}><RefreshCw className="icon" />Atualizar</Button>
        </>} />
      <div className="content">
        {abas.length > 1 && (
          <div className="tabs" role="tablist" aria-label="Seções do painel">
            {abas.map(([id, nome]) => (
              <button key={id} type="button" role="tab" className="tab" aria-selected={atual === id} onClick={() => setAba(id)}>{nome}</button>
            ))}
          </div>
        )}
        {atual === 'visao' && <>
          {erro && <Falhou erro={erro} onDeNovo={carregar} />}
          {!p && !erro && <div className="skeleton" style={{ height: 420 }} />}
          {p && <Conteudo p={p} onMudou={carregar} />}
        </>}
        {atual === 'clientes' && <Clientes />}
        {atual === 'suporte' && <Chamados onMudou={() => podeVisao && carregar()} />}
        {atual === 'depoimentos' && <ModerarDepoimentos />}
        {atual === 'parceiros' && <Parcerias />}
        {atual === 'comissoes' && <PainelComissoes mudaPercentual={perms.includes('equipe')} onMudou={carregar} />}
        {atual === 'equipe' && <EquipeNF />}
      </div>
    </>
  );
}

/** Erro ao carregar, com o botão de tentar de novo (sem ele a pessoa teria de recarregar a página). */
function Falhou({ erro, onDeNovo }: { erro: string; onDeNovo: () => void }) {
  return (
    <div className="notice notice-error" role="alert"><p style={{ flex: 1 }}>{erro}</p>
      <Button size="sm" variant="ghost" onClick={onDeNovo}>Tentar de novo</Button></div>
  );
}

function Conteudo({ p, onMudou }: { p: Painel; onMudou: () => void }) {
  const a = p.receita.ano;
  const atual = p.serie[p.serie.length - 1];
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{n(p.clientes.total)}</b><span>Contas cadastradas</span></div>
        <div className="stat"><b>{money(p.receita.mrr)}</b><span>Receita recorrente mensal (MRR)</span></div>
        <div className="stat"><b>{money(a.receita)}</b><span>Receita no ano</span></div>
        <div className="stat"><b style={{ color: a.lucro < 0 ? 'var(--danger)' : undefined }}>{money(a.lucro)}</b><span>Resultado no ano (receita − despesas − IA)</span></div>
      </div>
      {atual && (
        <div className="stats">
          <div className="stat"><b>{money(atual.receita)}</b><span>Receita em {nomeMes(atual.mes)}</span></div>
          <div className="stat"><b>{money(atual.despesas)}</b><span>Despesas lançadas</span></div>
          <div className="stat"><b>{money(atual.custoIa)}</b><span>Custo estimado de IA (US$ 1 = R$ {p.ia.cotacaoDolar.toLocaleString('pt-BR')})</span></div>
          <div className="stat"><b>{n(atual.novosClientes)}</b><span>Novos clientes</span></div>
        </div>
      )}

      <div className="panel">
        <h2>Mês a mês</h2>
        <Barras serie={p.serie} />
        <div className="table-wrap"><table className="table">
          <thead><tr><th scope="col">Mês</th><th scope="col">Receita</th><th scope="col">Despesas</th><th scope="col">Custo de IA</th>
            <th scope="col">Resultado</th><th scope="col">Créditos de IA</th><th scope="col">Novos clientes</th></tr></thead>
          <tbody>{[...p.serie].reverse().map((s) => (
            <tr key={s.mes}><th scope="row">{nomeMes(s.mes)}</th><td>{money(s.receita)}</td><td>{money(s.despesas)}</td><td>{money(s.custoIa)}</td>
              <td style={{ color: s.lucro < 0 ? 'var(--danger)' : undefined }}>{money(s.lucro)}</td><td>{n(s.creditosIa)}</td><td>{n(s.novosClientes)}</td></tr>
          ))}</tbody>
          <tfoot><tr><th scope="row">Ano atual</th><td>{money(a.receita)}</td><td>{money(a.despesas)}</td><td>{money(a.custoIa)}</td><td>{money(a.lucro)}</td><td /><td /></tr></tfoot>
        </table></div>
      </div>

      <div className="two-col">
        <div className="col-main">
          <div className="panel">
            <h2>Consumo de IA neste mês</h2>
            {p.ia.indisponivel && <div className="notice notice-warn"><p>neura-api fora do ar: {p.ia.indisponivel}</p></div>}
            <div className="table-wrap"><table className="table">
              <thead><tr><th scope="col">Produto</th><th scope="col">Clientes usando</th><th scope="col">Créditos</th><th scope="col">Usos</th>
                <th scope="col">Tokens (entrada / saída)</th></tr></thead>
              <tbody>{p.ia.porProdutoNoMes.map((l) => (
                <tr key={l.produto}><th scope="row">{PRODUTOS[l.produto] || l.produto}</th><td>{n(l.clientes)}</td><td>{n(l.creditos)}</td>
                  <td>{n(l.chamadas)}</td><td>{n(l.tokens_entrada)} / {n(l.tokens_saida)}</td></tr>
              ))}
              {!p.ia.porProdutoNoMes.length && <tr><td colSpan={5} className="card-text">Sem uso de IA registrado neste mês.</td></tr>}</tbody>
            </table></div>
          </div>
          <div className="panel">
            <h2>Quem mais usou IA neste mês</h2>
            <div className="table-wrap"><table className="table">
              <thead><tr><th scope="col">Cliente</th><th scope="col">Créditos</th><th scope="col">Usos</th><th scope="col">Custo estimado</th></tr></thead>
              <tbody>{p.ia.maioresDoMes.map((m) => (
                <tr key={m.user_id}><th scope="row">{m.nome}<div className="card-text" style={{ fontSize: 12, fontWeight: 400 }}>{m.email}</div></th>
                  <td>{n(m.creditos)}</td><td>{n(m.chamadas)}</td><td>{money(m.custoCentavos)}</td></tr>
              ))}
              {!p.ia.maioresDoMes.length && <tr><td colSpan={4} className="card-text">Ninguém usou IA ainda neste mês.</td></tr>}</tbody>
            </table></div>
          </div>
        </div>
        <div className="col-side">
          <div className="panel">
            <h2>Clientes por plano</h2>
            {(Object.keys(NIVEIS) as (keyof typeof NIVEIS)[]).map((k) => (
              <div key={k} className="row-between"><span>{NIVEIS[k]}</span><strong>{n(p.clientes.porNivel[k] || 0)}</strong></div>
            ))}
          </div>
          <div className="panel">
            <h2>Clientes por produto</h2>
            {(Object.keys(PRODUTOS) as (keyof typeof PRODUTOS)[]).map((k) => (
              <div key={k} className="row-between"><span>{PRODUTOS[k]}</span><strong>{n(p.clientes.porProduto[k] || 0)}</strong></div>
            ))}
          </div>
          <div className="panel">
            <h2>Suporte</h2>
            <div className="row-between"><span>Abertos</span><strong>{p.suporte.aberto || 0}</strong></div>
            <div className="row-between"><span>Respondidos</span><strong>{p.suporte.respondido || 0}</strong></div>
            <div className="row-between"><span>Fechados</span><strong>{p.suporte.fechado || 0}</strong></div>
          </div>
        </div>
      </div>

      <Despesas onMudou={onMudou} />
    </>
  );
}

/** Barras simples: receita x (despesas + IA) por mês. */
function Barras({ serie }: { serie: Painel['serie'] }) {
  const max = Math.max(1, ...serie.map((s) => Math.max(s.receita, s.despesas + s.custoIa)));
  const alt = 160;
  return (
    <figure style={{ margin: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: alt + 24, overflowX: 'auto' }} role="img"
        aria-label={`Receita e custos dos últimos ${serie.length} meses`}>
        {serie.map((s) => (
          <div key={s.mes} style={{ flex: '1 0 34px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
            title={`${nomeMes(s.mes)}: receita ${money(s.receita)} · despesas ${money(s.despesas)} · IA ${money(s.custoIa)}`}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: alt }}>
              <div style={{ width: 12, height: (s.receita / max) * alt, background: 'var(--accent)', borderRadius: '4px 4px 0 0' }} />
              <div style={{ width: 12, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: alt }}>
                <div style={{ height: (s.custoIa / max) * alt, background: 'var(--warning)', borderRadius: '4px 4px 0 0' }} />
                <div style={{ height: (s.despesas / max) * alt, background: 'var(--danger)', opacity: 0.75 }} />
              </div>
            </div>
            <span className="card-text" style={{ fontSize: 11 }}>{nomeMes(s.mes)}</span>
          </div>
        ))}
      </div>
      <figcaption className="row" style={{ fontSize: 12.5, gap: 14 }}>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--accent)', borderRadius: 2 }} /> Receita</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--danger)', opacity: 0.75, borderRadius: 2 }} /> Despesas</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--warning)', borderRadius: 2 }} /> Custo de IA</span>
      </figcaption>
    </figure>
  );
}

function Despesas({ onMudou }: { onMudou: () => void }) {
  const toast = useToast();
  const [lista, setLista] = useState<Despesa[] | null>(null);
  const [d, setD] = useState({ descricao: '', categoria: 'infraestrutura' as keyof typeof CATEGORIAS, valor: '', mes: mesAtual(), recorrente: true });
  const [salvando, setSalvando] = useState(false);
  const carregar = useCallback(() => { api.painel.despesas().then(setLista).catch((e) => toast(e.message, 'error')); }, [toast]);
  useEffect(() => { carregar(); }, [carregar]);

  const lancar = async (e: FormEvent) => {
    e.preventDefault();
    const centavos = lerCentavos(d.valor);
    if (!Number.isFinite(centavos) || centavos < 0) { toast('Valor inválido.', 'error'); return; }
    setSalvando(true);
    try {
      await api.painel.criarDespesa({ descricao: d.descricao.trim(), categoria: d.categoria, valor: centavos, mes: d.mes, recorrente: d.recorrente });
      setD({ ...d, descricao: '', valor: '' }); carregar(); onMudou();
    } catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };
  const apagar = async (x: Despesa) => {
    if (!confirm(`Apagar "${x.descricao}"?`)) return;
    try { await api.painel.apagarDespesa(x.id); carregar(); onMudou(); } catch (err) { toast((err as Error).message, 'error'); }
  };

  return (
    <div className="panel">
      <h2>Despesas</h2>
      <p className="card-text" style={{ margin: 0 }}>Despesa recorrente conta em todos os meses a partir do mês informado. O custo de IA é calculado sozinho; lance aqui só a fatura se quiser conferir.</p>
      <form className="row" onSubmit={lancar} style={{ alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: '2 1 200px' }}><label htmlFor="d-desc">Descrição</label>
          <input id="d-desc" className="input" required minLength={2} maxLength={160} value={d.descricao} onChange={(e) => setD({ ...d, descricao: e.target.value })} placeholder="Ex.: Servidor Render" /></div>
        <div className="field" style={{ flex: '1 1 150px' }}><label htmlFor="d-cat">Categoria</label>
          <select id="d-cat" className="input" value={d.categoria} onChange={(e) => setD({ ...d, categoria: e.target.value as keyof typeof CATEGORIAS })}>
            {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="field" style={{ flex: '1 1 110px' }}><label htmlFor="d-valor">Valor (R$)</label>
          <input id="d-valor" className="input" required inputMode="decimal" value={d.valor} onChange={(e) => setD({ ...d, valor: e.target.value })} placeholder="120,00" /></div>
        <div className="field" style={{ flex: '1 1 130px' }}><label htmlFor="d-mes">Mês</label>
          <input id="d-mes" className="input" type="month" required value={d.mes} onChange={(e) => setD({ ...d, mes: e.target.value })} /></div>
        <label className="row" style={{ gap: 6, paddingBottom: 10 }}><input type="checkbox" checked={d.recorrente} onChange={(e) => setD({ ...d, recorrente: e.target.checked })} />Todo mês</label>
        <Button type="submit" loading={salvando}><Plus className="icon" />Lançar</Button>
      </form>
      {!lista && <div className="skeleton" style={{ height: 80 }} />}
      {lista && (
        <div className="table-wrap"><table className="table">
          <thead><tr><th scope="col">Mês</th><th scope="col">Descrição</th><th scope="col">Categoria</th><th scope="col">Valor</th><th scope="col" aria-label="Ações" /></tr></thead>
          <tbody>{lista.map((x) => (
            <tr key={x.id}><td>{nomeMes(x.mes)}{x.recorrente && <span className="tag tag-muted" style={{ marginLeft: 6 }}>mensal</span>}</td>
              <td>{x.descricao}</td><td>{CATEGORIAS[x.categoria as keyof typeof CATEGORIAS] || x.categoria}</td><td>{money(x.valor)}</td>
              <td><Button variant="text" size="sm" icon aria-label={`Apagar ${x.descricao}`} onClick={() => apagar(x)}><Trash2 className="icon icon-sm" /></Button></td></tr>
          ))}
          {!lista.length && <tr><td colSpan={5} className="card-text">Nenhuma despesa lançada.</td></tr>}</tbody>
        </table></div>
      )}
    </div>
  );
}

const FILTROS: [FiltroClientes, string][] = [
  ['todos', 'Todos'], ['teste', 'Em teste grátis'], ['teste_acabou', 'Teste acabou e não assinou'], ['plano', 'Com plano'],
];
const diasAte = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));

/** O que a conta tem agora, em uma etiqueta. */
function situacao(c: ClienteNF): [string, string] {
  if (c.equipe) return ['tag-cyan', `NF · ${c.equipe}`];
  if (c.testeTerminaEm) {
    const dias = diasAte(c.testeTerminaEm);
    return ['tag-warn', dias <= 1 ? 'Teste acaba hoje' : `Teste: faltam ${dias} dias`];
  }
  if (c.acesso && c.plano === 'gratuito') return ['tag-green', c.produtos.map((p) => PRODUTOS[p as keyof typeof PRODUTOS] || p).join(', ')];
  if (c.acesso) return ['tag-green', NIVEIS[c.nivel || 'essencial']];
  if (c.plano === 'teste') return ['tag-muted', 'Teste acabou'];
  if (c.plano !== 'gratuito') return ['tag-muted', 'Plano venceu'];
  return ['tag-muted', c.testeUsado ? 'Sem plano, já testou' : 'Cadastro sem plano'];
}

/** Contas do site. Quem está em teste vem primeiro, começando por quem acaba antes: é quem mais precisa de ajuda agora. */
function Clientes() {
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState<{ busca: string; filtro: FiltroClientes; pagina: number }>({ busca: '', filtro: 'todos', pagina: 1 });
  const [r, setR] = useState<PaginaClientes | null>(null);
  const [erro, setErro] = useState('');
  const pedido = useRef(0);

  const carregar = useCallback(() => {
    const este = ++pedido.current;   // só a última busca vale, mesmo que a anterior chegue depois
    setErro(''); setR(null);
    api.painel.clientes(q).then((d) => { if (este === pedido.current) setR(d); })
      .catch((e) => { if (este === pedido.current) setErro(e.message); });
  }, [q]);
  useEffect(() => { carregar(); }, [carregar]);

  const paginas = r ? Math.max(1, Math.ceil(r.total / r.porPagina)) : 1;
  return (
    <div className="panel">
      <h2>Clientes</h2>
      <p className="card-text" style={{ margin: 0 }}>Quem está em teste aparece primeiro, começando por quem acaba antes. Escreva um a um, sobre a conta
        ou o teste da pessoa: esta lista não é para propaganda.</p>
      <p className="card-text" style={{ margin: 0 }}><strong>Quem indicou:</strong> quem indica e os parceiros têm um link com código, que gera comissão (aba Comissões).
        Quem é do time divulga <code>neurafield.com.br/?de=nome</code>, com o próprio nome sem acento: não gera comissão, mas aparece aqui.</p>
      <form className="row" style={{ alignItems: 'flex-end' }} role="search"
        onSubmit={(e) => { e.preventDefault(); setQ((x) => ({ ...x, busca: texto.trim(), pagina: 1 })); }}>
        <div className="field" style={{ flex: '2 1 220px' }}><label htmlFor="cl-busca">Nome, e-mail ou quem indicou</label>
          <input id="cl-busca" className="input" type="search" maxLength={100} value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
        <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor="cl-filtro">Mostrar</label>
          <select id="cl-filtro" className="input" value={q.filtro} onChange={(e) => setQ((x) => ({ ...x, filtro: e.target.value as FiltroClientes, pagina: 1 }))}>
            {FILTROS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <Button type="submit" variant="ghost">Buscar</Button>
      </form>
      {erro && <Falhou erro={erro} onDeNovo={carregar} />}
      {!r && !erro && <div className="skeleton" role="status" aria-label="Carregando" style={{ height: 200 }} />}
      {r && !r.itens.length && <p className="card-text">{q.busca || q.filtro !== 'todos' ? 'Ninguém encontrado com essa busca.' : 'Nenhum cadastro ainda.'}</p>}
      {r && r.itens.length > 0 && (
        <>
          <div className="table-wrap"><table className="table">
            <thead><tr><th scope="col">Cliente</th><th scope="col">Situação</th><th scope="col">Vale até</th><th scope="col">Cadastro</th>
              <th scope="col">Última entrada</th><th scope="col">Indicado por</th></tr></thead>
            <tbody>{r.itens.map((c) => {
              const [cor, rotulo] = situacao(c);
              return (
                <tr key={c.id}>
                  <th scope="row">{c.nome}
                    <div style={{ fontSize: 12.5, fontWeight: 400 }}>
                      {c.emailVerificado ? <a className="link" href={`mailto:${c.email}`}>{c.email}</a>
                        : <span className="card-text" style={{ fontSize: 12.5 }}>{c.email} (não confirmado)</span>}</div></th>
                  <td><span className={`tag ${cor}`}>{rotulo}</span></td>
                  <td>{date(c.testeTerminaEm || (c.plano !== 'gratuito' ? c.expiraEm : null))}</td><td>{date(c.criadoEm)}</td><td>{date(c.ultimoLogin)}</td><td>{c.origem || '-'}</td></tr>
              );
            })}</tbody>
          </table></div>
          <div className="row-between">
            <span className="card-text" role="status">{n(r.total)} {r.total === 1 ? 'conta' : 'contas'} · página {r.pagina} de {paginas}</span>
            <div className="row" style={{ gap: 8 }}>
              <Button size="sm" variant="ghost" disabled={r.pagina <= 1} onClick={() => setQ((x) => ({ ...x, pagina: x.pagina - 1 }))}>Anterior</Button>
              <Button size="sm" variant="ghost" disabled={r.pagina >= paginas} onClick={() => setQ((x) => ({ ...x, pagina: x.pagina + 1 }))}>Próxima</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const TIPOS_CHAMADO = [
  { value: 'todos', label: 'Todos' }, { value: 'ajuda', label: 'Ajuda' }, { value: 'sugestao', label: 'Sugestões' }, { value: 'erro', label: 'Erros' },
] as const;
const NOME_CHAMADO = { ajuda: 'Ajuda', sugestao: 'Sugestão', erro: 'Erro' } as const;

function Chamados({ onMudou }: { onMudou: () => void }) {
  const toast = useToast();
  const [lista, setLista] = useState<Chamado[] | null>(null);
  const [tipo, setTipo] = useState<(typeof TIPOS_CHAMADO)[number]['value']>('todos');
  const visiveis = lista?.filter((c) => tipo === 'todos' || (c.tipo || 'ajuda') === tipo);
  const [erro, setErro] = useState('');
  const carregar = useCallback(() => { setErro(''); api.painel.chamados().then(setLista).catch((e) => setErro(e.message)); }, []);
  useEffect(() => { carregar(); }, [carregar]);
  const mudar = async (c: Chamado, status: Chamado['status']) => {
    try { await api.painel.statusChamado(c.id, status); carregar(); onMudou(); } catch (err) { toast((err as Error).message, 'error'); }
  };
  return (
    <div className="panel">
      <h2>Ajuda, sugestões e erros</h2>
      <ChipGroup label="Tipo de mensagem" options={[...TIPOS_CHAMADO]} value={tipo} onChange={setTipo} />
      {erro && <Falhou erro={erro} onDeNovo={carregar} />}
      {!lista && !erro && <div className="skeleton" style={{ height: 80 }} />}
      {visiveis && !visiveis.length && <p className="card-text">Nada por aqui.</p>}
      <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {visiveis?.map((c) => (
          <li key={c.id} className="list-row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 280px', minWidth: 0 }}>
              <div className="row" style={{ gap: 6 }}><span className="tag">{NOME_CHAMADO[c.tipo || 'ajuda']}</span><strong>{c.email || 'sem e-mail'}</strong>
                <span className="card-text" style={{ fontSize: 12 }}>{date(c.criadoEm)}</span></div>
              <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.resumo}</p>
              {c.email && <a className="link" style={{ display: 'inline-flex', gap: 6, marginTop: 8 }}
                href={`mailto:${c.email}?subject=${encodeURIComponent('Sua mensagem para a NeuraField')}`}>
                <Mail className="icon icon-sm" aria-hidden /> Responder por e-mail</a>}
            </div>
            <select className="input" style={{ width: 'auto' }} value={c.status} aria-label="Status do chamado"
              onChange={(e) => mudar(c, e.target.value as Chamado['status'])}>
              <option value="aberto">Aberto</option><option value="respondido">Respondido</option><option value="fechado">Fechado</option>
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PORTES = { mei: 'MEI', micro: 'Microempresa', pequena: 'Pequena', media: 'Média', grande: 'Grande' } as const;
const STATUS_PARCERIA = { nova: 'Nova', conversando: 'Conversando', aprovada: 'Aprovada', recusada: 'Recusada' } as const;

/** Pedidos de parceria do NeuraPartners, com todas as respostas do formulário. */
function Parcerias() {
  const toast = useToast();
  const [lista, setLista] = useState<Parceria[] | null>(null);
  const carregar = useCallback(() => { api.painel.parcerias().then(setLista).catch((e) => toast(e.message, 'error')); }, [toast]);
  useEffect(() => { carregar(); }, [carregar]);
  const mudar = async (x: Parceria, status: Parceria['status']) => {
    try { await api.painel.statusParceria(x.id, status); carregar(); } catch (err) { toast((err as Error).message, 'error'); }
  };
  const campo = (rotulo: string, texto: string | null) => texto && (
    <div><dt className="card-text" style={{ fontSize: 12.5 }}>{rotulo}</dt><dd style={{ margin: '2px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{texto}</dd></div>
  );
  return (
    <div className="panel">
      <h2>Pedidos de parceria</h2>
      <p className="card-text" style={{ margin: 0 }}>Vêm do formulário do NeuraPartners. Responda pelo e-mail ou telefone da empresa e mude o status para a equipe saber.
        Aprovar não mostra a empresa no site nem libera os produtos: o destaque é preenchido no pedido aprovado, e os produtos e a comissão de parceiro vêm do cargo Parceiro, na aba Equipe.</p>
      {!lista && <div className="skeleton" style={{ height: 80 }} />}
      {lista && !lista.length && <p className="card-text">Nenhum pedido ainda.</p>}
      <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {lista?.map((x) => (
          <li key={x.id} className="list-row" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ flex: '1 1 320px', minWidth: 0 }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <strong>{x.empresa}</strong><span className="tag tag-muted">{PORTES[x.porte]}</span>
                <span className="card-text" style={{ fontSize: 12 }}>{x.nome} · {date(x.criadoEm)}</span>
              </div>
              <div className="row" style={{ gap: 14, flexWrap: 'wrap', marginTop: 4, fontSize: 13.5 }}>
                <a className="link" href={`mailto:${x.email}`}><Mail className="icon icon-sm" aria-hidden /> {x.email}</a>
                <span><Phone className="icon icon-sm" aria-hidden /> {x.telefone}</span>
                {x.redeSocial && <span style={{ overflowWrap: 'anywhere' }}>{x.redeSocial}</span>}
              </div>
              <dl style={{ display: 'grid', gap: 8, margin: '10px 0 0' }}>
                {campo('Sobre a empresa', x.sobre)}{campo('Por que quer ser parceira', x.motivo)}
                {campo('O que oferece à NF', x.oferece)}{campo('O que quer receber', x.recebe)}{campo('Mais sobre a empresa', x.maisSobre)}
              </dl>
              {x.status === 'aprovada' && <DestaqueParceiro x={x} onSalvo={carregar} />}
            </div>
            <select className="input" style={{ width: 'auto' }} value={x.status} aria-label={`Status do pedido de ${x.empresa}`}
              onChange={(e) => mudar(x, e.target.value as Parceria['status'])}>
              {Object.entries(STATUS_PARCERIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Logo inteiro (sem cortar) num quadrado branco de 256 px. */
async function prepararLogo(arquivo: File): Promise<string> {
  const img = await createImageBitmap(arquivo).catch(() => { throw new Error('Não foi possível abrir essa imagem.'); });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Seu navegador não conseguiu preparar o logo.');
  const escala = 232 / Math.max(img.width, img.height);
  const [w, h] = [img.width * escala, img.height * escala];
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 256, 256);
  ctx.drawImage(img, (256 - w) / 2, (256 - h) / 2, w, h);
  img.close();
  return canvas.toDataURL('image/jpeg', 0.9);
}

/** O que aparece da empresa no NeuraPartners. Só vai ao ar com a autorização dela. */
function DestaqueParceiro({ x, onSalvo }: { x: Parceria; onSalvo: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ nome: x.destaque.nome || x.empresa.slice(0, 80), frase: x.destaque.frase || '', site: x.destaque.site || '',
    autorizado: x.destaque.autorizado, noAr: x.destaque.noAr });
  const [logo, setLogo] = useState<string | null | undefined>(undefined);   // undefined = não mexeu
  const [salvando, setSalvando] = useState(false);
  const atual = logo === undefined ? x.destaque.logo : logo;
  const id = `d-${x.id}`;
  const salvar = async (e: FormEvent) => {
    e.preventDefault(); setSalvando(true);
    const site = f.site.trim();
    try {
      await api.painel.destaqueParceria(x.id, { ...f, site: site ? (/^[a-z]+:/i.test(site) ? site.replace(/^http:/i, 'https:') : `https://${site}`) : null, logo });
      toast(f.noAr ? 'Pronto, a empresa aparece no NeuraPartners em até 5 minutos.' : 'Salvo. A empresa não aparece no site.', 'success');
      setLogo(undefined); onSalvo();
    } catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };
  return (
    <details style={{ marginTop: 14 }}>
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Destaque no site: {x.destaque.noAr ? 'no ar' : 'fora do ar'}</summary>
      <form onSubmit={salvar} style={{ display: 'grid', gap: 12, marginTop: 12 }}>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          {atual && <img src={atual} alt="Logo da empresa" width={64} height={64} style={{ borderRadius: 12, background: '#fff', objectFit: 'contain' }} />}
          <label className="btn btn-ghost btn-sm" htmlFor={`${id}-logo`}>{atual ? 'Trocar logo' : 'Enviar logo'}</label>
          <input id={`${id}-logo`} type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
            const a = e.target.files?.[0]; e.target.value = '';
            if (a) prepararLogo(a).then(setLogo).catch((err) => toast((err as Error).message, 'error'));
          }} />
          {atual && <Button size="sm" variant="ghost" onClick={() => setLogo(null)}>Tirar logo</Button>}
        </div>
        <div className="field"><label htmlFor={`${id}-nome`}>Nome no site</label>
          <input id={`${id}-nome`} className="input" required minLength={2} maxLength={80} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
        <div className="field"><label htmlFor={`${id}-frase`}>Frase sobre a empresa</label>
          <input id={`${id}-frase`} className="input" required minLength={10} maxLength={160} placeholder="O que ela faz e para quem" value={f.frase} onChange={(e) => setF({ ...f, frase: e.target.value })} /></div>
        <div className="field"><label htmlFor={`${id}-site`}>Site ou Instagram <span className="card-text">(opcional)</span></label>
          <input id={`${id}-site`} className="input" maxLength={290} placeholder="empresa.com.br" value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} /></div>
        <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={f.autorizado}
          onChange={(e) => setF({ ...f, autorizado: e.target.checked, noAr: e.target.checked && f.noAr })} />A empresa autorizou mostrar o nome e o logo</label>
        <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={f.noAr} disabled={!f.autorizado}
          onChange={(e) => setF({ ...f, noAr: e.target.checked })} />Mostrar no NeuraPartners</label>
        <div><Button type="submit" size="sm" loading={salvando}>Salvar destaque</Button></div>
      </form>
    </details>
  );
}

const STATUS_DEPO = { pendente: 'Pendente', aprovado: 'Aprovado (no site)', recusado: 'Recusado' } as const;

/** Depoimentos dos clientes: só os aprovados aparecem na página inicial. */
function ModerarDepoimentos() {
  const toast = useToast();
  const [lista, setLista] = useState<DepoimentoModeracao[] | null>(null);
  const carregar = useCallback(() => { api.painel.depoimentos().then(setLista).catch((e) => toast(e.message, 'error')); }, [toast]);
  useEffect(() => { carregar(); }, [carregar]);
  const mudar = async (x: DepoimentoModeracao, status: DepoimentoModeracao['status']) => {
    try { await api.painel.statusDepoimento(x.id, status); carregar(); } catch (err) { toast((err as Error).message, 'error'); }
  };
  return (
    <div className="panel">
      <h2>Depoimentos</h2>
      <p className="card-text" style={{ margin: 0 }}>Os clientes escrevem na página inicial. Aprove para aparecer no site. Se o cliente editar, volta para pendente.</p>
      {!lista && <div className="skeleton" style={{ height: 80 }} />}
      {lista && !lista.length && <p className="card-text">Nenhum depoimento ainda.</p>}
      <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {lista?.map((x) => (
          <li key={x.id} className="list-row" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ flex: '1 1 320px', minWidth: 0 }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <strong>{x.nomeExibido}</strong>{x.detalhe && <span className="tag tag-muted">{x.detalhe}</span>}
                <span aria-label={`Nota ${x.nota} de 5`}>{'★'.repeat(x.nota)}{'☆'.repeat(5 - x.nota)}</span>
                <span className="card-text" style={{ fontSize: 12 }}>{x.email} · {date(x.em)}</span>
              </div>
              <p style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.texto}</p>
            </div>
            <select className="input" style={{ width: 'auto' }} value={x.status} aria-label={`Status do depoimento de ${x.nomeExibido}`}
              onChange={(e) => mudar(x, e.target.value as DepoimentoModeracao['status'])}>
              {Object.entries(STATUS_DEPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Equipe da NF: quem tem cargo e o que cada cargo libera. Só o dono vê esta aba. */
function EquipeNF() {
  const toast = useToast();
  const [e, setE] = useState<Equipe | null>(null);
  const [novo, setNovo] = useState({ email: '', cargo: 'membro' as Cargo });
  const [salvando, setSalvando] = useState(false);
  const carregar = useCallback(() => { api.painel.equipe().then(setE).catch((err) => toast(err.message, 'error')); }, [toast]);
  useEffect(() => { carregar(); }, [carregar]);

  const nomeCargo = (c: Cargo) => e?.cargos.find((x) => x.id === c)?.nome || c;
  const dar = async (email: string, cargo: Cargo) => {
    setSalvando(true);
    try { await api.painel.darCargo(email, cargo); toast('Cargo salvo.', 'success'); setNovo({ email: '', cargo: 'membro' }); carregar(); }
    catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };
  const tirar = async (id: string, nome: string) => {
    if (!confirm(`Tirar ${nome} da equipe? A conta continua existindo, mas perde o acesso ao painel, os produtos grátis e a comissão de parceiro.`)) return;
    try { await api.painel.tirarCargo(id); carregar(); } catch (err) { toast((err as Error).message, 'error'); }
  };
  const atribuiveis = e?.cargos.filter((c) => c.atribuivel) || [];

  return (
    <>
      <div className="panel">
        <h2>Equipe e quem ajuda de fora</h2>
        <p className="card-text" style={{ margin: 0 }}>Equipe (admin, suporte, membro) é quem está dentro da NF. Parceiros e colaboradores são de fora.
          A equipe usa os três produtos de graça, com os limites do Core. Parceiro também usa: Essencial no começo e Core a partir do nível Pleno (3 clientes). Colaborador ganha só a NeuraWave, para divulgar. Comissões e níveis ficam na aba Comissões. A pessoa precisa ter criado a conta antes. Quem abre o painel precisa ligar a verificação em duas etapas.</p>
        <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(ev: FormEvent) => { ev.preventDefault(); dar(novo.email.trim(), novo.cargo); }}>
          <div className="field" style={{ flex: '2 1 240px' }}><label htmlFor="eq-email">E-mail da conta</label>
            <input id="eq-email" className="input" type="email" required value={novo.email} onChange={(ev) => setNovo({ ...novo, email: ev.target.value })} placeholder="pessoa@email.com" /></div>
          <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor="eq-cargo">Cargo</label>
            <select id="eq-cargo" className="input" value={novo.cargo} onChange={(ev) => setNovo({ ...novo, cargo: ev.target.value as Cargo })}>
              {atribuiveis.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
          <Button type="submit" loading={salvando}><UserPlus className="icon" />Adicionar</Button>
        </form>
        {!e && <div className="skeleton" style={{ height: 80 }} />}
        {e && (
          <div className="table-wrap"><table className="table">
            <thead><tr><th scope="col">Pessoa</th><th scope="col">Cargo</th><th scope="col">2 etapas</th><th scope="col" aria-label="Ações" /></tr></thead>
            <tbody>{e.membros.map((m) => (
              <tr key={m.id}>
                <th scope="row">{m.nome}<div className="card-text" style={{ fontSize: 12, fontWeight: 400 }}>{m.email}</div></th>
                <td>{m.cargo === 'dono' ? <span className="tag tag-cyan">Dono</span> : (
                  <select className="input" style={{ width: 'auto' }} value={m.cargo} aria-label={`Cargo de ${m.nome}`}
                    onChange={(ev) => dar(m.email, ev.target.value as Cargo)}>
                    {atribuiveis.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>)}</td>
                <td>{m.doisFatores ? 'Ligada' : <span style={{ color: 'var(--warning-ink)' }}>Desligada</span>}</td>
                <td>{m.cargo !== 'dono' && <Button variant="text" size="sm" icon aria-label={`Tirar ${m.nome} da equipe`} onClick={() => tirar(m.id, m.nome)}><Trash2 className="icon icon-sm" /></Button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {e && (
        <div className="panel">
          <h2>O que cada cargo faz</h2>
          <div className="table-wrap"><table className="table">
            <thead><tr><th scope="col">Cargo</th><th scope="col">Pode</th></tr></thead>
            <tbody>{e.cargos.map((c) => (
              <tr key={c.id}><th scope="row">{nomeCargo(c.id)}<div className="card-text" style={{ fontSize: 12, fontWeight: 400 }}>{c.descricao}</div></th>
                <td>{c.permissoes.length ? c.permissoes.map((p) => e.permissoes[p]).join(' · ') : 'Só os produtos'}</td></tr>
            ))}</tbody>
          </table></div>
          <p className="card-text" style={{ margin: 0 }}>O dono é quem está em ADMIN_EMAILS no Render e não pode ser mudado por aqui.</p>
        </div>
      )}
    </>
  );
}

/**
 * Painel interno da NeuraField (só administradores; em produção exige verificação em duas etapas).
 * Clientes por plano e produto, receita x despesas x custo de IA mês a mês, consumo de IA, maiores consumidores,
 * despesas lançadas à mão e chamados que o bot de suporte passou para a equipe.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { date, money } from '../lib/format';
import type { Chamado, Despesa, PainelNF as Painel } from '../lib/neura';

const CATEGORIAS = { ia: 'IA (Anthropic)', infraestrutura: 'Servidores e banco', ferramentas: 'Ferramentas', marketing: 'Marketing',
  pessoas: 'Pessoas', impostos: 'Impostos e taxas', outros: 'Outros' } as const;
const NIVEIS = { core: 'Core', essencial: 'Essencial', sem_plano: 'Só produto avulso', proprietario: 'Conta da NF' } as const;
const PRODUTOS = { neurabot: 'NeuraBot', neurasheet: 'NeuraSheet', neurawave: 'NeuraWave' } as const;
const n = (v: number) => Math.round(v).toLocaleString('pt-BR');
const mesAtual = () => new Date().toISOString().slice(0, 7);
const nomeMes = (m: string) => { const [a, mm] = m.split('-'); return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(mm) - 1]}/${a.slice(2)}`; };

export default function PainelNF() {
  const { user } = useAuth();
  const toast = useToast();
  const [p, setP] = useState<Painel | null>(null);
  const [erro, setErro] = useState('');
  const [meses, setMeses] = useState(12);

  const carregar = useCallback(() => {
    setErro(''); api.painel.resumo(meses).then(setP).catch((e) => setErro(e.message));
  }, [meses]);
  useEffect(() => { if (user?.role === 'admin') carregar(); }, [user?.role, carregar]);

  if (user && user.role !== 'admin') return <Navigate to="/" replace />;

  return (
    <>
      <PageHeader eyebrow="Interno · só a equipe NF" title="Painel da" highlight=" NF"
        subtitle="Clientes, receita, despesas e consumo de IA. Os números de IA vêm da neura-api; receita, dos pagamentos aprovados."
        actions={<>
          <select className="input" style={{ width: 'auto' }} value={meses} onChange={(e) => setMeses(Number(e.target.value))} aria-label="Período">
            {[6, 12, 24].map((m) => <option key={m} value={m}>Últimos {m} meses</option>)}
          </select>
          <Button variant="ghost" onClick={() => { carregar(); toast('Atualizado.', 'success'); }}><RefreshCw className="icon" />Atualizar</Button>
        </>} />
      <div className="content">
        {erro && <div className="notice notice-error"><p>{erro}</p></div>}
        {!p && !erro && <div className="skeleton" style={{ height: 420 }} />}
        {p && <Conteudo p={p} onMudou={carregar} />}
      </div>
    </>
  );
}

function Conteudo({ p, onMudou }: { p: Painel; onMudou: () => void }) {
  const a = p.receita.ano;
  const atual = p.serie[p.serie.length - 1];
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{n(p.clientes.total)}</b><span>Clientes ativos</span></div>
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
      <Chamados onMudou={onMudou} />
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
    const centavos = Math.round(Number(d.valor.replace(/\./g, '').replace(',', '.')) * 100);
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

function Chamados({ onMudou }: { onMudou: () => void }) {
  const toast = useToast();
  const [lista, setLista] = useState<Chamado[] | null>(null);
  const carregar = useCallback(() => { api.painel.chamados().then(setLista).catch((e) => toast(e.message, 'error')); }, [toast]);
  useEffect(() => { carregar(); }, [carregar]);
  const mudar = async (c: Chamado, status: Chamado['status']) => {
    try { await api.painel.statusChamado(c.id, status); carregar(); onMudou(); } catch (err) { toast((err as Error).message, 'error'); }
  };
  return (
    <div className="panel">
      <h2>Chamados que o bot passou para a equipe</h2>
      {!lista && <div className="skeleton" style={{ height: 80 }} />}
      {lista && !lista.length && <p className="card-text">Nenhum chamado. O bot está dando conta.</p>}
      <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {lista?.map((c) => (
          <li key={c.id} className="list-row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 280px', minWidth: 0 }}>
              <div className="row" style={{ gap: 6 }}><strong>{c.email || 'sem e-mail'}</strong>
                <span className="card-text" style={{ fontSize: 12 }}>{date(c.criadoEm)}</span></div>
              <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.resumo}</p>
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

/**
 * Prompts e memória da Neura.
 * - Sem `escopo`: mostra tudo (prompt global, prompt de cada produto, opções da memória e todas as lembranças).
 * - Com `escopo`: mostra só o prompt e as lembranças daquele produto (aba "Prompt e memória" de cada produto).
 * Os limites (tamanho do prompt, memória integrada) vêm do plano do cliente, lidos da neura-api.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Brain, Pin, Search, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Switch } from '../ui/Switch';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { date } from '../../lib/format';
import { NOMES_ESCOPO, type Escopo, type ListaMemorias, type NeuraConfig } from '../../lib/neura';

const ESCOPOS: Escopo[] = ['global', 'neurabot', 'neurasheet', 'neurawave'];
const DICAS: Record<Escopo, string> = {
  global: 'Vale para todas as IAs. Ex.: "Somos uma loja de roupas femininas em Curitiba. Fale de forma próxima, sem gírias."',
  neurabot: 'Como o NeuraBot atende seus clientes. Ex.: "Nunca prometa prazo de entrega. Ofereça o cupom BEMVINDO10 na primeira compra."',
  neurasheet: 'Como a NeuraSheet analisa seus dados. Ex.: "Valores estão em reais. Sempre compare com o mesmo mês do ano anterior."',
  neurawave: 'Como a NeuraWave escreve seus posts. Ex.: "Use no máximo 2 emojis. Sempre termine com uma pergunta."',
};

export function PainelNeura({ escopo }: { escopo?: Escopo }) {
  const [cfg, setCfg] = useState<NeuraConfig | null>(null);
  const [erro, setErro] = useState('');
  const carregar = () => { setErro(''); api.neuraflow.neura.config().then(setCfg).catch((e) => setErro(e.message)); };
  useEffect(carregar, []);

  if (erro) return <div className="empty" role="alert"><p>Não conseguimos carregar as suas instruções. {erro}</p><Button onClick={carregar}>Tentar de novo</Button></div>;
  if (!cfg) return <div className="skeleton" style={{ height: 320 }} />;
  const escopos = escopo ? [escopo] : ESCOPOS;
  return (
    <>
      {escopos.map((e) => <EditorPrompt key={e} escopo={e} cfg={cfg} onSalvo={setCfg} />)}
      {!escopo && <OpcoesMemoria cfg={cfg} onSalvo={setCfg} />}
      <Memorias escopo={escopo} cfg={cfg} />
    </>
  );
}

function EditorPrompt({ escopo, cfg, onSalvo }: { escopo: Escopo; cfg: NeuraConfig; onSalvo: (c: NeuraConfig) => void }) {
  const toast = useToast();
  const inicial = cfg.prompts[escopo]?.prompt || '';
  const [texto, setTexto] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const max = escopo === 'global' ? cfg.limites.global_max : cfg.limites.produto_max;
  const mudou = texto !== inicial;

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try { onSalvo(await api.neuraflow.neura.salvarPrompt(escopo, texto)); toast('Instruções salvas.', 'success'); }
    catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };

  return (
    <form className="panel" onSubmit={salvar}>
      <div className="row-between">
        <h2>{escopo === 'global' ? 'Instruções para todas as IAs' : `Instruções do ${NOMES_ESCOPO[escopo]}`}</h2>
        {cfg.prompts[escopo]?.atualizado_em && <span className="card-text" style={{ fontSize: 12.5 }}>salvo em {date(cfg.prompts[escopo].atualizado_em!)}</span>}
      </div>
      <p className="card-text" style={{ margin: 0 }}>{DICAS[escopo]}</p>
      <textarea className="input" rows={escopo === 'global' ? 5 : 4} maxLength={max} value={texto}
        aria-label={`Instruções: ${NOMES_ESCOPO[escopo]}`} onChange={(e) => setTexto(e.target.value)} />
      <div className="row-between">
        <span className="card-text" style={{ fontSize: 12.5 }}>{texto.length.toLocaleString('pt-BR')} de {max.toLocaleString('pt-BR')} caracteres no seu plano</span>
        <Button type="submit" size="sm" loading={salvando} disabled={!mudou}>Salvar</Button>
      </div>
    </form>
  );
}

function OpcoesMemoria({ cfg, onSalvo }: { cfg: NeuraConfig; onSalvo: (c: NeuraConfig) => void }) {
  const toast = useToast();
  const core = cfg.limites.memoria.integrada;
  const mudar = async (k: keyof NeuraConfig['opcoes'], v: boolean) => {
    try { onSalvo(await api.neuraflow.neura.opcoes({ [k]: v })); }
    catch (err) { toast((err as Error).message, 'error'); }
  };
  const m = cfg.limites.memoria;
  return (
    <div className="panel">
      <div><h2>Memória da Neura</h2>
        <p className="card-text">A Neura guarda um resumo do que você pede e do que ela fez, e busca as lembranças parecidas com cada pedido novo
          (memória por significado, não por palavra exata). Até {m.max_lembrancas.toLocaleString('pt-BR')} lembranças por produto
          {m.dias ? `, guardadas por ${m.dias} dias` : ', sem prazo para expirar'}.</p></div>
      <div className="setting-row">
        <div><strong>Memória ligada</strong><p className="card-text" style={{ margin: 0 }}>Desligada, a Neura não guarda nem usa lembranças.</p></div>
        <Switch checked={cfg.opcoes.memoria_ativa} onChange={(v: boolean) => mudar('memoria_ativa', v)} label="Memória ligada" />
      </div>
      <div className="setting-row">
        <div><strong>Aprender sozinha</strong><p className="card-text" style={{ margin: 0 }}>Guarda automaticamente cada análise, plano de posts e conversa. Desligado, só guarda o que você fixar.</p></div>
        <Switch checked={cfg.opcoes.aprender_automatico} onChange={(v: boolean) => mudar('aprender_automatico', v)} label="Aprender sozinha" />
      </div>
      <div className="setting-row">
        <div><strong>Memória integrada entre os produtos {!core && <span className="tag tag-cyan" style={{ marginLeft: 6 }}>Core</span>}</strong>
          <p className="card-text" style={{ margin: 0 }}>A NeuraWave lembra do que a NeuraSheet analisou, a NeuraSheet lembra das campanhas, e assim por diante.
            {' '}O NeuraBot, que fala com seus clientes, só usa as lembranças que você fixar.
            {!core && <> Disponível no <Link className="link" to="/planos">plano Core</Link>.</>}</p></div>
        <Switch checked={core && cfg.opcoes.memoria_integrada} disabled={!core}
          onChange={(v: boolean) => mudar('memoria_integrada', v)} label="Memória integrada" />
      </div>
    </div>
  );
}

function Memorias({ escopo, cfg }: { escopo?: Escopo; cfg: NeuraConfig }) {
  const toast = useToast();
  const [filtro, setFiltro] = useState<Escopo | ''>(escopo || '');
  const [busca, setBusca] = useState('');
  const [lista, setLista] = useState<ListaMemorias | null>(null);
  const [erro, setErro] = useState('');
  const [novo, setNovo] = useState('');
  const [novoEscopo, setNovoEscopo] = useState<Escopo>(escopo || 'global');
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback((b = busca) => {
    setErro('');
    api.neuraflow.neura.memorias(filtro || undefined, b).then(setLista).catch((e) => setErro(e.message));
  }, [filtro, busca]);
  useEffect(() => { carregar(); }, [filtro]); // eslint-disable-line react-hooks/exhaustive-deps

  const fixar = async (e: FormEvent) => {
    e.preventDefault();
    if (!novo.trim()) return;
    setSalvando(true);
    try { await api.neuraflow.neura.lembrar(novo.trim(), novoEscopo); setNovo(''); carregar(); toast('A Neura vai lembrar disso.', 'success'); }
    catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };
  const esquecer = async (id: number) => {
    try { await api.neuraflow.neura.esquecer(id); setLista((l) => l && { ...l, itens: l.itens.filter((m) => m.id !== id) }); }
    catch (err) { toast((err as Error).message, 'error'); }
  };
  const limpar = async () => {
    const alvo = filtro ? NOMES_ESCOPO[filtro] : 'todos os produtos';
    if (!confirm(`Apagar todas as lembranças de ${alvo}? Isso não pode ser desfeito.`)) return;
    try { const r = await api.neuraflow.neura.limpar(filtro || undefined); toast(`${r.removidas} lembranças apagadas.`, 'success'); carregar(); }
    catch (err) { toast((err as Error).message, 'error'); }
  };

  return (
    <div className="panel">
      <div className="row-between"><h2><Brain className="icon" /> O que a Neura lembra</h2>
        {!!lista?.itens.length && <Button size="sm" variant="ghost" onClick={limpar}><Trash2 className="icon" />Apagar tudo{filtro ? ` (${NOMES_ESCOPO[filtro]})` : ''}</Button>}</div>
      {!cfg.opcoes.memoria_ativa && <div className="notice notice-warn"><p>A memória está desligada. As lembranças abaixo não estão sendo usadas.</p></div>}

      <form className="row" onSubmit={fixar} style={{ alignItems: 'stretch' }}>
        <input className="input" style={{ flex: '1 1 260px' }} maxLength={1000} value={novo} onChange={(e) => setNovo(e.target.value)}
          placeholder="Fixar uma lembrança. Ex.: Nosso horário é de 9h às 18h, de segunda a sábado." aria-label="Nova lembrança fixa" />
        {!escopo && (
          <select className="input" style={{ flex: '0 0 auto', width: 'auto' }} value={novoEscopo} onChange={(e) => setNovoEscopo(e.target.value as Escopo)} aria-label="Para qual IA">
            {ESCOPOS.map((e) => <option key={e} value={e}>{NOMES_ESCOPO[e]}</option>)}
          </select>
        )}
        <Button type="submit" loading={salvando} disabled={!novo.trim()}><Pin className="icon" />Fixar</Button>
      </form>

      <form className="row" onSubmit={(e) => { e.preventDefault(); carregar(busca); }} style={{ alignItems: 'stretch' }}>
        <input className="input" style={{ flex: '1 1 260px' }} value={busca} onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pelo assunto (ex.: vendas de dezembro)" aria-label="Buscar lembranças" />
        {!escopo && (
          <select className="input" style={{ flex: '0 0 auto', width: 'auto' }} value={filtro} onChange={(e) => setFiltro(e.target.value as Escopo | '')} aria-label="Filtrar por produto">
            <option value="">Todas</option>
            {ESCOPOS.map((e) => <option key={e} value={e}>{NOMES_ESCOPO[e]}{lista?.totais[e] ? ` (${lista.totais[e]})` : ''}</option>)}
          </select>
        )}
        <Button type="submit" variant="ghost"><Search className="icon" />Buscar</Button>
      </form>

      {erro && <div className="empty" role="alert"><p>Não conseguimos carregar as lembranças. {erro}</p><Button size="sm" onClick={() => carregar()}>Tentar de novo</Button></div>}
      {!lista && !erro && <div className="skeleton" style={{ height: 120 }} />}
      {lista && !lista.itens.length && <p className="card-text">Nenhuma lembrança {busca ? 'parecida com essa busca' : 'ainda'}.</p>}
      <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {lista?.itens.map((m) => (
          <li key={m.id} className="list-row" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                <span className="tag tag-muted">{NOMES_ESCOPO[m.produto]}</span>
                {m.fixa && <span className="tag tag-cyan"><Pin className="icon icon-sm" /> fixa</span>}
                <span className="card-text" style={{ fontSize: 12 }}>{date(m.criado_em)}</span>
              </div>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.texto}</p>
            </div>
            <Button variant="text" size="sm" icon aria-label="Esquecer esta lembrança" onClick={() => esquecer(m.id)}><Trash2 className="icon icon-sm" /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

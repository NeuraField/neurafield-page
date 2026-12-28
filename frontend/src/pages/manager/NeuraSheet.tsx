/**
 * NeuraSheet no NeuraManager.
 *   Planilhas  — planilhas guardadas: enviar, criar (do zero ou com IA), editar no navegador, versões, baixar,
 *                organizar, pedir mudanças à IA, analisar e gerar relatório.
 *   Conexões   — de onde vêm os dados: "buscar dados" de um site que o cliente escolhe, ou receber dados que o
 *                site do cliente envia (endereço + token). No Core, a busca pode ser automática.
 *   Análise rápida — manda um arquivo e recebe a análise, sem guardar.
 *   Opções     — como a NeuraSheet organiza os dados.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import {
  ArrowLeft, Copy, Download, FileSpreadsheet, History, Link2, Plus, RefreshCw, Save, Sparkles, Trash2, Upload, Wand2,
} from 'lucide-react';
import { ProdutoPage } from '../../components/manager/ProdutoPage';
import { Button } from '../../components/ui/Button';
import { Switch } from '../../components/ui/Switch';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api, type ApiError } from '../../lib/api';
import { formatarCelula, paraCelula } from '../../lib/celula';
import { bytes, date, salvarArquivo } from '../../lib/format';
import type { AnaliseSheet, OpcoesOrganizar, PrefsSheet } from '../../lib/neuraflow';
import type { Celula, Fonte, ListaFontes, ListaPlanilhas, NovaFonte, Planilha, VersaoPlanilha } from '../../lib/neura';

const ABAS = [
  { id: 'planilhas', label: 'Planilhas' },
  { id: 'conexoes', label: 'Conexões de dados' },
  { id: 'analisar', label: 'Análise rápida' },
  { id: 'preferencias', label: 'Opções da análise' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

// Linhas iguais ficam por padrão: duas vendas iguais no mesmo dia são duas vendas
const PADRAO: PrefsSheet = { usar_ia: true, aparar_textos: true, padronizar_datas: true, remover_duplicados: false };
// Sem saber o que o cliente escolheu, nada vai para a IA
const SEM_SABER: PrefsSheet = { ...PADRAO, usar_ia: false };
const TIPOS = { numero: 'Número', texto: 'Texto', data: 'Data', booleano: 'Sim/Não' } as const;
const ORIGENS = { upload: 'Enviada', criada: 'Criada aqui', ia: 'Criada pela IA', fonte: 'Conexão de dados' } as const;
/** Por que cada versão antiga foi guardada (o que a API manda → o que a pessoa lê). */
const MOTIVOS: Record<string, string> = {
  edicao: 'antes de uma edição', ia: 'antes da mudança com IA', organizada: 'antes de organizar', restaurada: 'antes de restaurar outra versão',
  busca: 'antes de chegarem dados novos', entrada: 'antes de chegarem dados novos',
};
const erroMsg = (e: unknown) => (e as Error).message;
const opcoesOrganizar = (p: PrefsSheet): OpcoesOrganizar => (
  { aparar_textos: p.aparar_textos, padronizar_datas: p.padronizar_datas, remover_duplicados: p.remover_duplicados });

/** Mudanças ainda não salvas da planilha aberta. */
interface Rascunho { p: Planilha; nome: string; colunas: string[]; linhas: Celula[][] }
interface Aberta { id: string; observacao: string }

/** Com mudança não salva, pergunta antes de ir para outra página do site ou de fechar e recarregar a aba do navegador. */
function useAvisoAoSair(rascunho: RefObject<Rascunho | null>) {
  const bloqueio = useBlocker(({ currentLocation, nextLocation }) =>
    rascunho.current !== null && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (bloqueio.state !== 'blocked') return;
    if (confirm('Sua planilha tem mudanças não salvas. Sair e perder essas mudanças?')) bloqueio.proceed(); else bloqueio.reset();
  }, [bloqueio]);
  useEffect(() => {
    const segurar = (e: BeforeUnloadEvent) => { if (rascunho.current) e.preventDefault(); };
    window.addEventListener('beforeunload', segurar);
    return () => window.removeEventListener('beforeunload', segurar);
  }, [rascunho]);
}

function Falha({ texto, onTentar }: { texto: string; onTentar: () => void }) {
  return (
    <div className="notice notice-error sheet-falha" role="alert"><p>{texto}</p>
      <Button variant="ghost" size="sm" onClick={onTentar}>Tentar de novo</Button></div>
  );
}

/** O que o cliente escolheu em Opções. `prefs` null = ainda não sabemos (carregando, ou a busca falhou). */
interface Opcoes { prefs: PrefsSheet | null; erro: boolean; tentar: () => void }
function FalhaOpcoes({ tentar }: Opcoes) {
  return <Falha texto="Não conseguimos carregar as suas opções. Até lá, a análise sai sem IA." onTentar={tentar} />;
}

export default function NeuraSheet() {
  const [aba, setAba] = useState<Aba>('planilhas');
  const [aberta, setAberta] = useState<Aberta | null>(null);
  // Trocar de aba desmonta o editor. O que não foi salvo fica guardado aqui, e ao voltar ele continua de onde parou.
  const rascunho = useRef<Rascunho | null>(null);
  useAvisoAoSair(rascunho);
  const [prefs, setPrefs] = useState<PrefsSheet | null>(null);
  const [erroPrefs, setErroPrefs] = useState(false);
  const [novaBusca, setNovaBusca] = useState(false);

  const lerPrefs = () => {
    setErroPrefs(false);
    api.neuraflow.preferencias.ler<PrefsSheet>('neurasheet').then((p) => setPrefs({ ...PADRAO, ...p })).catch(() => setErroPrefs(true));
  };
  useEffect(lerPrefs, []);
  const opcoes: Opcoes = { prefs, erro: erroPrefs, tentar: lerPrefs };

  return (
    <ProdutoPage slug="neurasheet" nome="NeuraSheet" abas={ABAS} aba={aba} onAba={(a) => { setNovaBusca(false); setAba(a); }}
      subtitulo="Suas planilhas num só lugar: envie, edite, peça à Neura para criar ou analisar, e conecte aos seus sistemas.">
      {aba === 'planilhas' && <Planilhas opcoes={opcoes} aberta={aberta} setAberta={setAberta} rascunho={rascunho} onBuscarDados={() => { setNovaBusca(true); setAba('conexoes'); }} />}
      {aba === 'conexoes' && <Conexoes abrirBusca={novaBusca} />}
      {aba === 'analisar' && <Analisar opcoes={opcoes} />}
      {aba === 'preferencias' && (prefs ? <Preferencias prefs={prefs} onSalvo={setPrefs} />
        : erroPrefs ? <FalhaOpcoes {...opcoes} /> : <div className="skeleton" style={{ height: 320 }} aria-label="Carregando as opções" />)}
    </ProdutoPage>
  );
}

// ─── Planilhas ──────────────────────────────────────────────
function Planilhas({ opcoes, aberta, setAberta, rascunho, onBuscarDados }: {
  opcoes: Opcoes; aberta: Aberta | null; setAberta: (a: Aberta | null) => void; rascunho: RefObject<Rascunho | null>; onBuscarDados: () => void;
}) {
  const toast = useToast();
  const [lista, setLista] = useState<ListaPlanilhas | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState<'' | 'subir' | 'nova' | 'ia'>('');
  const [pedido, setPedido] = useState('');

  const carregar = useCallback(() => { setErro(''); api.neuraflow.sheet.planilhas().then(setLista).catch((e) => setErro(erroMsg(e))); }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const abrir = (p: Planilha) => setAberta({ id: p.id, observacao: p.observacoes || '' });

  const subir = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    const f = new FormData(); f.append('arquivo', arquivo);
    setOcupado('subir');
    try { abrir(await api.neuraflow.sheet.subir(f)); toast('Planilha guardada.', 'success'); }
    catch (e) { toast(erroMsg(e), 'error'); } finally { setOcupado(''); }
  };
  const nova = async () => {
    setOcupado('nova');
    try { abrir(await api.neuraflow.sheet.nova('Nova planilha')); } catch (e) { toast(erroMsg(e), 'error'); } finally { setOcupado(''); }
  };
  const criarComIa = async (e: FormEvent) => {
    e.preventDefault();
    setOcupado('ia');
    try { const p = await api.neuraflow.sheet.criarComIa(pedido.trim()); setPedido(''); abrir(p); }
    catch (err) { toast(erroMsg(err), 'error'); } finally { setOcupado(''); }
  };

  if (aberta) {
    return <Editor key={aberta.id} id={aberta.id} opcoes={opcoes} observacao={aberta.observacao} rascunho={rascunho}
      onFechar={() => { rascunho.current = null; setAberta(null); carregar(); }} />;
  }

  const u = lista?.uso;
  const cheio = !!u && u.arquivos >= u.max_arquivos;
  const quaseSemEspaco = !!u?.max_total_mb && u.bytes > 0.9 * u.max_total_mb * 1024 ** 2;
  return (
    <>
      <div className="panel">
        <div className="row-between"><h2>Comece uma planilha</h2>
          <Button variant="ghost" onClick={onBuscarDados}><Link2 className="icon" />Buscar dados · de onde?</Button></div>
        {cheio && <div className="notice notice-warn"><p>Você chegou ao limite de {u!.max_arquivos} planilhas do seu plano. Apague alguma ou
          mude para o <Link className="link" to="/planos">Core</Link>.</p></div>}
        {quaseSemEspaco && <div className="notice notice-warn"><p>Seu espaço para planilhas está acabando. Apague as que você não usa mais.
          Quando falta espaço, as versões mais antigas são apagadas primeiro.</p></div>}
        <div className="option-grid">
          <label className={`option sheet-arquivo${cheio ? ' muted' : ''}`} style={{ cursor: cheio ? 'not-allowed' : 'pointer' }}>
            <Upload className="icon" /><strong>{ocupado === 'subir' ? 'Enviando…' : 'Enviar arquivo'}</strong>
            <span className="card-text">.xlsx ou .csv, até {u?.max_mb ?? '—'} MB</span>
            <input type="file" accept=".xlsx,.csv" className="sr-only" disabled={cheio || !!ocupado}
              onChange={(e) => { subir(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <button type="button" className="option" onClick={nova} disabled={cheio || !!ocupado}>
            <Plus className="icon" /><strong>{ocupado === 'nova' ? 'Criando…' : 'Planilha em branco'}</strong>
            <span className="card-text">Preencha aqui mesmo, como numa planilha comum</span>
          </button>
        </div>
        <form className="field" onSubmit={criarComIa}>
          <label htmlFor="ns-criar">Ou peça para a Neura montar</label>
          <div className="row" style={{ alignItems: 'stretch' }}>
            <input id="ns-criar" className="input" style={{ flex: '1 1 280px' }} minLength={3} maxLength={2000} value={pedido}
              onChange={(e) => setPedido(e.target.value)} placeholder="Ex.: controle de estoque com produto, quantidade, custo e fornecedor" />
            <Button type="submit" loading={ocupado === 'ia'} disabled={cheio || pedido.trim().length < 3}><Sparkles className="icon" />Criar com IA</Button>
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="row-between"><h2>Suas planilhas</h2>
          {u && <span className="card-text" style={{ fontSize: 13 }}>{u.arquivos} de {u.max_arquivos} · {bytes(u.bytes)}{u.max_total_mb ? ` de ${u.max_total_mb} MB` : ''} usados,
            contando as versões · guarda até {u.versoes} versões de cada</span>}</div>
        {erro && <Falha texto={erro} onTentar={carregar} />}
        {!lista && !erro && <div className="skeleton" style={{ height: 120 }} />}
        {lista && !lista.itens.length && <p className="card-text">Nenhuma planilha ainda. Envie um arquivo ou crie uma acima.</p>}
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {lista?.itens.map((p) => (
            <li key={p.id}>
              <button type="button" className="list-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => setAberta({ id: p.id, observacao: '' })}>
                <span className="icone-quadro" style={{ width: 42, height: 42 }}><FileSpreadsheet className="icon" /></span>
                <div style={{ flex: 1, minWidth: 0 }}><strong>{p.nome}</strong>
                  <div className="card-text" style={{ fontSize: 12.5 }}>
                    {p.linhas.toLocaleString('pt-BR')} linhas · {p.colunas} colunas · {ORIGENS[p.origem]} · versão {p.versao} · atualizada {date(p.atualizado_em)}
                  </div></div>
                <span className="tag tag-muted">{bytes(p.tamanho)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

const POR_PAGINA = 100;

/**
 * Uma célula. Enquanto há foco, o campo mostra exatamente o que a pessoa digitou; a planilha recebe o texto inteiro
 * convertido a cada tecla. Se o campo mostrasse o valor convertido, "12,0" viraria "12" no meio da digitação de 12,05.
 */
const CampoCelula = memo(function CampoCelula({ valor, i, j, rotulo, onMudar }: {
  valor: Celula | undefined; i: number; j: number; rotulo: string; onMudar: (i: number, j: number, v: Celula) => void;
}) {
  const [digitado, setDigitado] = useState<string | null>(null);
  return (
    <input className="input sheet-celula" value={digitado ?? formatarCelula(valor)} aria-label={rotulo}
      onChange={(e) => { setDigitado(e.target.value); onMudar(i, j, paraCelula(e.target.value)); }} onBlur={() => setDigitado(null)} />
  );
});

function Editor({ id, opcoes: escolhas, observacao, rascunho, onFechar }: {
  id: string; opcoes: Opcoes; observacao: string; rascunho: RefObject<Rascunho | null>; onFechar: () => void;
}) {
  const toast = useToast();
  const { play } = useSound();
  const prefs = escolhas.prefs ?? SEM_SABER;
  const esperando = !escolhas.prefs && !escolhas.erro;
  const [inicial] = useState(() => (rascunho.current?.p.id === id ? rascunho.current : null));
  const [p, setP] = useState<Planilha | null>(inicial?.p ?? null);
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [colunas, setColunas] = useState<string[]>(inicial?.colunas ?? []);
  const [linhas, setLinhas] = useState<Celula[][]>(inicial?.linhas ?? []);
  const [sujo, setSujo] = useState(!!inicial);
  const [erro, setErro] = useState('');
  const edicoes = useRef(0);     // conta as mudanças, para saber se a pessoa continuou digitando enquanto salvava
  const [pagina, setPagina] = useState(0);
  const [ocupado, setOcupado] = useState('');
  const [versoes, setVersoes] = useState<VersaoPlanilha[] | null>(null);
  const [pedido, setPedido] = useState('');
  const [pergunta, setPergunta] = useState('');
  const [analise, setAnalise] = useState<AnaliseSheet | null>(null);
  const [aviso, setAviso] = useState(observacao);

  const aplicar = useCallback((x: Planilha) => {
    setP(x); setNome(x.nome); setColunas([...x.dados.colunas]); setLinhas(x.dados.linhas.map((l) => [...l])); setSujo(false);
  }, []);
  const abrir = useCallback(() => {
    setErro(''); api.neuraflow.sheet.abrir(id).then(aplicar).catch((e) => setErro(erroMsg(e)));
  }, [id, aplicar]);
  useEffect(() => { if (!inicial) abrir(); }, [inicial, abrir]);
  useEffect(() => { rascunho.current = sujo && p ? { p, nome, colunas, linhas } : null; }, [rascunho, sujo, p, nome, colunas, linhas]);
  const marcar = useCallback(() => { edicoes.current += 1; setSujo(true); }, []);

  const paginas = Math.max(1, Math.ceil(linhas.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas - 1);     // apagar linhas ou restaurar pode deixar menos páginas
  const visiveis = useMemo(() => linhas.slice(atual * POR_PAGINA, (atual + 1) * POR_PAGINA), [linhas, atual]);
  // Estas trocam a planilha inteira: o que fosse digitado durante a espera seria perdido
  const bloqueada = ['organizar', 'ia', 'restaurar'].includes(ocupado);

  const tarefa = async (nomeTarefa: string, fn: () => Promise<void>) => {
    setOcupado(nomeTarefa);
    try { await fn(); } catch (e) { play('error'); toast(erroMsg(e), 'error'); } finally { setOcupado(''); }
  };
  const garantirSalvo = async () => {
    if (!sujo || !p) return;
    const antes = edicoes.current;
    const enviar = (versao?: number) => api.neuraflow.sheet.salvar(id, { nome, colunas, linhas, versao });
    let salva: Planilha;
    try { salva = await enviar(p.versao); } catch (e) {
      // A planilha mudou por outro lado (busca automática, outra aba): quem decide é a pessoa
      if ((e as ApiError).status !== 409 || !confirm('Esta planilha recebeu mudanças de outro lugar enquanto você editava. Salvar a sua '
        + 'por cima? A outra fica guardada em "Versões anteriores".')) throw e;
      salva = await enviar();
    }
    if (edicoes.current !== antes) { setP(salva); return; }     // continuou digitando: não passa por cima, só falta salvar de novo
    rascunho.current = null;
    aplicar(salva);
  };

  const salvar = () => tarefa('salvar', async () => { await garantirSalvo(); setVersoes(null); toast('Planilha salva.', 'success'); });
  const mudarCelula = useCallback((i: number, j: number, v: Celula) => {
    setLinhas((ls) => { const n = [...ls]; n[i] = [...n[i]]; n[i][j] = v; return n; }); marcar();
  }, [marcar]);
  const mudarColuna = (j: number, v: string) => { setColunas((c) => c.map((x, k) => (k === j ? v : x))); marcar(); };
  const addLinha = () => { setLinhas((ls) => [...ls, colunas.map(() => null)]); setPagina(Math.floor(linhas.length / POR_PAGINA)); marcar(); };
  const addColuna = () => {
    let n = colunas.length + 1; while (colunas.includes(`Coluna ${n}`)) n += 1;
    setColunas((c) => [...c, `Coluna ${n}`]); setLinhas((ls) => ls.map((l) => [...l, null])); marcar();
  };
  const tirarLinha = (i: number) => { setLinhas((ls) => ls.filter((_, k) => k !== i)); marcar(); };
  const tirarColuna = (j: number) => {
    if (!confirm(`Apagar a coluna "${colunas[j]}"?`)) return;
    setColunas((c) => c.filter((_, k) => k !== j)); setLinhas((ls) => ls.map((l) => l.filter((_, k) => k !== j))); marcar();
  };

  const baixar = (formato: 'xlsx' | 'csv') => tarefa(formato, async () => {
    await garantirSalvo(); const { blob, nome: n } = await api.neuraflow.sheet.baixar(id, formato); salvarArquivo(blob, n || `${nome}.${formato}`);
  });
  const relatorio = () => tarefa('relatorio', async () => {
    await garantirSalvo(); const { blob, nome: n } = await api.neuraflow.sheet.relatorioGuardada(id, opcoesOrganizar(prefs)); salvarArquivo(blob, n || 'relatorio.xlsx');
  });
  const organizar = () => tarefa('organizar', async () => {
    const opcoes = opcoesOrganizar(prefs);
    if (opcoes.remover_duplicados) {
      const iguais = linhas.length - new Set(linhas.map((l) => JSON.stringify(l))).size;
      opcoes.remover_duplicados = iguais > 0 && confirm(`Há ${iguais} linha(s) repetida(s). Clique em OK para apagar as repetidas ou em `
        + 'Cancelar para organizar sem apagar nenhuma.');
    }
    await garantirSalvo();
    const r = await api.neuraflow.sheet.organizar(id, opcoes); aplicar(r); setVersoes(null);
    setAviso(r.alteracoes?.length ? `Planilha organizada. ${r.alteracoes.join(' ')} A versão anterior ficou guardada.`
      : 'Está tudo em ordem: nada precisou mudar.');
  });
  const alterarComIa = (e: FormEvent) => {
    e.preventDefault();
    tarefa('ia', async () => {
      await garantirSalvo();
      const r = await api.neuraflow.sheet.alterarComIa(id, pedido.trim()); aplicar(r); setPedido(''); setVersoes(null);
      setAviso(r.observacoes || 'Pronto. A versão anterior ficou guardada, se quiser voltar.'); play('submit');
    });
  };
  const analisar = (e: FormEvent) => {
    e.preventDefault();
    tarefa('analisar', async () => {
      await garantirSalvo();
      const f = new FormData(); f.append('usar_ia', String(prefs.usar_ia)); if (pergunta.trim()) f.append('pergunta', pergunta.trim());
      setAnalise(await api.neuraflow.sheet.analisarGuardada(id, f)); play('submit');
    });
  };
  const verVersoes = () => tarefa('versoes', async () => { setVersoes(await api.neuraflow.sheet.versoes(id)); });
  const restaurar = (v: VersaoPlanilha) => {
    if (sujo && !confirm('Você tem mudanças não salvas. Restaurar mesmo assim?')) return;
    tarefa('restaurar', async () => { aplicar(await api.neuraflow.sheet.restaurar(id, v.id)); setVersoes(null); toast(`Versão ${v.versao} restaurada.`, 'success'); });
  };
  const apagar = () => {
    if (!confirm(`Apagar "${nome}" e todas as versões? Isso não pode ser desfeito.`)) return;
    tarefa('apagar', async () => { await api.neuraflow.sheet.apagar(id); toast('Planilha apagada.', 'success'); onFechar(); });
  };
  const fechar = () => { if (!sujo || confirm('Sair sem salvar as mudanças?')) onFechar(); };

  if (!p) {
    return (
      <div className="panel">
        <div><Button variant="text" size="sm" onClick={onFechar}><ArrowLeft className="icon" />Voltar para a lista</Button></div>
        {erro ? <Falha texto={erro} onTentar={abrir} /> : <div className="skeleton" style={{ height: 420 }} aria-label="Abrindo a planilha" />}
      </div>
    );
  }
  return (
    <>
      <div className="panel">
        <div className="row-between">
          <div className="row" style={{ flex: '1 1 300px' }}>
            <Button variant="text" size="sm" icon aria-label="Voltar para a lista" onClick={fechar}><ArrowLeft className="icon" /></Button>
            <input className="input" style={{ flex: 1, fontWeight: 600 }} maxLength={120} value={nome} aria-label="Nome da planilha" disabled={bloqueada}
              onChange={(e) => { setNome(e.target.value); marcar(); }} />
          </div>
          <div className="row">
            <Button onClick={salvar} loading={ocupado === 'salvar'} disabled={!sujo}><Save className="icon" />{sujo ? 'Salvar' : 'Salvo'}</Button>
            <Button variant="ghost" onClick={() => baixar('xlsx')} loading={ocupado === 'xlsx'}><Download className="icon" />Excel</Button>
            <Button variant="ghost" onClick={() => baixar('csv')} loading={ocupado === 'csv'}>CSV</Button>
          </div>
        </div>
        <p className="card-text" style={{ margin: 0, fontSize: 12.5 }}>
          {linhas.length.toLocaleString('pt-BR')} linhas · {colunas.length} colunas · versão {p.versao} · {ORIGENS[p.origem]}
          {sujo && <strong> · mudanças não salvas</strong>}
        </p>
        {aviso && <div className="notice notice-success" role="status"><p>{aviso}</p></div>}

        <div className="table-wrap sheet-tabela" inert={bloqueada} aria-busy={bloqueada}>
          <table className="table" style={{ fontSize: 13 }}>
            <thead><tr>
              <th style={{ width: 44 }} aria-label="Linha" />
              {colunas.map((c, j) => (
                <th key={j} style={{ minWidth: 140 }}>
                  <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                    <input className="input" style={{ fontWeight: 600, padding: '4px 8px' }} value={c} aria-label={`Nome da coluna ${j + 1}`}
                      onChange={(e) => mudarColuna(j, e.target.value)} />
                    <Button variant="text" size="sm" icon aria-label={`Apagar coluna ${c}`} onClick={() => tirarColuna(j)}><Trash2 className="icon icon-sm" /></Button>
                  </div>
                </th>
              ))}
              <th><Button variant="text" size="sm" onClick={addColuna}><Plus className="icon icon-sm" />Coluna</Button></th>
            </tr></thead>
            <tbody>
              {visiveis.map((l, k) => {
                const i = atual * POR_PAGINA + k;
                return (
                  <tr key={i}>
                    <td className="card-text">{i + 1}</td>
                    {colunas.map((c, j) => (
                      <td key={j} style={{ padding: 2 }}>
                        <CampoCelula valor={l[j]} i={i} j={j} rotulo={`${c}, linha ${i + 1}`} onMudar={mudarCelula} />
                      </td>
                    ))}
                    <td><Button variant="text" size="sm" icon aria-label={`Apagar linha ${i + 1}`} onClick={() => tirarLinha(i)}><Trash2 className="icon icon-sm" /></Button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="row-between">
          <Button variant="ghost" size="sm" onClick={addLinha} disabled={bloqueada}><Plus className="icon" />Linha</Button>
          {paginas > 1 && (
            <div className="row">
              <Button variant="ghost" size="sm" disabled={atual === 0} onClick={() => setPagina(atual - 1)}>Anterior</Button>
              <span className="card-text" style={{ fontSize: 13 }}>Página {atual + 1} de {paginas}</span>
              <Button variant="ghost" size="sm" disabled={atual >= paginas - 1} onClick={() => setPagina(atual + 1)}>Próxima</Button>
            </div>
          )}
        </div>
      </div>

      <div className="two-col">
        <div className="col-main">
          <form className="panel" onSubmit={alterarComIa}>
            <h2><Wand2 className="icon" /> Pedir uma mudança à Neura</h2>
            <p className="card-text" style={{ margin: 0 }}>Funciona em planilhas de até 300 linhas. A versão atual fica guardada.</p>
            <div className="row" style={{ alignItems: 'stretch' }}>
              <input className="input" style={{ flex: '1 1 260px' }} minLength={3} maxLength={2000} value={pedido} onChange={(e) => setPedido(e.target.value)}
                placeholder="Ex.: adicione uma coluna de margem (preço − custo) e ordene pela maior" aria-label="O que mudar" />
              <Button type="submit" loading={ocupado === 'ia'} disabled={pedido.trim().length < 3}><Sparkles className="icon" />Aplicar</Button>
            </div>
          </form>
          <form className="panel" onSubmit={analisar}>
            <h2>Analisar esta planilha</h2>
            {escolhas.erro && <FalhaOpcoes {...escolhas} />}
            <div className="row" style={{ alignItems: 'stretch' }}>
              <input className="input" style={{ flex: '1 1 260px' }} maxLength={500} value={pergunta} onChange={(e) => setPergunta(e.target.value)}
                placeholder="Pergunta opcional. Ex.: qual cliente comprou mais?" aria-label="Pergunta sobre os dados" />
              <Button type="submit" loading={ocupado === 'analisar'} disabled={esperando}><Sparkles className="icon" />Analisar</Button>
            </div>
          </form>
          {analise && <ResultadoAnalise analise={analise} />}
        </div>
        <div className="col-side">
          <div className="panel">
            <h2>Ferramentas</h2>
            <Button variant="ghost" block onClick={organizar} loading={ocupado === 'organizar'} disabled={!escolhas.prefs}><Wand2 className="icon" />Organizar (limpar e padronizar)</Button>
            <Button variant="ghost" block onClick={relatorio} loading={ocupado === 'relatorio'} disabled={esperando}><FileSpreadsheet className="icon" />Relatório em Excel</Button>
            <Button variant="ghost" block onClick={verVersoes} loading={ocupado === 'versoes'}><History className="icon" />Versões anteriores</Button>
            <Button variant="danger" block onClick={apagar} loading={ocupado === 'apagar'}><Trash2 className="icon" />Apagar planilha</Button>
          </div>
          {versoes && (
            <div className="panel">
              <h2>Versões</h2>
              {!versoes.length && <p className="card-text">Ainda não há versões anteriores.</p>}
              <ul style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {versoes.map((v) => (
                  <li key={v.id} className="list-row">
                    <div style={{ flex: 1 }}><strong>Versão {v.versao}</strong>
                      <div className="card-text" style={{ fontSize: 12 }}>{date(v.criado_em)} · {MOTIVOS[v.motivo] || v.motivo} · {v.linhas.toLocaleString('pt-BR')} linhas</div></div>
                    <Button size="sm" variant="ghost" onClick={() => restaurar(v)} loading={ocupado === 'restaurar'}>Restaurar</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Conexões de dados ──────────────────────────────────────
function Conexoes({ abrirBusca }: { abrirBusca: boolean }) {
  const toast = useToast();
  const [lista, setLista] = useState<ListaFontes | null>(null);
  const [erro, setErro] = useState('');
  const [planilhas, setPlanilhas] = useState<ListaPlanilhas | null>(null);
  const [form, setForm] = useState<NovaFonte | null>(abrirBusca ? { tipo: 'busca', nome: '', url: '', modo: 'substituir' } : null);
  const [criada, setCriada] = useState<Fonte | null>(null);
  const [ocupado, setOcupado] = useState('');

  const carregar = useCallback(() => {
    setErro('');
    api.neuraflow.sheet.fontes().then(setLista).catch((e) => setErro(erroMsg(e)));
    api.neuraflow.sheet.planilhas().then(setPlanilhas).catch(() => {});
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const criar = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setOcupado('criar');
    try {
      const f = await api.neuraflow.sheet.criarFonte({ ...form, planilha_id: form.planilha_id || null, a_cada_horas: form.a_cada_horas || null });
      setForm(null); carregar();
      if (f.tipo === 'entrada') setCriada(f); else toast('Conexão criada. Clique em "Buscar dados agora" para trazer os dados.', 'success');
    } catch (err) { toast(erroMsg(err), 'error'); } finally { setOcupado(''); }
  };
  const buscar = async (f: Fonte) => {
    setOcupado(f.id);
    try { const r = await api.neuraflow.sheet.buscarFonte(f.id); toast(`${r.linhas_recebidas} linhas recebidas em "${r.planilha.nome}".`, 'success'); carregar(); }
    catch (err) { toast(erroMsg(err), 'error'); carregar(); } finally { setOcupado(''); }
  };
  const apagar = async (f: Fonte) => {
    if (!confirm(`Apagar a conexão "${f.nome}"? A planilha continua guardada.`)) return;
    try { await api.neuraflow.sheet.apagarFonte(f.id); carregar(); } catch (err) { toast(erroMsg(err), 'error'); }
  };
  const copiar = (t: string) => navigator.clipboard.writeText(t).then(() => toast('Copiado.', 'success'));

  const cheio = !!lista && lista.itens.length >= lista.max_fontes;
  const nomePlanilha = (pid: string) => planilhas?.itens.find((p) => p.id === pid)?.nome || 'planilha';
  return (
    <>
      {criada && criada.token && (
        <div className="panel" style={{ borderColor: 'var(--accent)' }}>
          <h2>Endereço criado: guarde o token agora</h2>
          <p className="card-text" style={{ margin: 0 }}>O token aparece só esta vez. Configure seu site ou sistema para enviar os dados (JSON ou CSV) assim:</p>
          <div className="field"><span className="field-label">Endereço</span>
            <div className="row"><code className="code" style={{ flex: 1, overflowWrap: 'anywhere' }}>{criada.url}</code>
              <Button size="sm" variant="ghost" onClick={() => copiar(criada.url)}><Copy className="icon" />Copiar</Button></div></div>
          <div className="field"><span className="field-label">Token</span>
            <div className="row"><code className="code" style={{ flex: 1, overflowWrap: 'anywhere' }}>{criada.token}</code>
              <Button size="sm" variant="ghost" onClick={() => copiar(criada.token!)}><Copy className="icon" />Copiar</Button></div></div>
          <pre className="code" style={{ whiteSpace: 'pre-wrap', fontSize: 12.5 }}>{`curl -X POST "${criada.url}" \\
  -H "Authorization: Bearer ${criada.token}" \\
  -H "Content-Type: application/json" \\
  -d '[{"data":"2026-12-01","cliente":"Ana","valor":120.5}]'`}</pre>
          <div><Button size="sm" onClick={() => setCriada(null)}>Já guardei</Button></div>
        </div>
      )}

      <div className="panel">
        <div className="row-between"><h2>De onde vêm seus dados</h2>
          {lista && <span className="card-text" style={{ fontSize: 13 }}>{lista.itens.length} de {lista.max_fontes} conexões no seu plano</span>}</div>
        <p className="card-text" style={{ margin: 0 }}>Duas formas de levar dados para a NeuraSheet sem enviar arquivo:</p>
        <div className="option-grid">
          <button type="button" className="option" disabled={cheio} onClick={() => setForm({ tipo: 'busca', nome: '', url: '', modo: 'substituir' })}>
            <RefreshCw className="icon" /><strong>Buscar dados de um site</strong>
            <span className="card-text">Você escolhe o endereço (que devolve JSON ou CSV) e clica em “Buscar dados” quando quiser.
              {lista?.busca_automatica ? ' Também pode buscar sozinha a cada X horas.' : ' Busca automática no plano Core.'}</span>
          </button>
          <button type="button" className="option" disabled={cheio} onClick={() => setForm({ tipo: 'entrada', nome: '', modo: 'acrescentar' })}>
            <Upload className="icon" /><strong>Receber dados do seu site</strong>
            <span className="card-text">A NF cria um endereço e um token. Seu site ou sistema envia os dados para lá sempre que quiser.</span>
          </button>
        </div>
        {cheio && <div className="notice notice-warn"><p>Limite de conexões do plano atingido. Mais conexões no <Link className="link" to="/planos">Core</Link>.</p></div>}
      </div>

      {form && (
        <form className="panel" onSubmit={criar}>
          <h2>{form.tipo === 'busca' ? 'Buscar dados: de onde?' : 'Receber dados do seu site'}</h2>
          <div className="form-grid">
            <div className="field"><label htmlFor="f-nome">Nome da conexão</label>
              <input id="f-nome" className="input" required maxLength={80} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder={form.tipo === 'busca' ? 'Ex.: Pedidos da loja' : 'Ex.: Vendas do site'} /></div>
            <div className="field"><label htmlFor="f-planilha">Guardar em</label>
              <select id="f-planilha" className="input" value={form.planilha_id || ''} onChange={(e) => setForm({ ...form, planilha_id: e.target.value || null })}>
                <option value="">Uma planilha nova</option>
                {planilhas?.itens.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select></div>
          </div>
          {form.tipo === 'busca' && (
            <>
              <div className="field"><label htmlFor="f-url">Endereço (https) que devolve os dados em JSON ou CSV</label>
                <input id="f-url" className="input" type="url" required pattern="https://.*" maxLength={2000} value={form.url || ''}
                  onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://seusite.com.br/api/pedidos.json" />
                <span className="field-hint">Só endereços públicos com https. Por segurança, a NF não segue redirecionamentos.</span></div>
              <div className="field"><label htmlFor="f-auth">Autorização (opcional)</label>
                <input id="f-auth" className="input" type="password" autoComplete="off" maxLength={2000} value={form.autorizacao || ''}
                  onChange={(e) => setForm({ ...form, autorizacao: e.target.value })} placeholder='Ex.: Bearer abc123' />
                <span className="field-hint">Guardada criptografada e nunca mostrada de novo.</span></div>
            </>
          )}
          <div className="form-grid">
            <div className="field"><label htmlFor="f-modo">Quando chegarem dados novos</label>
              <select id="f-modo" className="input" value={form.modo} onChange={(e) => setForm({ ...form, modo: e.target.value as NovaFonte['modo'] })}>
                <option value="substituir">Substituir o conteúdo da planilha</option>
                <option value="acrescentar">Acrescentar no final</option>
              </select></div>
            {form.tipo === 'busca' && (
              <div className="field"><label htmlFor="f-horas">Buscar sozinha</label>
                <select id="f-horas" className="input" disabled={!lista?.busca_automatica} value={form.a_cada_horas || ''}
                  onChange={(e) => setForm({ ...form, a_cada_horas: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Não, só quando eu clicar</option>
                  {[1, 6, 12, 24, 168].map((h) => <option key={h} value={h}>{h === 168 ? 'Toda semana' : h === 24 ? 'Todo dia' : `A cada ${h} h`}</option>)}
                </select>
                {!lista?.busca_automatica && <span className="field-hint">Disponível no plano Core.</span>}</div>
            )}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setForm(null)}>Cancelar</Button>
            <Button type="submit" loading={ocupado === 'criar'}>Criar conexão</Button>
          </div>
        </form>
      )}

      <div className="panel">
        <h2>Suas conexões</h2>
        {erro && <Falha texto={erro} onTentar={carregar} />}
        {!lista && !erro && <div className="skeleton" style={{ height: 100 }} />}
        {lista && !lista.itens.length && <p className="card-text">Nenhuma conexão ainda.</p>}
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {lista?.itens.map((f) => (
            <li key={f.id} className="list-row" style={{ flexWrap: 'wrap' }}>
              <span className="icone-quadro" style={{ width: 42, height: 42 }}>{f.tipo === 'busca' ? <RefreshCw className="icon" /> : <Upload className="icon" />}</span>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}><strong>{f.nome}</strong>
                <div className="card-text" style={{ fontSize: 12.5, overflowWrap: 'anywhere' }}>
                  {f.tipo === 'busca' ? `Busca em ${f.url}` : `Recebe em ${f.url}`} · vai para “{nomePlanilha(f.planilha_id)}” · {f.modo}
                  {f.a_cada_horas ? ` · automática a cada ${f.a_cada_horas} h` : ''}</div>
                <div className="card-text" style={{ fontSize: 12 }}>
                  {f.ultima_execucao ? `Última vez: ${date(f.ultima_execucao)} · ${f.ultimo_status}` : 'Ainda não recebeu dados'}</div></div>
              {f.tipo === 'busca' && <Button size="sm" onClick={() => buscar(f)} loading={ocupado === f.id}><RefreshCw className="icon" />Buscar dados agora</Button>}
              {f.tipo === 'entrada' && <Button size="sm" variant="ghost" onClick={() => copiar(f.url)}><Copy className="icon" />Copiar endereço</Button>}
              <Button size="sm" variant="text" icon aria-label={`Apagar conexão ${f.nome}`} onClick={() => apagar(f)}><Trash2 className="icon icon-sm" /></Button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

// ─── Análise rápida (arquivo sem guardar) ───────────────────
function formulario(arquivo: File, prefs: PrefsSheet, pergunta: string) {
  const f = new FormData();
  f.append('arquivo', arquivo);
  f.append('usar_ia', String(prefs.usar_ia));
  if (pergunta.trim()) f.append('pergunta', pergunta.trim());
  f.append('aparar_textos', String(prefs.aparar_textos));
  f.append('padronizar_datas', String(prefs.padronizar_datas));
  f.append('remover_duplicados', String(prefs.remover_duplicados));
  return f;
}

function Analisar({ opcoes }: { opcoes: Opcoes }) {
  const prefs = opcoes.prefs ?? SEM_SABER;
  const esperando = !opcoes.prefs && !opcoes.erro;
  const toast = useToast();
  const { play } = useSound();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [pergunta, setPergunta] = useState('');
  const [analise, setAnalise] = useState<AnaliseSheet | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [baixando, setBaixando] = useState(false);

  const analisar = async (e: FormEvent) => {
    e.preventDefault();
    if (!arquivo) return;
    setAnalisando(true); setAnalise(null);
    try { setAnalise(await api.neuraflow.sheet.analisar(formulario(arquivo, prefs, pergunta))); play('submit'); }
    catch (err) { play('error'); toast(erroMsg(err), 'error'); } finally { setAnalisando(false); }
  };
  const baixar = async () => {
    if (!arquivo) return;
    setBaixando(true);
    try {
      const { blob, nome } = await api.neuraflow.sheet.relatorio(formulario(arquivo, prefs, pergunta));
      salvarArquivo(blob, nome || 'relatorio-neurasheet.xlsx'); toast('Relatório baixado.', 'success');
    } catch (err) { toast(erroMsg(err), 'error'); } finally { setBaixando(false); }
  };

  return (
    <>
      <form className="panel" onSubmit={analisar}>
        <h2>Análise rápida</h2>
        <p className="card-text" style={{ margin: 0 }}>O arquivo não fica guardado. Para editar e acompanhar versões, use a aba Planilhas.</p>
        <label className="field sheet-arquivo" style={{ cursor: 'pointer' }}>
          <span className="row" style={{ padding: 18, border: '1px dashed var(--border)', borderRadius: 'var(--radius)', justifyContent: 'center' }}>
            {arquivo ? <><FileSpreadsheet className="icon" /><strong>{arquivo.name}</strong></> : <><Upload className="icon" />Escolha um arquivo .xlsx ou .csv</>}
          </span>
          <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => { setArquivo(e.target.files?.[0] || null); setAnalise(null); }} />
        </label>
        <div className="field"><label htmlFor="ns-pergunta">Quer perguntar algo sobre os dados? (opcional)</label>
          <input id="ns-pergunta" className="input" maxLength={500} value={pergunta} onChange={(e) => setPergunta(e.target.value)}
            placeholder="Ex.: Qual produto vendeu mais no último mês?" /></div>
        {opcoes.erro && <FalhaOpcoes {...opcoes} />}
        <div className="row-between">
          <span className="card-text" style={{ fontSize: 13 }}>{esperando ? 'Carregando as suas opções…' : <>{prefs.usar_ia ? 'Com análise da IA' : 'Sem IA'} · ajuste em “Opções da análise”</>}</span>
          <div className="row">
            {analise && <Button variant="ghost" onClick={baixar} loading={baixando}><Download className="icon" />Relatório em Excel</Button>}
            <Button type="submit" loading={analisando} disabled={!arquivo || esperando}><Sparkles className="icon" />Analisar</Button>
          </div>
        </div>
      </form>
      {analise && <ResultadoAnalise analise={analise} />}
    </>
  );
}

function ResultadoAnalise({ analise }: { analise: AnaliseSheet }) {
  const p = analise.perfil;
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{p.linhas}</b><span>linhas</span></div>
        <div className="stat"><b>{p.colunas}</b><span>colunas</span></div>
        <div className="stat"><b>{analise.duplicados.duplicadas}</b><span>linhas duplicadas</span></div>
        <div className="stat"><b>{p.problemas.length}</b><span>alertas</span></div>
      </div>
      {analise.insights && (
        <div className="panel">
          <h2>O que a Neura encontrou</h2>
          <p>{analise.insights.resumo}</p>
          {analise.insights.resposta_pergunta && (
            <div className="notice notice-success"><p><strong>Sua pergunta:</strong> {analise.insights.resposta_pergunta}</p></div>
          )}
          <div className="form-grid">
            <Lista titulo="Destaques" itens={analise.insights.destaques} />
            <Lista titulo="Sugestões" itens={analise.insights.sugestoes} />
          </div>
          <Lista titulo="Problemas de qualidade" itens={analise.insights.problemas_qualidade} />
        </div>
      )}
      {!!p.problemas.length && <div className="panel"><h2>Alertas</h2><Lista itens={p.problemas} /></div>}
      <div className="panel">
        <h2>Colunas</h2>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Coluna</th><th>Tipo</th><th>Vazios</th><th>Únicos</th><th>Exemplos</th></tr></thead>
          <tbody>{p.por_coluna.map((c) => (
            <tr key={c.nome}>
              <td><strong>{c.nome}</strong>{c.problemas.map((x) => <div key={x} className="tag tag-warn" style={{ marginTop: 4 }}>{x}</div>)}</td>
              <td>{TIPOS[c.tipo] || c.tipo}</td><td>{c.vazios}</td><td>{c.unicos}</td>
              <td className="card-text" style={{ fontSize: 13 }}>{c.exemplos.slice(0, 3).join(' · ')}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}

function Lista({ titulo, itens }: { titulo?: string; itens: string[] }) {
  if (!itens.length) return null;
  return (
    <div>{titulo && <h3 style={{ fontSize: 15, margin: '0 0 6px' }}>{titulo}</h3>}
      <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>{itens.map((i) => <li key={i}>{i}</li>)}</ul></div>
  );
}

// ─── Opções ─────────────────────────────────────────────────
function Preferencias({ prefs, onSalvo }: { prefs: PrefsSheet; onSalvo: (p: PrefsSheet) => void }) {
  const toast = useToast();
  const [p, setP] = useState(prefs);
  const [salvando, setSalvando] = useState(false);
  const opcoes: { k: keyof PrefsSheet; t: string; d: string }[] = [
    { k: 'usar_ia', t: 'Análise com IA', d: 'O sistema soma a planilha inteira, e a Neura usa essas contas para escrever resumo, destaques e sugestões.' },
    { k: 'aparar_textos', t: 'Limpar espaços', d: 'Remove espaços sobrando no começo e no fim dos textos.' },
    { k: 'padronizar_datas', t: 'Padronizar datas', d: 'Converte datas escritas de jeitos diferentes para um só formato. O que não é data fica como está.' },
    { k: 'remover_duplicados', t: 'Apagar linhas repetidas', d: 'Vale ao organizar e no relatório em Excel. Deixe desligado se duas vendas iguais podem acontecer no mesmo dia.' },
  ];
  const salvar = async () => {
    setSalvando(true);
    try { onSalvo(await api.neuraflow.preferencias.salvar('neurasheet', p)); toast('Preferências salvas.', 'success'); }
    catch (err) { toast(erroMsg(err), 'error'); } finally { setSalvando(false); }
  };
  return (
    <div className="panel">
      <div><h2>Como a NeuraSheet trabalha para você</h2>
        <p className="card-text">Vale para a análise rápida e para as planilhas guardadas.</p></div>
      {opcoes.map((o) => (
        <div key={o.k} className="setting-row">
          <div><strong>{o.t}</strong><p className="card-text" style={{ margin: 0 }}>{o.d}</p></div>
          <Switch checked={p[o.k]} onChange={(v: boolean) => setP({ ...p, [o.k]: v })} label={o.t} />
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button onClick={salvar} loading={salvando}>Salvar</Button></div>
    </div>
  );
}

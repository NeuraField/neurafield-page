/** NeuraSheet no NeuraManager: envie uma planilha, veja a análise e baixe o relatório organizado. */
import { useEffect, useState, type FormEvent } from 'react';
import { Download, FileSpreadsheet, Sparkles, Upload } from 'lucide-react';
import { ProdutoPage } from '../../components/manager/ProdutoPage';
import { Button } from '../../components/ui/Button';
import { Switch } from '../../components/ui/Switch';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import type { AnaliseSheet, PrefsSheet } from '../../lib/neuraflow';

const ABAS = [
  { id: 'analisar', label: 'Analisar planilha' },
  { id: 'preferencias', label: 'Personalizar' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

const PADRAO: PrefsSheet = { usar_ia: true, aparar_textos: true, padronizar_datas: true, remover_duplicados: true };
const TIPOS = { numero: 'Número', texto: 'Texto', data: 'Data', booleano: 'Sim/Não' } as const;

export default function NeuraSheet() {
  const [aba, setAba] = useState<Aba>('analisar');
  const [prefs, setPrefs] = useState<PrefsSheet>(PADRAO);

  useEffect(() => {
    api.neuraflow.preferencias.ler<PrefsSheet>('neurasheet').then((p) => setPrefs({ ...PADRAO, ...p })).catch(() => {});
  }, []);

  return (
    <ProdutoPage slug="neurasheet" nome="NeuraSheet" abas={ABAS} aba={aba} onAba={setAba}
      subtitulo="Mande sua planilha: a Neura encontra erros, duplicados e tendências, e devolve tudo organizado em Excel.">
      {aba === 'analisar' && <Analisar prefs={prefs} />}
      {aba === 'preferencias' && <Preferencias prefs={prefs} onSalvo={setPrefs} />}
    </ProdutoPage>
  );
}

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

// ─── Analisar ───────────────────────────────────────────────
function Analisar({ prefs }: { prefs: PrefsSheet }) {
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
    catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setAnalisando(false); }
  };

  const baixar = async () => {
    if (!arquivo) return;
    setBaixando(true);
    try {
      const { blob, nome } = await api.neuraflow.sheet.relatorio(formulario(arquivo, prefs, pergunta));
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: nome || 'relatorio-neurasheet.xlsx' });
      a.click(); URL.revokeObjectURL(url);
      toast('Relatório baixado.', 'success');
    } catch (err) { toast((err as Error).message, 'error'); } finally { setBaixando(false); }
  };

  const p = analise?.perfil;
  return (
    <>
      <form className="panel" onSubmit={analisar}>
        <h2>Sua planilha</h2>
        <label className="field" style={{ cursor: 'pointer' }}>
          <span className="row" style={{ padding: 18, border: '1px dashed var(--border)', borderRadius: 'var(--radius)', justifyContent: 'center' }}>
            {arquivo ? <><FileSpreadsheet className="icon" /><strong>{arquivo.name}</strong></> : <><Upload className="icon" />Escolha um arquivo .xlsx ou .csv (até 20 MB)</>}
          </span>
          <input type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { setArquivo(e.target.files?.[0] || null); setAnalise(null); }} />
        </label>
        <div className="field"><label htmlFor="ns-pergunta">Quer perguntar algo sobre os dados? (opcional)</label>
          <input id="ns-pergunta" className="input" maxLength={500} value={pergunta} onChange={(e) => setPergunta(e.target.value)}
            placeholder="Ex.: Qual produto vendeu mais no último mês?" /></div>
        <div className="row-between">
          <span className="card-text" style={{ fontSize: 13 }}>
            {prefs.usar_ia ? 'Com análise da IA' : 'Sem IA'} · ajuste em “Personalizar”
          </span>
          <Button type="submit" loading={analisando} disabled={!arquivo}><Sparkles className="icon" />Analisar</Button>
        </div>
      </form>

      {analise && p && (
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

          {!!p.problemas.length && (
            <div className="panel"><h2>Alertas</h2><Lista itens={p.problemas} /></div>
          )}

          <div className="panel">
            <div className="row-between"><h2>Colunas</h2>
              <Button onClick={baixar} loading={baixando}><Download className="icon" />Baixar relatório em Excel</Button></div>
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
      )}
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

// ─── Preferências ───────────────────────────────────────────
function Preferencias({ prefs, onSalvo }: { prefs: PrefsSheet; onSalvo: (p: PrefsSheet) => void }) {
  const toast = useToast();
  const [p, setP] = useState(prefs);
  const [salvando, setSalvando] = useState(false);
  const opcoes: { k: keyof PrefsSheet; t: string; d: string }[] = [
    { k: 'usar_ia', t: 'Análise com IA', d: 'A Neura lê uma amostra dos dados e escreve resumo, destaques e sugestões.' },
    { k: 'aparar_textos', t: 'Limpar espaços', d: 'Remove espaços sobrando no começo e no fim dos textos.' },
    { k: 'padronizar_datas', t: 'Padronizar datas', d: 'Converte datas escritas de jeitos diferentes para um só formato.' },
    { k: 'remover_duplicados', t: 'Remover duplicados', d: 'Tira linhas repetidas da aba “Dados organizados” (a original fica intacta).' },
  ];

  const salvar = async () => {
    setSalvando(true);
    try { onSalvo(await api.neuraflow.preferencias.salvar('neurasheet', p)); toast('Preferências salvas.', 'success'); }
    catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };

  return (
    <div className="panel">
      <div><h2>Como a NeuraSheet trabalha para você</h2>
        <p className="card-text">Vale para todas as planilhas que você enviar.</p></div>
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

/** Tabela "o que cada plano libera", lida da neura-api (a mesma tabela que aplica os limites). */
import { useEffect, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { api } from '../lib/api';
import type { TabelaPlanos } from '../lib/neura';

const n = (v: number) => v.toLocaleString('pt-BR');
const NOME_REDE: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok' };
const redes = (w: { redes: number; tipos_redes?: string[] }) => {
  const tipos = (w.tipos_redes || ['instagram', 'tiktok']).map((r) => NOME_REDE[r] || r);
  return `${tipos.length === 1 ? `Só ${tipos[0]}` : tipos.join(' e ')} · ${n(w.redes)} conta${w.redes > 1 ? 's' : ''}`;
};
const envio = (mb: number | null) => (mb === null ? 'sem limite' : mb >= 1000 ? `até ${n(mb / 1000)} GB` : `até ${n(mb)} MB`);
const sim = (v: boolean) => (v ? <Check className="icon icon-sm" aria-label="Sim" /> : <Minus className="icon icon-sm" aria-label="Não" />);

export function ComparativoPlanos() {
  const [t, setT] = useState<TabelaPlanos | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => { api.catalogo.recursos().then(setT).catch(() => setErro(true)); }, []);
  if (erro) return null;
  if (!t) return <div className="skeleton" style={{ height: 420 }} />;
  const { essencial: e, core: c } = t.planos;
  const total = (p: typeof e) => Object.values(p.creditos).reduce<number>((s, v) => s + (v ?? 0), 0);

  const [envioE, envioC] = [e.neurawave.envio_mb, c.neurawave.envio_mb];

  const linhas: [string, React.ReactNode, React.ReactNode][] = [
    ['Créditos de IA por mês (total)', n(total(e)), n(total(c))],
    ['· NeuraBot', `${n(e.creditos.neurabot ?? 0)} (~${n(Math.round((e.creditos.neurabot ?? 0) / 4))} respostas)`,
      `${n(c.creditos.neurabot ?? 0)} (~${n(Math.round((c.creditos.neurabot ?? 0) / 4))} respostas)`],
    ['· NeuraSheet', n(e.creditos.neurasheet ?? 0), n(c.creditos.neurasheet ?? 0)],
    ['· NeuraWave', `${n(e.creditos.neurawave ?? 0)} (~${n(Math.round((e.creditos.neurawave ?? 0) / 20))} planos de posts)`,
      `${n(c.creditos.neurawave ?? 0)} (~${n(Math.round((c.creditos.neurawave ?? 0) / 20))} planos de posts)`],
    ['Memória da Neura', `Cada produto lembra só do seu · ${n(e.memoria.max_lembrancas)} lembranças · ${e.memoria.dias} dias`,
      `Integrada entre as IAs · ${n(c.memoria.max_lembrancas)} lembranças · sem prazo`],
    ['Memória integrada entre NeuraBot, NeuraSheet e NeuraWave', sim(e.memoria.integrada), sim(c.memoria.integrada)],
    ['Prompt global (todas as IAs)', `até ${n(e.prompts.global_max)} caracteres`, `até ${n(c.prompts.global_max)} caracteres`],
    ['Prompt de cada produto', `até ${n(e.prompts.produto_max)} caracteres`, `até ${n(c.prompts.produto_max)} caracteres`],
    ['NeuraBot: canais conectados', n(e.neurabot.canais), n(c.neurabot.canais)],
    ['NeuraSheet: planilhas guardadas', `${n(e.neurasheet.max_arquivos)} · até ${e.neurasheet.max_mb} MB cada`,
      `${n(c.neurasheet.max_arquivos)} · até ${c.neurasheet.max_mb} MB cada`],
    ['NeuraSheet: espaço total (contando as versões)', `${n(e.neurasheet.max_total_mb ?? 0)} MB`, `${n(c.neurasheet.max_total_mb ?? 0)} MB`],
    ['NeuraSheet: versões guardadas de cada planilha', `até ${n(e.neurasheet.versoes)}`, `até ${n(c.neurasheet.versoes)}`],
    ['NeuraSheet: fontes de dados (buscar/receber do seu site)', n(e.neurasheet.fontes), n(c.neurasheet.fontes)],
    ['NeuraSheet: busca automática de dados', sim(e.neurasheet.busca_automatica), sim(c.neurasheet.busca_automatica)],
    ['NeuraWave: posts agendados por mês', n(e.neurawave.posts_mes), n(c.neurawave.posts_mes)],
    ...(envioE !== undefined && envioC !== undefined
      ? [['NeuraWave: envio de fotos e vídeos por mês', envio(envioE), envio(envioC)] as [string, string, string]] : []),
    ['NeuraWave: onde posta', redes(e.neurawave), redes(c.neurawave)],
    ['NeuraWave: aprende com os resultados dos posts', sim(e.neurawave.aprender_com_resultados), sim(c.neurawave.aprender_com_resultados)],
    ['Backups automáticos guardados por', `${e.backup_dias} dias`, `${c.backup_dias} dias`],
    ['Suporte', e.suporte, c.suporte],
  ];

  return (
    <section>
      <h2 className="section-title">O que cada plano libera</h2>
      <p className="card-text" style={{ marginBottom: 14 }}>1 crédito ≈ 1.000 palavras lidas pela IA. Cada produto tem a própria cota, que renova no dia 1º.
        Produto comprado avulso funciona no nível Essencial.</p>
      <div className="table-wrap"><table className="table table-planos">
        <thead><tr><th scope="col">Recurso</th><th scope="col">Essencial</th><th scope="col">Core</th></tr></thead>
        <tbody>{linhas.map(([r, a, b]) => <tr key={r}><th scope="row" style={{ fontWeight: r.startsWith('·') ? 400 : 600 }}>{r}</th><td data-plano="Essencial">{a}</td><td data-plano="Core">{b}</td></tr>)}</tbody>
      </table></div>
      <p className="card-text" style={{ marginTop: 12 }}>O NeuraBot já atende no seu site e no Telegram. WhatsApp e publicação automática no Instagram e no
        TikTok entram quando a Meta e o TikTok liberarem o nosso acesso. Até lá, você copia o post pronto e publica pelo aplicativo.</p>
    </section>
  );
}

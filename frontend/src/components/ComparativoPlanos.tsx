/** Tabela "o que cada plano libera", lida da neura-api (a mesma tabela que aplica os limites). */
import { useEffect, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { api } from '../lib/api';
import type { TabelaPlanos } from '../lib/neura';

const n = (v: number) => v.toLocaleString('pt-BR');
const NOME_REDE: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok' };
const redes = (w: { redes: number; tipos_redes?: string[] }) => {
  const tipos = (w.tipos_redes || ['instagram', 'tiktok']).map((r) => NOME_REDE[r] || r);
  return `${tipos.length === 1 ? `Só ${tipos[0]}` : tipos.join(' e ')}, ${n(w.redes)} conta${w.redes > 1 ? 's' : ''}`;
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

  type Linha = [string, React.ReactNode, React.ReactNode];
  const grupos: [string, Linha[]][] = [
    ['Inteligência artificial', [
      ['Créditos por mês, somando os três produtos', n(total(e)), n(total(c))],
      ['Memória', `Cada produto lembra só do seu: ${n(e.memoria.max_lembrancas)} lembranças por ${e.memoria.dias} dias`,
        `Integrada entre os três: ${n(c.memoria.max_lembrancas)} lembranças, sem prazo`],
      ['Instruções suas para todas as IAs', `até ${n(e.prompts.global_max)} caracteres`, `até ${n(c.prompts.global_max)} caracteres`],
      ['Instruções suas para cada produto', `até ${n(e.prompts.produto_max)} caracteres`, `até ${n(c.prompts.produto_max)} caracteres`],
    ]],
    ['NeuraBot', [
      ['Créditos por mês', `${n(e.creditos.neurabot ?? 0)} (cerca de ${n(Math.round((e.creditos.neurabot ?? 0) / 4))} respostas)`,
        `${n(c.creditos.neurabot ?? 0)} (cerca de ${n(Math.round((c.creditos.neurabot ?? 0) / 4))} respostas)`],
      ['Canais conectados', n(e.neurabot.canais), n(c.neurabot.canais)],
    ]],
    ['NeuraSheet', [
      ['Créditos por mês', n(e.creditos.neurasheet ?? 0), n(c.creditos.neurasheet ?? 0)],
      ['Planilhas guardadas', `${n(e.neurasheet.max_arquivos)}, até ${e.neurasheet.max_mb} MB cada`, `${n(c.neurasheet.max_arquivos)}, até ${c.neurasheet.max_mb} MB cada`],
      ['Espaço total, contando as versões', `${n(e.neurasheet.max_total_mb ?? 0)} MB`, `${n(c.neurasheet.max_total_mb ?? 0)} MB`],
      ['Versões guardadas de cada planilha', `até ${n(e.neurasheet.versoes)}`, `até ${n(c.neurasheet.versoes)}`],
      ['Fontes de dados (buscar ou receber do seu site)', n(e.neurasheet.fontes), n(c.neurasheet.fontes)],
      ['Busca automática de dados', sim(e.neurasheet.busca_automatica), sim(c.neurasheet.busca_automatica)],
    ]],
    ['NeuraWave', [
      ['Créditos por mês', `${n(e.creditos.neurawave ?? 0)} (cerca de ${n(Math.round((e.creditos.neurawave ?? 0) / 20))} planos de posts)`,
        `${n(c.creditos.neurawave ?? 0)} (cerca de ${n(Math.round((c.creditos.neurawave ?? 0) / 20))} planos de posts)`],
      ['Posts agendados por mês', n(e.neurawave.posts_mes), n(c.neurawave.posts_mes)],
      ...(envioE !== undefined && envioC !== undefined ? [['Envio de fotos e vídeos por mês', envio(envioE), envio(envioC)] as Linha] : []),
      ['Redes', redes(e.neurawave), redes(c.neurawave)],
      ['Aprende com os resultados dos posts (em breve)', sim(e.neurawave.aprender_com_resultados), sim(c.neurawave.aprender_com_resultados)],
    ]],
    ['Segurança e ajuda', [
      ['Backups automáticos guardados por', `${e.backup_dias} dias`, `${c.backup_dias} dias`],
      ['Suporte', e.suporte, c.suporte],
    ]],
  ];

  return (
    <section className="hub-sec comparativo">
      <div className="sec-head">
        <h2>O que cada plano libera</h2>
        <p className="sec-lead">Cada produto tem a própria cota de IA, que renova no dia 1º. Um crédito dá para a IA ler cerca de 1.000 palavras.
          Produto comprado avulso funciona no nível Essencial.</p>
      </div>
      <table className="table-planos">
        <thead><tr><th scope="col"><span className="sr-only">Recurso</span></th><th scope="col">Essencial</th><th scope="col">Core</th></tr></thead>
        {grupos.map(([grupo, linhas]) => (
          <tbody key={grupo}>
            <tr className="comp-grupo"><th scope="rowgroup" colSpan={3}>{grupo}</th></tr>
            {linhas.map(([r, a, b]) => <tr key={r}><th scope="row">{r}</th><td data-plano="Essencial">{a}</td><td data-plano="Core">{b}</td></tr>)}
          </tbody>
        ))}
      </table>
      <p className="loja-nota">O NeuraBot já atende no seu site e no Telegram. WhatsApp e publicação automática no Instagram e no
        TikTok entram quando a Meta e o TikTok liberarem o nosso acesso. Até lá, você copia o post pronto e publica pelo aplicativo.</p>
    </section>
  );
}

/**
 * Comissão de quem indica clientes: as regras e a área da própria pessoa (link, valores e vendas).
 * Fica no NeuraPartners: qualquer conta no "Indique e ganhe" (de 10% a 30%), parceiro conforme o nível. Quem calcula é a API
 * (backend/src/services/indicacoes.service.js); aqui só aparece. As mesmas regras estão nos Termos de Uso.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { date, money } from '../../lib/format';
import { linkDeIndicacao } from '../../lib/origem';
import { NIVEIS, ProgressoNivel } from './Niveis';
import type { Indicacoes, VendaIndicada } from '../../lib/neura';

/** Faixa, em %, de quem indica sem ser parceiro (backend/src/config/cargos.js). */
export const INDIQUE = { min: 10, max: 30 } as const;

const diaMes = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** Cor e texto da situação de uma venda. `daEquipe`: como aparece no Painel da NF. */
export function situacaoDaVenda(v: VendaIndicada, daEquipe = false): [string, string] {
  switch (v.situacao) {
    case 'aguardando': return ['tag-muted', new Date(v.liberaEm) > new Date() ? `Libera após ${diaMes(v.liberaEm)}`
      : daEquipe ? 'Reembolso em aberto' : 'Em conferência'];
    case 'a_pagar': return ['tag-warn', daEquipe ? 'A pagar' : 'Para receber'];
    case 'paga': return ['tag-green', `Paga em ${diaMes(v.pagaEm!)}`];
    case 'cancelada': return ['tag-muted', 'Cancelada'];
    case 'devolvida': return ['tag-danger', 'Cliente reembolsado'];
  }
}

export function RegrasComissao({ parceiro }: { parceiro: boolean }) {
  const regras = [
    ['Quanto você recebe', parceiro
      ? `${NIVEIS.map((n) => `${n.percentual}%`).join(', ').replace(/, ([^,]*)$/, ' ou $1')} do que cada cliente pagou na primeira compra, conforme o seu nível.`
      : `De ${INDIQUE.min}% a ${INDIQUE.max}% do que cada cliente pagou na primeira compra. Você começa em ${INDIQUE.min}%, e a equipe da NF pode aumentar a sua parte. Empresa parceira recebe mais, conforme o nível.`],
    ['Quais clientes contam', 'Quem cria a conta em até 30 dias depois de abrir o seu link pela primeira vez, no mesmo navegador, e ainda não era cliente. Se a pessoa abriu mais de um link, vale o primeiro. Comprar pelo próprio link não conta.'],
    ['Quando libera', 'Depois dos 7 dias que o cliente tem para desistir. Se o dinheiro voltar para ele, a comissão é cancelada. Renovações e compras seguintes não geram comissão.'],
    ['Como você recebe', 'O pagamento é combinado com a equipe pelo e-mail da sua conta e aparece aqui quando for feito.'],
  ];
  return (
    <section className="porque">
      <div className="porque-texto">
        <h2>Como funciona a comissão</h2>
        <p className="sec-lead">Vale para os planos e para os produtos avulsos, no mensal e no anual.</p>
      </div>
      <div className="porque-lista">
        {regras.map(([t, d]) => <div key={t} className="porque-item"><h3>{t}</h3><p>{d}</p></div>)}
      </div>
    </section>
  );
}

/** Link, valores e vendas de quem está logado. Visitante vê como começar. */
export function MinhasIndicacoes({ pagina, aoCarregar }: { pagina: string; aoCarregar?: (nivel: number | null) => void }) {
  const { user, loading, isDemo } = useAuth();
  const toast = useToast();
  const conta = user && !isDemo ? user.id : null;
  const [d, setD] = useState<Indicacoes | null>(null);
  const [erro, setErro] = useState('');
  const [criando, setCriando] = useState(false);

  const carregar = useCallback(() => {
    setErro(''); setD(null);
    if (conta) api.indicacoes.minhas().then((r) => { setD(r); aoCarregar?.(r.nivel); }).catch((e) => setErro((e as Error).message));
  }, [conta, aoCarregar]);
  useEffect(() => { carregar(); }, [carregar]);

  const criar = async () => {
    setCriando(true);
    try {
      setD(await api.indicacoes.criarLink());
      toast('Pronto, o link é seu.', 'success');
    } catch (e) {
      if (!(e instanceof ApiError && e.campo === 'email')) toast((e as Error).message, 'error');
      else {
        // 429 = a mensagem já foi há pouco
        const falha = await api.usuario.reenviarConfirmacao().then(() => null, (x) => (x instanceof ApiError && x.status === 429 ? null : x as Error));
        toast(falha ? falha.message : `Falta confirmar seu e-mail. Mandamos a mensagem para ${user?.email}: abra o link dela e volte aqui.`, falha ? 'error' : undefined);
      }
    } finally { setCriando(false); }
  };

  if (!conta && !loading) {
    return (
      <div className="ind-inicio">
        <p>Crie a sua conta, confirme o e-mail e pegue o seu link aqui. É grátis, e você não precisa ter um plano.</p>
        <div className="hero-actions">
          <Button to="/cadastro" state={{ from: pagina }}>Criar conta</Button>
          <Button variant="ghost" to="/login" state={{ from: pagina }}>Já tenho conta</Button>
        </div>
      </div>
    );
  }
  if (erro) return <div className="notice notice-error" role="alert"><p style={{ flex: 1 }}>{erro}</p><Button size="sm" variant="ghost" onClick={carregar}>Tentar de novo</Button></div>;
  if (!d) return <div className="skeleton" role="status" aria-label="Carregando" style={{ height: 120 }} />;

  const daEquipe = d.papel === 'equipe';
  const link = d.codigo ? linkDeIndicacao(d.codigo) : '';
  const copiar = () => navigator.clipboard.writeText(link)
    .then(() => toast('Link copiado.', 'success'), () => toast('Não deu para copiar. Selecione o link e copie.', 'error'));

  return (
    <div className="ind">
      {d.nivel && <ProgressoNivel nivel={d.nivel} clientes={d.clientes} percentual={d.percentual ?? 0} />}
      {daEquipe && <div className="ind-inicio"><p>Sua conta é da equipe da NF, e a comissão é para quem está de fora.</p></div>}
      {!daEquipe && !link && (
        <div className="ind-inicio">
          <p>O link fica ligado à sua conta e não muda. Ao criar, você aceita as regras da comissão, que estão nesta página e nos{' '}
            <Link className="link" to="/termos#indicacao">Termos de Uso</Link>.</p>
          <div className="hero-actions"><Button loading={criando} onClick={criar}>Criar meu link</Button></div>
        </div>
      )}
      {!daEquipe && link && (
        <div className="indicacao">
          <div className="field"><label htmlFor="ind-link">Seu link</label>
            <input id="ind-link" className="input" readOnly value={link} onFocus={(e) => e.target.select()} aria-describedby="ind-pct" /></div>
          <Button onClick={copiar}><Copy className="icon icon-sm" />Copiar link</Button>
          <p id="ind-pct">Você recebe <b>{d.percentual}%</b> da primeira compra de cada cliente que vier por ele.</p>
        </div>
      )}
      {(link || d.vendas.length > 0) && <>
        <div className="stats">
          <div className="stat"><b>{d.cadastros}</b><span>Contas criadas pelo link</span></div>
          <div className="stat"><b>{money(d.totais.aguardando)}</b><span>No prazo de desistência</span></div>
          <div className="stat"><b>{money(d.totais.a_pagar)}</b><span>Para receber</span></div>
          <div className="stat"><b>{money(d.totais.paga)}</b><span>Já recebido</span></div>
        </div>
        {d.vendas.length ? <Vendas vendas={d.vendas} />
          : <p className="card-text">Nenhuma venda ainda. Quando alguém comprar pela primeira vez vindo do seu link, ela aparece aqui.</p>}
      </>}
    </div>
  );
}

function Vendas({ vendas }: { vendas: VendaIndicada[] }) {
  return (
    <div className="table-wrap"><table className="table table-planos">
      <caption className="sr-only">Vendas que vieram pelo seu link</caption>
      <thead><tr><th scope="col">Compra</th><th scope="col">Data</th><th scope="col">Cliente pagou</th><th scope="col">Sua parte</th><th scope="col">Situação</th></tr></thead>
      <tbody>{vendas.map((v) => {
        const [cor, texto] = situacaoDaVenda(v);
        return (
          <tr key={v.id}><th scope="row">{v.itens}</th><td data-plano="Data">{date(v.em)}</td><td data-plano="Cliente pagou">{money(v.base)}</td>
            <td data-plano="Sua parte">{money(v.valor)} ({v.percentual}%)</td>
            <td data-plano="Situação"><span className={`tag ${cor}`}>{texto}</span></td></tr>
        );
      })}</tbody>
    </table></div>
  );
}

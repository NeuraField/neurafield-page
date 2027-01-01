/**
 * NeuraPlace: a loja. Mesma linguagem da NeuraHub — primeiro os pacotes completos (planos Essencial e Core,
 * com os três produtos juntos), depois os três produtos avulsos. Tudo é assinatura no cartão, com desconto
 * na primeira compra.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Plus, Receipt, RefreshCw, TriangleAlert } from 'lucide-react';
import { useIsAdmin, usePlanAdmin, useProductAdmin } from '../components/admin/CatalogAdmin';
import { ChipGroup } from '../components/ui/ChipGroup';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { usePlans, useProducts } from '../hooks/useCatalog';
import { useCheckout } from '../hooks/useCheckout';
import { aplicarDesconto, useDesconto } from '../hooks/useDesconto';
import { infoProduto } from '../lib/neuraflow';
import { vitrine } from '../lib/vitrine';
import { config } from '../lib/config';
import { money } from '../lib/format';
import { DescontoBanner, Preco } from '../components/loja/Preco';
import { BotaoTeste, FaixaTeste, usePodeTestar } from '../components/loja/TesteGratis';
import type { Product } from '../lib/types';

const ORDEM = ['neurabot', 'neurasheet', 'neurawave'];

const PASSOS = [
  { titulo: 'Escolha e clique em Assinar', texto: 'Sem conta ainda? Você cria uma na hora e volta direto para o pagamento.' },
  { titulo: 'Pague sem sair do site', texto: 'Pelo Mercado Pago. No cartão, renova sozinho até você cancelar. Ou pague só um período com Pix, boleto ou cartão.' },
  { titulo: 'Use no NeuraManager', texto: 'Pagamento aprovado, o produto aparece liberado e pronto para configurar.' },
];

export default function Place() {
  const produtos = useProducts();
  const planos = usePlans();
  const [ciclo, setCiclo] = useState<'mensal' | 'anual'>('mensal');
  const { user, isDemo } = useAuth();
  const isAdmin = useIsAdmin();
  const adm = useProductAdmin(produtos.setData, { recorrencia: 'mensal' }, (p) => p.recorrencia !== 'unico');
  const admPlano = usePlanAdmin(planos.setData);
  const { comprar, loadingKey } = useCheckout();
  const desconto = useDesconto();
  const podeTestar = usePodeTestar();
  const offline = produtos.offline || planos.offline;

  // Produtos da NeuraFlow primeiro, na ordem em que aparecem no NeuraManager
  const lista = useMemo(() => {
    const ordem = (p: Product) => (ORDEM.includes(p.slug) ? ORDEM.indexOf(p.slug) : 10);
    return [...(produtos.data || [])].sort((a, b) => ordem(a) - ordem(b));
  }, [produtos.data]);

  const tem = (slug: string) => Boolean(user && !isDemo && user.produtos.includes(slug));
  const comDesconto = (centavos: number) => aplicarDesconto(centavos, desconto);
  /** Quanto custa assinar os três separados (para comparar com o pacote). */
  const separados = lista.filter((p) => ORDEM.includes(p.slug)).reduce((s, p) => s + p.preco, 0);

  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <div className="sec-head">
          <h1 className="pag-titulo">Escolha o que o seu negócio precisa agora</h1>
          <p className="sec-lead">Leve os três produtos num pacote só ou assine apenas o que precisa. Use na hora pelo
            NeuraManager e cancele quando quiser, sem multa.</p>
        </div>
        <div className="pag-acoes">
          {isAdmin && <Button variant="outline" onClick={adm.novo}><Plus className="icon" />Novo produto</Button>}
          {isAdmin && <Button variant="outline" onClick={admPlano.novo}><Plus className="icon" />Novo pacote</Button>}
          <Button variant="ghost" to="/conta/pedidos"><Receipt className="icon" />Pedidos e assinaturas</Button>
        </div>
      </header>

      {user?.teste || desconto <= 0 ? <FaixaTeste /> : <DescontoBanner pct={desconto} />}

      {offline && (
        <div className="notice notice-warn"><TriangleAlert className="icon" />
          <p>Não conseguimos falar com o servidor agora. Os preços abaixo são uma prévia; a compra volta quando a conexão voltar.</p></div>
      )}

      {/* ─── Pacotes completos (planos Essencial e Core) ─── */}
      <section className="hub-sec">
        <div className="pac-cab">
          <div className="sec-head">
            <h2>Os três produtos num pacote só</h2>
            <p className="sec-lead">NeuraBot, NeuraSheet e NeuraWave juntos, por menos do que assinar cada um.
              A diferença entre os pacotes está no limite de IA, na memória e nas automações.</p>
          </div>
          <ChipGroup segmented label="Forma de cobrança" value={ciclo} onChange={setCiclo}
            options={[{ value: 'mensal', label: 'Mensal' }, { value: 'anual', label: `Anual · economize ${config.DESCONTO_ANUAL}%` }]} />
        </div>
        <div className="loja-linhas">
          {(planos.data || []).map((p) => {
            const preco = ciclo === 'anual' ? p.precoAnual : p.precoMensal;
            const atual = user?.plano === p.slug && !user.teste;
            return (
              <div key={p.slug} className={`loja-linha${p.destaque ? ' is-destaque' : ''}`}>
                <div><h3>Pacote {p.nome}</h3><p>{p.descricao}</p></div>
                <div>
                  <Preco preco={preco} final={desconto > 0 ? comDesconto(preco) : null} sufixo={ciclo === 'anual' ? '/ano' : '/mês'} />
                  {ciclo === 'anual' && <small className="prod-conta">Equivale a {money(Math.round(preco / 12))} por mês</small>}
                  {ciclo === 'mensal' && p.slug === 'essencial' && separados > preco && <small className="prod-conta">
                    Separados: {money(separados)}. Você economiza {money(separados - preco)} por mês.</small>}
                </div>
                <div className="loja-acoes">
                  <Button variant={p.destaque ? 'primary' : 'outline'} disabled={offline} loading={loadingKey === `${p.slug}-${ciclo}`}
                    onClick={() => comprar([{ tipo: 'plano', slug: p.slug, ciclo }], `${p.slug}-${ciclo}`)}>
                    {atual ? 'Renovar' : 'Assinar'} {p.nome}</Button>
                  {isAdmin && admPlano.menu(p)}
                </div>
              </div>
            );
          })}
        </div>
        <p className="loja-nota"><Link to="/planos">Ver tudo o que cada pacote libera</Link></p>
      </section>

      {/* ─── Produtos individuais (assinatura) ─── */}
      <section className="hub-sec">
        <div className="sec-head">
          <h2>Só precisa de um? Assine separado</h2>
          <p className="sec-lead">Se cancelar, o acesso continua até o fim do período que você já pagou.</p>
        </div>
        <div className="loja-produtos">
          {lista.map((p) => {
            const v = vitrine(p.slug);
            const info = infoProduto(p.slug);
            const ja = tem(p.slug);
            return (
              <article key={p.slug} className="loja-produto" style={v && { '--cor': v.cor } as CSSProperties}>
                <div className="loja-produto-texto">
                  <p className="loja-produto-nome">{p.nome}</p>
                  <h3>{v?.titulo || p.descricao}</h3>
                  <p>{v?.texto || info?.descricao || ''}</p>
                  {v?.aviso && <p className="prod-aviso"><Clock className="icon" aria-hidden />{v.aviso}</p>}
                  {v && <Link className="ini-link" to={`/${p.slug}`}>Conhecer {v.artigo} {p.nome}</Link>}
                </div>
                {info && <ul>{info.faz.map((f) => <li key={f}>{f}</li>)}</ul>}
                <div className="loja-produto-compra">
                  <Preco preco={p.preco} final={desconto > 0 && !ja ? comDesconto(p.preco) : null}
                    sufixo={p.recorrencia === 'anual' ? '/ano' : '/mês'} />
                  <div className="loja-acoes">
                    {ja
                      ? <Button variant="ghost" to={info ? `/neuramanager/${p.slug}` : '/neuramanager'}>Abrir {p.nome}</Button>
                      : <Button variant="outline" disabled={offline} loading={loadingKey === p.slug}
                          onClick={() => comprar([{ tipo: 'produto', slug: p.slug }], p.slug)}>Assinar {p.nome}</Button>}
                    {isAdmin && adm.menu(p)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <p className="loja-nota"><RefreshCw className="icon icon-sm" aria-hidden />
          Você tem 7 dias para desistir e receber o dinheiro de volta. Gerencie ou cancele em <Link to="/conta/pedidos">Pedidos e assinaturas</Link>.</p>
      </section>

      {isAdmin && <>{adm.dialogs}{admPlano.dialogs}</>}

      {/* ─── Como funciona ─── */}
      <section className="hub-sec">
        <div className="sec-head">
          <h2>Da compra ao uso em minutos</h2>
        </div>
        <ol className="ini-passos loja-passos">
          {PASSOS.map((p) => <li key={p.titulo}><h3>{p.titulo}</h3><p>{p.texto}</p></li>)}
        </ol>
      </section>

      <div className="cta-final">
        <h2>{podeTestar ? 'Experimente antes de pagar' : 'Compare antes de escolher'}</h2>
        <p>{podeTestar ? `${config.TESTE_DIAS} dias do Core com os três produtos, sem cartão.` : 'Veja lado a lado o que o Essencial e o Core liberam.'}</p>
        <div className="hero-actions">
          {podeTestar && <BotaoTeste size="lg" />}
          <Button size="lg" variant={podeTestar ? 'ghost' : 'primary'} to="/planos">Comparar os planos</Button>
        </div>
      </div>
    </div>
  );
}

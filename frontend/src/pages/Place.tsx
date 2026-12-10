/**
 * NeuraPlace: a loja. Mesma linguagem da NeuraHub — primeiro os pacotes completos (planos Essencial e Core,
 * com os três produtos juntos), depois os três produtos avulsos. Tudo é assinatura no cartão, com desconto
 * na primeira compra. Os pacotes extras de pagamento único (créditos, armazenamento) ficam em Planos.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Layers, Package, Plus, Receipt, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react';
import { useIsAdmin, usePlanAdmin, useProductAdmin } from '../components/admin/CatalogAdmin';
import { ChipGroup } from '../components/ui/ChipGroup';
import { Button } from '../components/ui/Button';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { useAuth } from '../context/AuthContext';
import { usePlans, useProducts } from '../hooks/useCatalog';
import { useCheckout } from '../hooks/useCheckout';
import { aplicarDesconto, useDesconto } from '../hooks/useDesconto';
import { infoProduto } from '../lib/neuraflow';
import { vitrine } from '../lib/vitrine';
import { config } from '../lib/config';
import { DescontoBanner, Preco } from '../components/loja/Preco';
import type { Product } from '../lib/types';

const ORDEM = ['neurabot', 'neurasheet', 'neurawave'];

const PASSOS = [
  { titulo: 'Escolha e clique em Comprar', texto: 'Sem conta ainda? Você cria uma na hora e volta direto para o pagamento.' },
  { titulo: 'Pague sem sair do site', texto: 'Cartão de crédito pelo Mercado Pago. As próximas cobranças acontecem sozinhas, e você cancela quando quiser.' },
  { titulo: 'Use no NeuraManager', texto: 'Pagamento aprovado, o produto aparece liberado e pronto para configurar.' },
];

/** Nome com o sufixo em degradê: "Neura" + "Bot". Fora do padrão, o nome inteiro. */
function NomeProduto({ p }: { p: Product }) {
  const v = vitrine(p.slug);
  if (v) return <>Neura<span className="gradient-text">{v.sufixo}</span></>;
  return <>{p.nome}</>;
}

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
  const offline = produtos.offline || planos.offline;

  // Produtos da NeuraFlow primeiro, na ordem em que aparecem no NeuraManager
  const lista = useMemo(() => {
    const ordem = (p: Product) => (ORDEM.includes(p.slug) ? ORDEM.indexOf(p.slug) : 10);
    return [...(produtos.data || [])].sort((a, b) => ordem(a) - ordem(b));
  }, [produtos.data]);

  const tem = (slug: string) => Boolean(user && !isDemo && user.produtos.includes(slug));
  const comDesconto = (centavos: number) => aplicarDesconto(centavos, desconto);

  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <Reveal className="sec-head">
          <p className="eyebrow">NeuraPlace</p>
          <h1 className="pag-titulo">Escolha o que o seu negócio <span className="gradient-text">precisa agora.</span></h1>
          <p className="sec-lead">Leve os três produtos num pacote só ou assine apenas o que precisa. Use na hora pelo
            NeuraManager e cancele quando quiser, sem multa.</p>
        </Reveal>
        <div className="pag-acoes">
          {isAdmin && <Button variant="outline" onClick={adm.novo}><Plus className="icon" />Novo produto</Button>}
          {isAdmin && <Button variant="outline" onClick={admPlano.novo}><Plus className="icon" />Novo pacote</Button>}
          <Button variant="ghost" to="/conta/pedidos"><Receipt className="icon" />Pedidos e assinaturas</Button>
        </div>
      </header>

      <DescontoBanner pct={desconto} />

      {offline && (
        <div className="notice notice-warn"><TriangleAlert className="icon" />
          <p>Não conseguimos falar com o servidor agora. Os preços abaixo são uma prévia; a compra volta quando a conexão voltar.</p></div>
      )}

      {/* ─── Pacotes completos (planos Essencial e Core) ─── */}
      <section className="hub-sec">
        <div className="pac-cab">
          <Reveal className="sec-head">
            <p className="eyebrow">Pacotes</p>
            <h2>Os três produtos <span className="gradient-text">num pacote só.</span></h2>
            <p className="sec-lead">NeuraBot, NeuraSheet e NeuraWave juntos, por menos do que assinar cada um.
              A diferença entre os pacotes está no limite de IA, na memória e nas automações.</p>
          </Reveal>
          <ChipGroup segmented label="Forma de cobrança" value={ciclo} onChange={setCiclo}
            options={[{ value: 'mensal', label: 'Mensal' }, { value: 'anual', label: `Anual · economize ${config.DESCONTO_ANUAL}%` }]} />
        </div>
        <Stagger key={planos.loading ? "carregando" : "pronto"} className="plano-grid">
          {planos.loading && [0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 460, borderRadius: 16 }} />)}
          {(planos.data || []).map((p) => {
            const preco = ciclo === 'anual' ? p.precoAnual : p.precoMensal;
            const sufixo = ciclo === 'anual' ? '/ano' : '/mês';
            const atual = user?.plano === p.slug;
            return (
              <StaggerItem key={p.slug} className={`prod-card plano-card${p.destaque ? ' is-destaque' : ''}`}>
                <div className="prod-topo">
                  {p.destaque ? <Sparkles className="prod-icon" aria-hidden /> : <Layers className="prod-icon" aria-hidden />}
                  {p.destaque && <span className="plano-selo">Mais escolhido</span>}
                  {isAdmin && admPlano.menu(p)}
                </div>
                <h3 className="prod-nome">Pacote <span className="gradient-text">{p.nome}</span></h3>
                <p className="prod-titulo">{p.descricao}</p>
                <ul className="prod-lista">
                  {p.recursos.map((r) => <li key={r}><Check className="icon icon-sm" aria-hidden />{r}</li>)}
                </ul>
                <div className="prod-pe">
                  <Preco preco={preco} final={desconto > 0 ? comDesconto(preco) : null} sufixo={sufixo} />
                  <Button size="sm" variant={p.destaque ? 'primary' : 'outline'} disabled={offline}
                    loading={loadingKey === `${p.slug}-${ciclo}`}
                    onClick={() => comprar([{ tipo: 'plano', slug: p.slug, ciclo }], `${p.slug}-${ciclo}`)}>
                    {atual ? 'Renovar' : 'Assinar'}</Button>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
        <p className="loja-nota"><Link to="/conta/planos">Comparar os pacotes em detalhes</Link> · pacotes extras de créditos,
          armazenamento e suporte também ficam lá.</p>
      </section>

      {/* ─── Produtos individuais (assinatura) ─── */}
      <section className="hub-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Produtos individuais</p>
          <h2>Só precisa de um? <span className="gradient-text">Assine separado.</span></h2>
          <p className="sec-lead">Cada produto também pode ser assinado sozinho. Você paga uma vez no cartão e a renovação
            acontece sozinha todo mês; o acesso continua até o fim do período mesmo se cancelar.</p>
        </Reveal>
        <Stagger key={produtos.loading ? "carregando" : "pronto"} className="prod-grid">
          {produtos.loading && [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 420, borderRadius: 16 }} />)}
          {lista.map((p) => {
            const v = vitrine(p.slug);
            const info = infoProduto(p.slug);
            const Icone = v?.icon || Package;
            const ja = tem(p.slug);
            return (
              <StaggerItem key={p.slug} className="prod-card">
                <div className="prod-topo">
                  <Icone className="prod-icon" aria-hidden />
                  {isAdmin && adm.menu(p)}
                </div>
                <h3 className="prod-nome"><NomeProduto p={p} /></h3>
                <p className="prod-titulo">{v?.titulo || p.descricao}</p>
                <p className="prod-texto">{v?.texto || info?.descricao || ''}</p>
                {info && (
                  <ul className="prod-lista">
                    {info.faz.map((f) => <li key={f}><Check className="icon icon-sm" aria-hidden />{f}</li>)}
                  </ul>
                )}
                <div className="prod-pe">
                  <Preco preco={p.preco} final={desconto > 0 && !ja ? comDesconto(p.preco) : null}
                    sufixo={p.recorrencia === 'anual' ? '/ano' : '/mês'} />
                  {ja
                    ? <Button variant="ghost" size="sm" to={info ? `/neuramanager/${p.slug}` : '/neuramanager'}>Abrir <ArrowRight className="icon icon-sm" /></Button>
                    : <Button size="sm" disabled={offline} loading={loadingKey === p.slug}
                        onClick={() => comprar([{ tipo: 'produto', slug: p.slug }], p.slug)}>Assinar</Button>}
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
        <p className="loja-nota"><RefreshCw className="icon icon-sm" aria-hidden />
          Assinaturas são cobradas no cartão de crédito. Gerencie ou cancele em <Link to="/conta/pedidos">Pedidos e assinaturas</Link>.</p>
      </section>

      {isAdmin && <>{adm.dialogs}{admPlano.dialogs}</>}

      {/* ─── Como funciona ─── */}
      <section className="hub-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Como funciona</p>
          <h2>Da compra ao uso <span className="gradient-text">em minutos.</span></h2>
        </Reveal>
        <Stagger className="passos">
          {PASSOS.map((p, i) => (
            <StaggerItem key={p.titulo} className="passo">
              <span className="passo-n">{i + 1}</span>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <Reveal className="cta-final">
        <h2>Precisa de algo <span className="gradient-text">sob medida?</span></h2>
        <p>Conte o que você precisa e a equipe NeuraField monta uma proposta.</p>
        <div className="hero-actions">
          <Button to="/neurapartners">Falar com a equipe <ArrowRight className="icon icon-sm" /></Button>
          <Button variant="ghost" to="/conta/planos">Ver planos</Button>
        </div>
      </Reveal>
    </div>
  );
}

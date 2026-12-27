import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Package, Plus, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useIsAdmin, usePlanAdmin, useProductAdmin } from '../../components/admin/CatalogAdmin';
import { Button } from '../../components/ui/Button';
import { ChipGroup } from '../../components/ui/ChipGroup';
import { Reveal, Stagger, StaggerItem } from '../../components/ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { usePackages, usePlans, useProducts } from '../../hooks/useCatalog';
import { useCheckout } from '../../hooks/useCheckout';
import { api } from '../../lib/api';
import { date, money } from '../../lib/format';
import { config } from '../../lib/config';
import type { AssinaturaConta } from '../../lib/pagamentos';
import type { Product } from '../../lib/types';
import { ComparativoPlanos } from '../../components/ComparativoPlanos';
import { DescontoBanner, Preco } from '../../components/loja/Preco';
import { FaixaTeste } from '../../components/loja/TesteGratis';
import { aplicarDesconto, useDesconto } from '../../hooks/useDesconto';

const DO_PLANO = ['neurabot', 'neurasheet', 'neurawave'];

/** Quanto custam os três produtos comprados separados, por mês, com os preços do catálogo. null = não dá para comparar. */
function somaAvulsos(produtos: Product[] | null) {
  const tres = (produtos || []).filter((p) => DO_PLANO.includes(p.slug) && p.recorrencia === 'mensal');
  return tres.length === DO_PLANO.length ? tres.reduce((s, p) => s + p.preco, 0) : null;
}

const FAQ = [
  ['Qual a diferença entre Essencial e Core?', 'Os dois incluem NeuraBot, NeuraSheet e NeuraWave. O Core tem cerca de 3,5 vezes mais IA por mês, memória integrada entre as IAs (o que você faz num produto, os outros lembram), prompts maiores, mais planilhas e conexões, busca automática de dados e backups por mais tempo.'],
  ['O que acontece quando a IA do mês acaba?', 'Só a IA daquele produto pausa até o dia 1º; o resto continua funcionando (agendamentos, planilhas, histórico). Você pode mudar para o Core a qualquer momento.'],
  ['O que é a memória da Neura?', 'A Neura lembra do que você já pediu e analisou, para não precisar explicar tudo de novo. Você vê, busca e apaga cada lembrança no NeuraManager. No Core, a memória é compartilhada entre os três produtos.'],
  ['A cobrança é automática?', 'Você escolhe na hora de pagar. No cartão de crédito, a renovação acontece sozinha a cada mês (ou ano, no anual), até você cancelar em Pedidos e pagamentos. Se preferir, pague só um período: ele não renova sozinho, e avisamos por e-mail antes de acabar.'],
  ['Posso trocar de plano depois?', 'Sim, a qualquer momento. O plano novo vale assim que o pagamento é aprovado, e a assinatura antiga é cancelada sozinha: você não paga as duas. Os dias que faltavam viram dias do plano novo, na proporção do preço.'],
  ['Como libero o NeuraManager?', 'Ele é liberado automaticamente assim que o pagamento de qualquer plano ou produto é aprovado.'],
  ['Quais formas de pagamento?', 'Cartão de crédito, com renovação automática. Ou Pix, boleto e cartão para pagar só um período, sem renovar sozinho. Tudo pelo Mercado Pago.'],
  ['E se eu me arrepender?', 'Você tem 7 dias depois do pagamento para desistir e receber todo o dinheiro de volta. Em Pedidos e pagamentos, clique em Desistir: as cobranças param na hora e nossa equipe devolve o valor.'],
  ['Tem teste grátis?', 'Sim: 7 dias do plano Core, sem cartão, uma vez por pessoa. No teste a cota de IA é menor que a do Core pago. Quando acaba, a IA pausa e tudo que você criou fica guardado para quando assinar.'],
  ['Tem desconto?', 'Sim: a primeira compra da conta tem desconto, aplicado sozinho no pagamento. No plano anual você também economiza 17% sobre 12 mensalidades.'],
  ['O pagamento é seguro?', 'Sim. Os dados do cartão são digitados direto no Mercado Pago: a NeuraField nunca vê nem guarda esses dados.'],
];

export default function Planos() {
  const { user, isDemo } = useAuth();
  const [ciclo, setCiclo] = useState<'mensal' | 'anual'>('mensal');
  const planos = usePlans();
  const pacotes = usePackages();
  const avulsos = somaAvulsos(useProducts().data);
  const [assinaturas, setAssinaturas] = useState<AssinaturaConta[]>([]);
  const { comprar, loadingKey } = useCheckout();
  const offline = planos.offline || pacotes.offline;
  const isAdmin = useIsAdmin();
  const admPlano = usePlanAdmin(planos.setData);
  const desconto = useDesconto();
  const admPacote = useProductAdmin(pacotes.setData, { categoria: 'pacote', recorrencia: 'unico' }, (p) => p.recorrencia === 'unico');

  // Só muda o texto do botão: se não carregar, o checkout avisa que o plano já renova sozinho
  useEffect(() => {
    if (!user || isDemo) { setAssinaturas([]); return; }
    api.pedidos.assinaturas().then((r) => setAssinaturas(r.assinaturas)).catch(() => {});
  }, [user?.id, isDemo]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="content wide hub pag">
      <header className="pag-topo pag-topo-centro">
        <Reveal className="sec-head">
          <p className="eyebrow">Planos</p>
          <h1 className="pag-titulo">Os três produtos. <span className="gradient-text">Um preço só.</span></h1>
          <p className="sec-lead">Os dois planos incluem NeuraBot, NeuraSheet e NeuraWave. A diferença está no limite de IA, na memória e nas automações.</p>
        </Reveal>
        <ChipGroup segmented label="Forma de cobrança" value={ciclo} onChange={setCiclo}
          options={[{ value: 'mensal', label: 'Mensal' }, { value: 'anual', label: `Anual · economize ${config.DESCONTO_ANUAL}%` }]} />
      </header>

      <DescontoBanner pct={desconto} />
      <FaixaTeste />

      {isAdmin && (
        <div className="admin-bar">
          <span><b>Modo administrador</b> · use o menu ⋯ de cada card para editar, renomear, mudar preço ou excluir.</span>
          <div className="row">
            <Button size="sm" variant="outline" onClick={admPlano.novo}><Plus className="icon icon-sm" />Novo plano</Button>
            <Button size="sm" variant="outline" onClick={admPacote.novo}><Plus className="icon icon-sm" />Novo pacote</Button>
          </div>
        </div>
      )}

      {offline && <div className="notice notice-warn"><TriangleAlert className="icon" />
        <p>Servidor indisponível no momento: os preços abaixo são uma prévia e a compra fica liberada quando a API voltar.</p></div>}

      <Stagger key={planos.loading ? "carregando" : "pronto"} className="plans">
        {(planos.data || []).map((p) => {
          const preco = ciclo === 'anual' ? p.precoAnual : p.precoMensal;
          const anual = ciclo === 'anual';
          const atual = user?.plano === p.slug && !user.teste;
          // Assinatura viva deste plano neste ciclo: comprar de novo cobraria duas vezes, então o botão leva para Pedidos
          const minha = assinaturas.find((a) => a.plano === p.slug && a.ciclo === ciclo && !a.recusada && !a.atrasada && ['ativa', 'pendente'].includes(a.status));
          const outroCiclo = assinaturas.some((a) => a.plano === p.slug && a.ciclo !== ciclo && a.status === 'ativa');
          const separados = p.slug === 'essencial' && avulsos ? avulsos * (anual ? 12 : 1) : 0;
          return (
            <StaggerItem key={p.slug} className={`plan${p.destaque ? ' is-featured' : ''}`}>
              {p.destaque && <span className="plan-badge"><Sparkles className="icon" style={{ width: 13, height: 13 }} />Recomendado para o dia a dia</span>}
              <div className="card-title-row">
                <div><h2>{p.nome}</h2><p className="card-text">{p.descricao}</p></div>
                {isAdmin && admPlano.menu(p)}
              </div>
              <div>
                <div className="price">
                  <motion.b key={`${p.slug}-${ciclo}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>{money(desconto > 0 ? aplicarDesconto(preco, desconto) : preco)}</motion.b>
                  <span>/ {ciclo === 'anual' ? 'ano' : 'mês'}</span>
                </div>
                {desconto > 0 && <span className="save">Na 1ª cobrança · depois {money(preco)}/{ciclo === 'anual' ? 'ano' : 'mês'}</span>}
                {anual && <span className="save">{desconto > 0 ? 'Depois da 1ª cobrança, equivale' : 'Equivale'} a {money(Math.round(p.precoAnual / 12))}/mês</span>}
                {separados > preco && (
                  <span className="save">Os três separados: {money(separados)}/{anual ? 'ano' : 'mês'}. Aqui você economiza {money(separados - preco)}.</span>
                )}
              </div>
              <ul>{p.recursos.map((r) => <li key={r}><Check className="icon" />{r}</li>)}</ul>
              {minha ? (
                <Button size="lg" variant="ghost" to="/conta/pedidos">
                  {minha.status === 'pendente' ? 'Cobrando seu cartão. Acompanhar'
                    : `Seu plano atual${minha.proximaCobranca ? ` · renova em ${date(minha.proximaCobranca)}` : ''}`}
                </Button>
              ) : (
                <Button size="lg" variant={p.destaque ? 'primary' : 'ghost'} disabled={offline}
                  loading={loadingKey === `${p.slug}-${ciclo}`}
                  onClick={() => comprar([{ tipo: 'plano', slug: p.slug, ciclo }], `${p.slug}-${ciclo}`)}>
                  {outroCiclo ? `Mudar para o ${ciclo}` : atual ? `Somar mais ${anual ? '1 ano' : '1 mês'}` : p.destaque ? `Assinar o ${p.nome}` : `Escolher ${p.nome}`}
                </Button>
              )}
            </StaggerItem>
          );
        })}
        {planos.loading && [0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 460, borderRadius: 24 }} />)}
      </Stagger>

      <p className="loja-nota"><RefreshCw className="icon icon-sm" aria-hidden />
        No cartão, renova sozinho até você cancelar em <Link to="/conta/pedidos">Pedidos e pagamentos</Link>. Ou pague só um período com Pix,
        boleto ou cartão. Você tem 7 dias para desistir e receber o dinheiro de volta.</p>

      <ComparativoPlanos />

      {Boolean(pacotes.data?.length) && <section className="hub-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Pacotes</p>
          <h2>Precisa de um extra? <span className="gradient-text">Compre só uma vez.</span></h2>
          <p className="sec-lead">Pagamento único, com Pix, cartão ou boleto. Soma ao que o seu plano já tem.</p>
        </Reveal>
        <Stagger key={pacotes.loading ? "carregando" : "pronto"} className="pac-grid">
          {(pacotes.data || []).map((p) => (
            <StaggerItem key={p.slug} className="pac-card">
              <div className="prod-topo"><Package className="prod-icon" aria-hidden />{isAdmin && admPacote.menu(p)}</div>
              <h3 className="pac-nome">{p.nome}</h3>
              <p className="prod-texto">{p.descricao}</p>
              <div className="prod-pe">
                <Preco preco={p.preco} final={desconto > 0 ? aplicarDesconto(p.preco, desconto) : null} />
                <Button variant="outline" size="sm" disabled={offline} loading={loadingKey === p.slug}
                  onClick={() => comprar([{ tipo: 'produto', slug: p.slug }], p.slug)}>Comprar</Button>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>}

      {isAdmin && <>{admPlano.dialogs}{admPacote.dialogs}</>}

      <section className="faq-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Dúvidas</p>
          <h2>Perguntas <span className="gradient-text">frequentes.</span></h2>
        </Reveal>
        <Reveal className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}<Plus className="icon" /></summary><p>{a}</p></details>
          ))}
        </Reveal>
      </section>
    </div>
  );
}

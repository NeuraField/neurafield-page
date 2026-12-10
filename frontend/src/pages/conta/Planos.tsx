import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Code2, HardDrive, LifeBuoy, Package, Plus, RefreshCw, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useIsAdmin, usePlanAdmin, useProductAdmin } from '../../components/admin/CatalogAdmin';
import { Button } from '../../components/ui/Button';
import { ChipGroup } from '../../components/ui/ChipGroup';
import { Reveal, Stagger, StaggerItem } from '../../components/ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { usePackages, usePlans } from '../../hooks/useCatalog';
import { useCheckout } from '../../hooks/useCheckout';
import { money } from '../../lib/format';
import { config } from '../../lib/config';
import { ComparativoPlanos } from '../../components/ComparativoPlanos';
import { DescontoBanner, Preco } from '../../components/loja/Preco';
import { FaixaTeste } from '../../components/loja/TesteGratis';
import { aplicarDesconto, useDesconto } from '../../hooks/useDesconto';

const ICONE_PACOTE: Record<string, LucideIcon> = { 'pacote-creditos-api': Code2, 'pacote-armazenamento': HardDrive, 'pacote-suporte': LifeBuoy };

const FAQ = [
  ['Qual a diferença entre Essencial e Core?', 'Os dois incluem NeuraBot, NeuraSheet e NeuraWave. O Core tem cerca de 3,5 vezes mais IA por mês, memória integrada entre as IAs (o que você faz num produto, os outros lembram), prompts maiores, mais planilhas e conexões, busca automática de dados e backups por mais tempo.'],
  ['O que acontece quando a IA do mês acaba?', 'Só a IA daquele produto pausa até o dia 1º; o resto continua funcionando (agendamentos, planilhas, histórico). Você pode mudar para o Core a qualquer momento.'],
  ['O que é a memória da Neura?', 'A Neura lembra do que você já pediu e analisou, para não precisar explicar tudo de novo. Você vê, busca e apaga cada lembrança no NeuraManager. No Core, a memória é compartilhada entre os três produtos.'],
  ['A cobrança é automática?', 'Sim. Planos e produtos são assinaturas: você paga uma vez no cartão e a renovação acontece sozinha a cada mês (ou ano, no anual). Cancele quando quiser em Pedidos e assinaturas; o acesso continua até o fim do período já pago.'],
  ['Posso trocar de plano depois?', 'Sim. Ao contratar outro plano ele passa a valer na hora. Para não pagar os dois, cancele a assinatura antiga em Pedidos e assinaturas.'],
  ['Como libero o NeuraManager?', 'Ele é liberado automaticamente assim que o pagamento de qualquer plano ou produto é aprovado.'],
  ['Quais formas de pagamento?', 'Planos e produtos: cartão de crédito, com renovação automática. Pacotes avulsos: Pix, cartão ou boleto. Tudo pelo checkout seguro do Mercado Pago.'],
  ['Tem teste grátis?', 'Sim: 7 dias do plano Core, sem cartão, uma vez por conta. No teste a cota de IA é menor que a do Core pago. Quando acaba, a IA pausa e tudo que você criou fica guardado para quando assinar.'],
  ['Tem desconto?', 'Sim: a primeira compra da conta tem desconto, aplicado sozinho no pagamento. No plano anual você também economiza 17% sobre 12 mensalidades.'],
  ['O pagamento é seguro?', 'Sim. Os dados do cartão são digitados direto no Mercado Pago — a NeuraField nunca vê nem guarda esses dados.'],
];

export default function Planos() {
  const { user } = useAuth();
  const [ciclo, setCiclo] = useState<'mensal' | 'anual'>('mensal');
  const planos = usePlans();
  const pacotes = usePackages();
  const { comprar, loadingKey } = useCheckout();
  const offline = planos.offline || pacotes.offline;
  const isAdmin = useIsAdmin();
  const admPlano = usePlanAdmin(planos.setData);
  const desconto = useDesconto();
  const admPacote = useProductAdmin(pacotes.setData, { categoria: 'pacote', recorrencia: 'unico' }, (p) => p.recorrencia === 'unico');

  return (
    <div className="content wide hub pag">
      <header className="pag-topo pag-topo-centro">
        <Reveal className="sec-head">
          <p className="eyebrow">Planos e pacotes</p>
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
          const atual = user?.plano === p.slug;
          return (
            <StaggerItem key={p.slug} className={`plan${p.destaque ? ' is-featured' : ''}`}>
              {p.destaque && <span className="plan-badge"><Sparkles className="icon" style={{ width: 13, height: 13 }} />Mais escolhido</span>}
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
                {ciclo === 'anual' && !desconto && <span className="save">Equivale a {money(Math.round(p.precoAnual / 12))}/mês</span>}
              </div>
              <ul>{p.recursos.map((r) => <li key={r}><Check className="icon" />{r}</li>)}</ul>
              <Button size="lg" variant={p.destaque ? 'primary' : 'ghost'} disabled={offline}
                loading={loadingKey === `${p.slug}-${ciclo}`}
                onClick={() => comprar([{ tipo: 'plano', slug: p.slug, ciclo }], `${p.slug}-${ciclo}`)}>
                {atual ? 'Renovar plano' : p.destaque ? `Assinar o ${p.nome}` : `Escolher ${p.nome}`}
              </Button>
            </StaggerItem>
          );
        })}
        {planos.loading && [0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 460, borderRadius: 24 }} />)}
      </Stagger>

      <p className="loja-nota"><RefreshCw className="icon icon-sm" aria-hidden />
        Renovação automática no cartão. Cancele quando quiser em <Link to="/conta/pedidos">Pedidos e assinaturas</Link>.</p>

      <ComparativoPlanos />

      <section className="hub-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Pacotes</p>
          <h2>Precisa de um extra? <span className="gradient-text">Compre só uma vez.</span></h2>
          <p className="sec-lead">Pagamento único, com Pix, cartão ou boleto. Soma ao que o seu plano já tem.</p>
        </Reveal>
        <Stagger key={pacotes.loading ? "carregando" : "pronto"} className="pac-grid">
          {(pacotes.data || []).map((p) => {
            const Icone = ICONE_PACOTE[p.slug] || Package;
            return (
              <StaggerItem key={p.slug} className="pac-card">
                <div className="prod-topo"><Icone className="prod-icon" aria-hidden />{isAdmin && admPacote.menu(p)}</div>
                <h3 className="pac-nome">{p.nome}</h3>
                <p className="prod-texto">{p.descricao}</p>
                <div className="prod-pe">
                  <Preco preco={p.preco} final={desconto > 0 ? aplicarDesconto(p.preco, desconto) : null} />
                  <Button variant="outline" size="sm" disabled={offline} loading={loadingKey === p.slug}
                    onClick={() => comprar([{ tipo: 'produto', slug: p.slug }], p.slug)}>Comprar</Button>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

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

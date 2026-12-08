import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Package, Plus, Sparkles, TriangleAlert } from 'lucide-react';
import { useIsAdmin, usePlanAdmin, useProductAdmin } from '../../components/admin/CatalogAdmin';
import { Button } from '../../components/ui/Button';
import { ChipGroup } from '../../components/ui/ChipGroup';
import { Reveal, Stagger, StaggerItem } from '../../components/ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { usePackages, usePlans } from '../../hooks/useCatalog';
import { useCheckout } from '../../hooks/useCheckout';
import { money } from '../../lib/format';
import { ComparativoPlanos } from '../../components/ComparativoPlanos';

const FAQ = [
  ['Qual a diferença entre Essencial e Core?', 'Os dois incluem NeuraBot, NeuraSheet e NeuraWave. O Core tem cerca de 3,5 vezes mais IA por mês, memória integrada entre as IAs (o que você faz num produto, os outros lembram), prompts maiores, mais planilhas e conexões, busca automática de dados e backups por mais tempo.'],
  ['O que acontece quando a IA do mês acaba?', 'Só a IA daquele produto pausa até o dia 1º; o resto continua funcionando (agendamentos, planilhas, histórico). Você pode mudar para o Core a qualquer momento.'],
  ['O que é a memória da Neura?', 'A Neura lembra do que você já pediu e analisou, para não precisar explicar tudo de novo. Você vê, busca e apaga cada lembrança no NeuraManager. No Core, a memória é compartilhada entre os três produtos.'],
  ['Posso trocar de plano depois?', 'Sim. Ao contratar outro plano ele passa a valer na hora; renovar o mesmo plano soma o novo período ao que ainda falta.'],
  ['Como libero o NeuraManager?', 'Ele é liberado automaticamente assim que o pagamento de qualquer plano ou produto é aprovado.'],
  ['Quais formas de pagamento?', 'Pix, cartão de crédito, cartão de débito e boleto, pelo checkout seguro do Mercado Pago.'],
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
  const admPacote = useProductAdmin(pacotes.setData, { categoria: 'pacote', recorrencia: 'unico' }, (p) => p.recorrencia === 'unico');

  return (
    <div className="content wide" style={{ gap: 36 }}>
      <Reveal style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
        <div className="eyebrow">Planos e pacotes</div>
        <h1 className="h1-settings" style={{ fontSize: 'clamp(30px, 4vw, 44px)' }}>Escolha o plano <span className="gradient-text">certo para você</span></h1>
        <p className="card-text" style={{ fontSize: 15, maxWidth: 560 }}>Os dois planos incluem NeuraBot, NeuraSheet e NeuraWave. A diferença está no limite de IA, na memória e nas automações.</p>
        <ChipGroup segmented label="Forma de cobrança" value={ciclo} onChange={setCiclo}
          options={[{ value: 'mensal', label: 'Mensal' }, { value: 'anual', label: 'Anual · economize ~17%' }]} />
      </Reveal>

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

      <Stagger className="plans">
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
                  <motion.b key={`${p.slug}-${ciclo}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>{money(preco)}</motion.b>
                  <span>/ {ciclo === 'anual' ? 'ano' : 'mês'}</span>
                </div>
                {ciclo === 'anual' && <span className="save">Equivale a {money(Math.round(p.precoAnual / 12))}/mês</span>}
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

      <Reveal><ComparativoPlanos /></Reveal>

      <section>
        <Reveal><h2 className="section-title">Pacotes avulsos</h2></Reveal>
        <Stagger className="cards-grid">
          {(pacotes.data || []).map((p) => (
            <StaggerItem key={p.slug} className="card card-link">
              <div className="card-title-row">
                <span className="icon-tile" style={{ color: '#a5b4fc' }}><Package className="icon" /></span>
                {isAdmin && admPacote.menu(p)}
              </div>
              <h3 className="card-title" style={{ fontSize: 17 }}>{p.nome}</h3>
              <p className="card-text" style={{ flex: 1 }}>{p.descricao}</p>
              <div className="row-between"><b style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>{money(p.preco)}</b>
                <Button variant="outline" size="sm" disabled={offline} loading={loadingKey === p.slug}
                  onClick={() => comprar([{ tipo: 'produto', slug: p.slug }], p.slug)}>Comprar</Button></div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {isAdmin && <>{admPlano.dialogs}{admPacote.dialogs}</>}

      <section>
        <Reveal><h2 className="section-title">Perguntas frequentes</h2></Reveal>
        <Reveal className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}<Plus className="icon" /></summary><p>{a}</p></details>
          ))}
        </Reveal>
      </section>
    </div>
  );
}

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Bot, Briefcase, Check, Code2, Megaphone, Package, Plug, Plus, Receipt, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useIsAdmin, useProductAdmin } from '../components/admin/CatalogAdmin';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Reveal } from '../components/ui/Reveal';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../hooks/useCatalog';
import { useCheckout } from '../hooks/useCheckout';
import { money } from '../lib/format';
import { infoProduto } from '../lib/neuraflow';
import type { Categoria, Product } from '../lib/types';

const ICONE_CAT: Record<Categoria, LucideIcon> = { software: Code2, servico: Briefcase, pacote: Package, integracao: Plug };
const ICONE_NEURA: Record<string, LucideIcon> = { neurabot: Bot, neurasheet: BarChart3, neurawave: Megaphone };

export default function Place() {
  const { data, setData, loading, offline } = useProducts();
  const { user, isDemo } = useAuth();
  const isAdmin = useIsAdmin();
  const adm = useProductAdmin(setData, { recorrencia: 'mensal' }, (p) => p.recorrencia !== 'unico');
  const { comprar, loadingKey } = useCheckout();

  // Produtos da NeuraFlow primeiro, na ordem em que aparecem no NeuraManager
  const lista = useMemo(() => {
    const ordem = (p: Product) => (infoProduto(p.slug) ? ['neurabot', 'neurasheet', 'neurawave'].indexOf(p.slug) : 10);
    return [...(data || [])].sort((a, b) => ordem(a) - ordem(b));
  }, [data]);

  return (
    <>
      <PageHeader eyebrow="NeuraPlace" title="Neura" highlight="Place"
        subtitle="Escolha uma ferramenta, pague em poucos passos e use na hora pelo NeuraManager."
        actions={<>
          {isAdmin && <Button variant="outline" onClick={adm.novo}><Plus className="icon" />Novo produto</Button>}
          <Button variant="ghost" to="/conta/pedidos"><Receipt className="icon" />Meus pedidos</Button>
        </>} />

      <div className="content">
        {offline && (
          <div className="notice notice-warn"><TriangleAlert className="icon" />
            <p>Não conseguimos falar com o servidor agora. Os produtos abaixo são uma prévia; a compra volta quando a conexão voltar.</p></div>
        )}

        <motion.div layout className="cards-grid place-grid">
          {loading && Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton" style={{ height: 380, borderRadius: 16 }} />)}
          <AnimatePresence mode="popLayout">
            {lista.map((p) => {
              const info = infoProduto(p.slug);
              const Icone = ICONE_NEURA[p.slug] || ICONE_CAT[p.categoria];
              const tem = Boolean(user && !isDemo && user.produtos.includes(p.slug));
              return (
                <motion.article key={p.slug} layout className="card place-card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
                  <div className="card-title-row">
                    <span className="place-icon"><Icone className="icon" aria-hidden /></span>
                    {isAdmin && adm.menu(p)}
                  </div>
                  <div>
                    <h3 className="card-title place-name">{p.nome}</h3>
                    <p className="card-text">{info?.descricao || p.descricao}</p>
                  </div>
                  {info && (
                    <ul className="check-list">
                      {info.faz.map((f) => <li key={f}><Check className="icon icon-sm" />{f}</li>)}
                    </ul>
                  )}
                  {info && (
                    <p className="place-meta">{info.redes.length ? `Funciona em ${info.redes.map((r) => r.nome).join(' e ')}. Sem chave de API.`
                      : 'Usado direto no NeuraManager.'}</p>
                  )}
                  <div className="place-foot">
                    <div className="price"><b>{money(p.preco)}</b><span>/ {p.recorrencia === 'anual' ? 'ano' : 'mês'}</span></div>
                    {tem
                      ? <Button variant="ghost" to={info ? `/neuramanager/${p.slug}` : '/neuramanager'}>Abrir</Button>
                      : <Button disabled={offline} loading={loadingKey === p.slug}
                          onClick={() => comprar([{ tipo: 'produto', slug: p.slug }], p.slug)}>Comprar</Button>}
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {isAdmin && adm.dialogs}

        <Reveal>
          <section className="place-how">
            <h2 className="section-title">Como funciona</h2>
            <ol className="steps-inline">
              <li><b>1</b><span>Escolha o produto e clique em Comprar. Se ainda não tiver conta, você cria uma na hora.</span></li>
              <li><b>2</b><span>Pague com cartão, Pix ou boleto, sem sair do site. Processado pelo Mercado Pago.</span></li>
              <li><b>3</b><span>Pagamento aprovado, o produto aparece no NeuraManager, pronto para configurar.</span></li>
            </ol>
          </section>
        </Reveal>

        <Reveal>
          <section className="card dashed row-between" style={{ flexDirection: 'row' }}>
            <div><h2 className="card-title">Precisa de algo sob medida?</h2>
              <p className="card-text">Conte o que você precisa e a equipe NeuraField monta uma proposta.</p></div>
            <Button variant="ghost" to="/neurapartners">Falar com a equipe</Button>
          </section>
        </Reveal>
      </div>
    </>
  );
}

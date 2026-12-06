import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Briefcase, Code2, Lock, Package, Plug, Plus, Receipt, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useIsAdmin, useProductAdmin } from '../components/admin/CatalogAdmin';
import { Button } from '../components/ui/Button';
import { ChipGroup } from '../components/ui/ChipGroup';
import { PageHeader } from '../components/ui/PageHeader';
import { Reveal } from '../components/ui/Reveal';
import { SpotlightCard } from '../components/ui/Spotlight';
import { useProducts } from '../hooks/useCatalog';
import { useCheckout } from '../hooks/useCheckout';
import { money } from '../lib/format';
import type { Categoria } from '../lib/types';

const CAT: Record<Categoria, { label: string; tag: string; icon: LucideIcon }> = {
  software:   { label: 'Software',   tag: 'tag-cyan',   icon: Code2 },
  servico:    { label: 'Serviço',    tag: 'tag-purple', icon: Briefcase },
  pacote:     { label: 'Pacote',     tag: 'tag-warn',   icon: Package },
  integracao: { label: 'Integração', tag: 'tag-green',  icon: Plug },
};

type Filtro = 'all' | Categoria;
type Ordem = 'relevancia' | 'menor' | 'maior';

export default function Place() {
  const { data, setData, loading, offline } = useProducts();
  const isAdmin = useIsAdmin();
  const adm = useProductAdmin(setData, { recorrencia: 'mensal' }, (p) => p.recorrencia !== 'unico');
  const { comprar, loadingKey } = useCheckout();
  const [filtro, setFiltro] = useState<Filtro>('all');
  const [ordem, setOrdem] = useState<Ordem>('relevancia');

  const lista = useMemo(() => {
    const l = (data || []).filter((p) => filtro === 'all' || p.categoria === filtro);
    if (ordem === 'menor') return [...l].sort((a, b) => a.preco - b.preco);
    if (ordem === 'maior') return [...l].sort((a, b) => b.preco - a.preco);
    return l;
  }, [data, filtro, ordem]);

  return (
    <>
      <PageHeader eyebrow="NeuraPlace · Marketplace" title="Neura" highlight="Place"
        subtitle="Produtos e serviços tecnológicos de ponta. Escolha, compare e adquira as ferramentas que impulsionam o seu projeto."
        actions={<>
          {isAdmin && <Button variant="outline" onClick={adm.novo}><Plus className="icon" />Novo produto</Button>}
          <Button variant="ghost" to="/conta/pedidos"><Receipt className="icon" />Meus pedidos</Button>
          <Button to="/conta/planos">Ver planos</Button>
        </>} />

      <div className="content">
        <Reveal className="notice">
          <Lock className="icon icon-lg" />
          <p>Ao concluir a compra de qualquer produto, o <strong>NeuraManager</strong> é liberado automaticamente na sua conta.
            Pagamento processado com segurança pelo <strong>Mercado Pago</strong> (Pix, cartão ou boleto).</p>
        </Reveal>
        {offline && (
          <div className="notice notice-warn"><TriangleAlert className="icon" />
            <p>Não conseguimos falar com o servidor agora. Os produtos abaixo são uma prévia; a compra fica disponível quando a API voltar.</p></div>
        )}

        <div className="toolbar">
          <ChipGroup<Filtro> label="Filtrar por categoria" value={filtro} onChange={setFiltro} options={[
            { value: 'all', label: 'Todos' }, { value: 'software', label: 'Software' }, { value: 'servico', label: 'Serviços' },
            { value: 'pacote', label: 'Pacotes' }, { value: 'integracao', label: 'Integrações' },
          ]} />
          <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <label htmlFor="ordem">Ordenar por</label>
            <select id="ordem" className="select" style={{ width: 'auto', minHeight: 40 }} value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
              <option value="relevancia">Mais relevantes</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option>
            </select>
          </div>
        </div>

        <motion.div layout className="cards-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(250px, 100%), 1fr))' }}>
          {loading && Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" style={{ height: 330, borderRadius: 20 }} />)}
          <AnimatePresence mode="popLayout">
            {lista.map((p) => {
              const c = CAT[p.categoria];
              return (
                <motion.div key={p.slug} layout initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} style={{ display: 'flex' }}>
                  <SpotlightCard as="article" className="product card-link" style={{ flex: 1 }}>
                    <div className="product-media">
                      <c.icon className="icon" aria-hidden />
                      <span className={`tag ${c.tag}`}>{c.label}</span>
                      {p.destaque && <span className="tag tag-purple badge-star"><Sparkles className="icon" style={{ width: 12, height: 12 }} />Destaque</span>}
                    </div>
                    <div className="product-body">
                      <div className="card-title-row">
                        <h3 className="card-title" style={{ fontSize: 18 }}>{p.nome}</h3>
                        {isAdmin && adm.menu(p)}
                      </div>
                      <p className="card-text" style={{ flex: 1 }}>{p.descricao}</p>
                      <div className="price"><b>{money(p.preco)}</b><span>/ {p.recorrencia === 'anual' ? 'ano' : 'mês'}</span></div>
                      <Button block disabled={offline} loading={loadingKey === p.slug}
                        onClick={() => comprar([{ tipo: 'produto', slug: p.slug }], p.slug)}>Comprar</Button>
                    </div>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {isAdmin && adm.dialogs}

        <Reveal>
          <section className="card dashed row-between" style={{ flexDirection: 'row' }}>
            <div><h2 className="card-title">Precisa de algo sob medida?</h2>
              <p className="card-text">Conte o que o seu projeto precisa e a equipe NeuraField monta uma proposta personalizada.</p></div>
            <Button variant="outline" to="/neurapartners">Solicitar proposta</Button>
          </section>
        </Reveal>
      </div>
    </>
  );
}

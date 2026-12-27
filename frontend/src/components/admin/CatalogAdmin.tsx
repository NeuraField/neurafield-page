/**
 * Ferramentas de administração do catálogo (só aparecem para quem tem papel "admin"):
 *   <CardMenu>      — botão ⋯ no canto do card com editar, renomear, mudar preço, destacar e excluir;
 *   <ProductDialog> — criar ou editar produto/pacote;
 *   <PlanDialog>    — criar ou editar plano;
 *   <ConfirmDialog> — confirmação antes de excluir.
 * Quem libera o papel é o backend (variável ADMIN_EMAILS); o frontend só esconde os botões.
 */
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CircleDollarSign, MoreHorizontal, Pencil, Sparkles, Trash2, Type, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { config } from '../../lib/config';
import type { Categoria, Plan, PlanInput, Product, ProductInput } from '../../lib/types';
import { Button } from '../ui/Button';

/** Pode editar o catálogo: cargo da equipe com a permissão "catalogo" (o backend confere de novo). */
export const useIsAdmin = () => Boolean(useAuth().user?.equipe?.permissoes.includes('catalogo'));

export type EditMode = 'full' | 'rename' | 'price';

/* ─── Dinheiro: "49,90" ⇄ 4990 ───────────────────────────── */
const toReais = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');
function toCentavos(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (!limpo) return null;
  const n = Number(limpo);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/* ─── Menu ⋯ ─────────────────────────────────────────────── */
interface MenuProps {
  nome: string;
  destaque: boolean;
  onEdit: (mode: EditMode) => void;
  onToggleDestaque: () => void;
  onDelete: () => void;
}

export function CardMenu({ nome, destaque, onEdit, onToggleDestaque, onDelete }: MenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const fora = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); };
  }, [open]);

  const acao = (fn: () => void) => () => { setOpen(false); fn(); };
  const itens: [ReactNode, string, () => void, boolean?][] = [
    [<Pencil className="icon icon-sm" />, 'Editar tudo', acao(() => onEdit('full'))],
    [<Type className="icon icon-sm" />, 'Renomear', acao(() => onEdit('rename'))],
    [<CircleDollarSign className="icon icon-sm" />, 'Mudar preço', acao(() => onEdit('price'))],
    [<Sparkles className="icon icon-sm" />, destaque ? 'Remover destaque' : 'Destacar', acao(onToggleDestaque)],
    [<Trash2 className="icon icon-sm" />, 'Excluir', acao(onDelete), true],
  ];

  return (
    <div className="card-menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button type="button" className="card-menu-btn" aria-label={`Opções de ${nome}`} aria-haspopup="menu"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <MoreHorizontal className="icon" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div id={id} role="menu" className="card-menu-list" initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: -4 }} transition={{ duration: 0.14 }}>
            {itens.map(([icon, label, fn, perigo], i) => (
              <button key={label} type="button" role="menuitem" className={`card-menu-item${perigo ? ' danger' : ''}`}
                onClick={fn} autoFocus={i === 0}>{icon}{label}</button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Janela (modal) genérica ────────────────────────────── */
function Dialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="modal dialog" role="dialog" aria-modal="true" aria-label={title}
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
            <header className="dialog-head">
              <h2>{title}</h2>
              <button type="button" className="card-menu-btn" aria-label="Fechar" onClick={onClose}><X className="icon" /></button>
            </header>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function useSalvar() {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState('');
  const run = async (fn: () => Promise<void>, ok: string) => {
    setSaving(true); setErro('');
    try { await fn(); toast(ok, 'success'); return true; }
    catch (e) { setErro(e instanceof ApiError ? e.message : 'Não foi possível salvar.'); return false; }
    finally { setSaving(false); }
  };
  return { saving, erro, setErro, run };
}

const CATEGORIAS: [Categoria, string][] = [['software', 'Software'], ['servico', 'Serviço'], ['pacote', 'Pacote'], ['integracao', 'Integração']];

/* ─── Produto / pacote ───────────────────────────────────── */
interface ProductDialogProps {
  open: boolean;
  mode: EditMode;
  produto: Product | null;          // null = novo
  defaults?: Partial<ProductInput>; // valores iniciais de um item novo (ex.: pacote avulso)
  onClose: () => void;
  onSave: (dados: Partial<ProductInput>) => Promise<void>;
}

export function ProductDialog({ open, mode, produto, defaults, onClose, onSave }: ProductDialogProps) {
  const [f, setF] = useState({ nome: '', descricao: '', categoria: 'software' as Categoria, preco: '',
    recorrencia: 'mensal' as ProductInput['recorrencia'], destaque: false });
  const { saving, erro, setErro, run } = useSalvar();

  useEffect(() => {
    if (!open) return;
    const base = { ...defaults, ...produto };
    setF({ nome: base.nome ?? '', descricao: base.descricao ?? '', categoria: base.categoria ?? 'software',
      preco: base.preco !== undefined ? toReais(base.preco) : '', recorrencia: base.recorrencia ?? 'mensal', destaque: base.destaque ?? false });
    setErro('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const mostra = (campo: 'nome' | 'preco' | 'resto') => mode === 'full' || (mode === 'rename' && campo === 'nome') || (mode === 'price' && campo === 'preco');
  const titulo = !produto ? 'Novo item' : mode === 'rename' ? `Renomear "${produto.nome}"` : mode === 'price' ? `Preço de "${produto.nome}"` : `Editar "${produto.nome}"`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const dados: Partial<ProductInput> = {};
    if (mostra('nome')) dados.nome = f.nome.trim();
    if (mostra('preco')) {
      const c = toCentavos(f.preco);
      if (c === null) { setErro('Informe um preço válido, por exemplo 49,90.'); return; }
      dados.preco = c;
    }
    if (mostra('resto')) Object.assign(dados, { descricao: f.descricao.trim() || null, categoria: f.categoria, recorrencia: f.recorrencia, destaque: f.destaque });
    if (await run(() => onSave(dados), produto ? 'Alterações salvas.' : 'Item criado.')) onClose();
  };

  return (
    <Dialog open={open} title={titulo} onClose={onClose}>
      <form className="dialog-body" onSubmit={submit} noValidate>
        {mostra('nome') && (
          <div className="field"><label htmlFor="adm-nome">Nome</label>
            <input id="adm-nome" className="input" value={f.nome} maxLength={120} autoFocus required
              onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
        )}
        {mostra('resto') && (
          <div className="field"><label htmlFor="adm-desc">Descrição</label>
            <textarea id="adm-desc" className="textarea" value={f.descricao} maxLength={600} rows={3}
              onChange={(e) => setF({ ...f, descricao: e.target.value })} /></div>
        )}
        <div className="form-grid">
          {mostra('preco') && (
            <div className="field"><label htmlFor="adm-preco">Preço (R$)</label>
              <input id="adm-preco" className="input" inputMode="decimal" onFocus={(e) => e.target.select()} placeholder="49,90" value={f.preco}
                autoFocus={mode === 'price'} onChange={(e) => setF({ ...f, preco: e.target.value })} /></div>
          )}
          {mostra('resto') && (
            <>
              <div className="field"><label htmlFor="adm-cat">Categoria</label>
                <select id="adm-cat" className="select" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value as Categoria })}>
                  {CATEGORIAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></div>
              <div className="field"><label htmlFor="adm-rec">Cobrança</label>
                <select id="adm-rec" className="select" value={f.recorrencia}
                  onChange={(e) => setF({ ...f, recorrencia: e.target.value as ProductInput['recorrencia'] })}>
                  <option value="mensal">Mensal (NeuraPlace)</option><option value="anual">Anual (NeuraPlace)</option>
                  <option value="unico">Compra única (pacote avulso)</option>
                </select></div>
            </>
          )}
        </div>
        {mostra('resto') && (
          <label className="check-row"><input type="checkbox" checked={f.destaque} onChange={(e) => setF({ ...f, destaque: e.target.checked })} />
            Mostrar como destaque</label>
        )}
        {erro && <p className="field-error" role="alert">{erro}</p>}
        <footer className="dialog-foot">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={saving}>{produto ? 'Salvar' : 'Criar'}</Button>
        </footer>
      </form>
    </Dialog>
  );
}

/* ─── Plano ──────────────────────────────────────────────── */
interface PlanDialogProps {
  open: boolean;
  mode: EditMode;
  plano: Plan | null;
  onClose: () => void;
  onSave: (dados: Partial<PlanInput>) => Promise<void>;
}

export function PlanDialog({ open, mode, plano, onClose, onSave }: PlanDialogProps) {
  const [f, setF] = useState({ nome: '', descricao: '', mensal: '', recursos: '', destaque: false });
  const { saving, erro, setErro, run } = useSalvar();

  useEffect(() => {
    if (!open) return;
    setF({ nome: plano?.nome ?? '', descricao: plano?.descricao ?? '', mensal: plano ? toReais(plano.precoMensal) : '',
      recursos: (plano?.recursos ?? []).join('\n'), destaque: plano?.destaque ?? false });
    setErro('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const mostra = (campo: 'nome' | 'preco' | 'resto') => mode === 'full' || (mode === 'rename' && campo === 'nome') || (mode === 'price' && campo === 'preco');
  const titulo = !plano ? 'Novo plano' : mode === 'rename' ? `Renomear "${plano.nome}"` : mode === 'price' ? `Preços de "${plano.nome}"` : `Editar "${plano.nome}"`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const dados: Partial<PlanInput> = {};
    if (mostra('nome')) dados.nome = f.nome.trim();
    if (mostra('preco')) {
      const m = toCentavos(f.mensal);
      if (m === null) { setErro('Informe o preço mensal, por exemplo 69,90.'); return; }
      Object.assign(dados, { precoMensal: m });   // o anual a API calcula (desconto fixo do plano anual)
    }
    if (mostra('resto')) Object.assign(dados, { descricao: f.descricao.trim() || null, destaque: f.destaque,
      recursos: f.recursos.split('\n').map((r) => r.trim()).filter(Boolean) });
    if (await run(() => onSave(dados), plano ? 'Plano atualizado.' : 'Plano criado.')) onClose();
  };

  return (
    <Dialog open={open} title={titulo} onClose={onClose}>
      <form className="dialog-body" onSubmit={submit} noValidate>
        {mostra('nome') && (
          <div className="field"><label htmlFor="pl-nome">Nome do plano</label>
            <input id="pl-nome" className="input" value={f.nome} maxLength={80} autoFocus onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
        )}
        {mostra('resto') && (
          <div className="field"><label htmlFor="pl-desc">Descrição curta</label>
            <input id="pl-desc" className="input" value={f.descricao} maxLength={600} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></div>
        )}
        {mostra('preco') && (
          <div className="form-grid">
            <div className="field"><label htmlFor="pl-m">Preço mensal (R$)</label>
              <input id="pl-m" className="input" inputMode="decimal" onFocus={(e) => e.target.select()} placeholder="79,90" value={f.mensal} autoFocus={mode === 'price'}
                onChange={(e) => setF({ ...f, mensal: e.target.value })} /></div>
            <div className="field"><label htmlFor="pl-a">Preço anual (R$) · {config.DESCONTO_ANUAL}% de desconto, automático</label>
              <input id="pl-a" className="input" readOnly aria-readonly="true"
                value={(() => { const m = toCentavos(f.mensal); return m === null ? '' : toReais(Math.round(m * 12 * (1 - config.DESCONTO_ANUAL / 100))); })()} /></div>
          </div>
        )}
        {mostra('resto') && (
          <>
            <div className="field"><label htmlFor="pl-rec">Recursos (um por linha)</label>
              <textarea id="pl-rec" className="textarea" rows={5} value={f.recursos} onChange={(e) => setF({ ...f, recursos: e.target.value })} /></div>
            <label className="check-row"><input type="checkbox" checked={f.destaque} onChange={(e) => setF({ ...f, destaque: e.target.checked })} />
              Marcar como "Recomendado para o dia a dia"</label>
          </>
        )}
        {erro && <p className="field-error" role="alert">{erro}</p>}
        <footer className="dialog-foot">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={saving}>{plano ? 'Salvar' : 'Criar plano'}</Button>
        </footer>
      </form>
    </Dialog>
  );
}

/* ─── Confirmação de exclusão ────────────────────────────── */
export function ConfirmDialog({ open, nome, onClose, onConfirm }: { open: boolean; nome: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const { saving, erro, setErro, run } = useSalvar();
  useEffect(() => { if (open) setErro(''); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} title={`Excluir "${nome}"?`} onClose={onClose}>
      <div className="dialog-body">
        <p className="card-text">O item sai do catálogo na hora. Pedidos e compras antigas continuam registrados normalmente.</p>
        {erro && <p className="field-error" role="alert">{erro}</p>}
        <footer className="dialog-foot">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="danger" loading={saving} onClick={async () => { if (await run(onConfirm, 'Item excluído.')) onClose(); }}>
            <Trash2 className="icon icon-sm" />Excluir</Button>
        </footer>
      </div>
    </Dialog>
  );
}

/* ─── Ligação pronta com uma lista (NeuraPlace, pacotes, planos) ─── */

type Setter<T> = (fn: (lista: T[] | null) => T[] | null) => void;

/** Produtos e pacotes: devolve o menu de cada card, o botão "novo" e as janelas. */
export function useProductAdmin(setData: Setter<Product>, defaults?: Partial<ProductInput>,
  pertence: (p: Product) => boolean = () => true) {
  const [edit, setEdit] = useState<{ produto: Product | null; mode: EditMode } | null>(null);
  const [apagar, setApagar] = useState<Product | null>(null);

  const salvar = async (dados: Partial<ProductInput>) => {
    if (edit?.produto) {
      const { produto } = await api.admin.editarProduto(edit.produto.slug, dados);
      setData((l) => (l || []).map((p) => (p.slug === produto.slug ? produto : p)).filter(pertence));
    } else {
      const { produto } = await api.admin.criarProduto({ ...defaults, ...dados } as ProductInput);
      if (pertence(produto)) setData((l) => [...(l || []), produto]);
    }
  };
  const alternarDestaque = async (p: Product) => {
    const { produto } = await api.admin.editarProduto(p.slug, { destaque: !p.destaque });
    setData((l) => (l || []).map((x) => (x.slug === produto.slug ? produto : x)));
  };

  return {
    novo: () => setEdit({ produto: null, mode: 'full' }),
    menu: (p: Product) => (
      <CardMenu nome={p.nome} destaque={p.destaque} onEdit={(mode) => setEdit({ produto: p, mode })}
        onToggleDestaque={() => { alternarDestaque(p).catch(() => {}); }} onDelete={() => setApagar(p)} />
    ),
    dialogs: (
      <>
        <ProductDialog open={!!edit} mode={edit?.mode ?? 'full'} produto={edit?.produto ?? null} defaults={defaults}
          onClose={() => setEdit(null)} onSave={salvar} />
        <ConfirmDialog open={!!apagar} nome={apagar?.nome ?? ''} onClose={() => setApagar(null)}
          onConfirm={async () => {
            await api.admin.excluirProduto(apagar!.slug);
            setData((l) => (l || []).filter((p) => p.slug !== apagar!.slug));
          }} />
      </>
    ),
  };
}

/** Planos: mesma ideia do useProductAdmin. */
export function usePlanAdmin(setData: Setter<Plan>) {
  const [edit, setEdit] = useState<{ plano: Plan | null; mode: EditMode } | null>(null);
  const [apagar, setApagar] = useState<Plan | null>(null);

  const trocar = (plano: Plan) => setData((l) => (l || []).map((p) => (p.slug === plano.slug ? plano : p)));
  const salvar = async (dados: Partial<PlanInput>) => {
    if (edit?.plano) trocar((await api.admin.editarPlano(edit.plano.slug, dados)).plano);
    else { const { plano } = await api.admin.criarPlano(dados as PlanInput); setData((l) => [...(l || []), plano]); }
  };

  return {
    novo: () => setEdit({ plano: null, mode: 'full' }),
    menu: (p: Plan) => (
      <CardMenu nome={p.nome} destaque={p.destaque} onEdit={(mode) => setEdit({ plano: p, mode })}
        onToggleDestaque={() => { api.admin.editarPlano(p.slug, { destaque: !p.destaque }).then((r) => trocar(r.plano)).catch(() => {}); }}
        onDelete={() => setApagar(p)} />
    ),
    dialogs: (
      <>
        <PlanDialog open={!!edit} mode={edit?.mode ?? 'full'} plano={edit?.plano ?? null} onClose={() => setEdit(null)} onSave={salvar} />
        <ConfirmDialog open={!!apagar} nome={apagar?.nome ?? ''} onClose={() => setApagar(null)}
          onConfirm={async () => {
            await api.admin.excluirPlano(apagar!.slug);
            setData((l) => (l || []).filter((p) => p.slug !== apagar!.slug));
          }} />
      </>
    ),
  };
}

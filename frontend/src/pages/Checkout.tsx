/**
 * Checkout do site (exige login — sem conta, o RequireAuth leva para /login e volta para cá).
 *
 *   /checkout?produto=neurabot      1. resumo + conta que o produto vai gerenciar (NeuraBot / NeuraWave)
 *   /checkout?plano=x&ciclo=anual        → cria o pedido e segue para o passo 2
 *   /checkout/:pedidoId             2. formulário do Mercado Pago (cartão, Pix, boleto) dentro do site
 *
 * Pagou → o backend libera o produto e o NeuraManager na hora (cartão) ou quando o Mercado Pago
 * confirmar (Pix e boleto, pelo webhook). Esta tela acompanha e leva para /pagamento/sucesso.
 *
 * Produtos mensais e planos são assinaturas: só cartão de crédito, e o Mercado Pago cobra sozinho a cada ciclo.
 * Primeira compra da conta tem desconto (só na primeira cobrança), mostrado no resumo.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, CreditCard, FileText, Loader2, Lock, QrCode } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { money } from '../lib/format';
import { montarPagamento, motivoRecusa, type DadosBrick } from '../lib/mercadopago';
import { infoProduto } from '../lib/neuraflow';
import type { Ativacao, CartItem, Order, Pagamento, PagamentoConfig, RedeGerenciada } from '../lib/types';

export default function Checkout() {
  const { pedidoId } = useParams();
  return pedidoId ? <Pagar pedidoId={pedidoId} key={pedidoId} /> : <Resumo />;
}

function Moldura({ passo, children }: { passo: 1 | 2; children: React.ReactNode }) {
  return (
    <div className="content narrow checkout">
      <div className="row-between">
        <Link className="link" to="/neuraplace"><ArrowLeft className="icon icon-sm" />Voltar ao NeuraPlace</Link>
        <ol className="checkout-steps" aria-label="Etapas da compra">
          <li aria-current={passo === 1 ? 'step' : undefined}>Resumo</li>
          <li aria-current={passo === 2 ? 'step' : undefined}>Pagamento</li>
        </ol>
      </div>
      {children}
      <p className="checkout-safe"><Lock className="icon icon-sm" />
        Pagamento processado pelo Mercado Pago. Os dados do cartão são digitados no formulário deles: a NeuraField não vê nem guarda o número do cartão.</p>
    </div>
  );
}

// ─── Passo 1: resumo e conta gerenciada ──────────────────────

interface Item { slug: string; nome: string; descricao: string; preco: number; periodo: string; tipo: 'plano' | 'produto' }

function Resumo() {
  const [q] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const slugProduto = q.get('produto');
  const slugPlano = q.get('plano');
  const ciclo = q.get('ciclo') === 'anual' ? 'anual' : 'mensal';
  const qtd = Math.min(20, Math.max(1, Number(q.get('qtd')) || 1));
  const info = slugProduto ? infoProduto(slugProduto) : undefined;
  const precisaConta = Boolean(info?.redes.length);

  const [item, setItem] = useState<Item | null>(null);
  const [erroCarga, setErroCarga] = useState('');
  const [conta, setConta] = useState<Ativacao>({ usuario: '', email: user?.email || '', redes: info?.redes.map((r) => r.id) || [] });
  const [erro, setErro] = useState<{ msg: string; campo?: string }>({ msg: '' });
  const [enviando, setEnviando] = useState(false);
  const [desconto, setDesconto] = useState(0);

  useEffect(() => { api.pedidos.desconto().then((r) => setDesconto(r.percentual)).catch(() => {}); }, []);

  useEffect(() => {
    (async () => {
      try {
        if (slugProduto) {
          const { produto: p } = await api.catalogo.produto(slugProduto);
          setItem({ slug: p.slug, nome: p.nome, descricao: p.descricao, preco: p.preco * (p.recorrencia === 'unico' ? qtd : 1), tipo: 'produto',
            periodo: p.recorrencia === 'unico' ? (qtd > 1 ? `${qtd} unidades` : 'compra única') : p.recorrencia === 'anual' ? 'por ano' : 'por mês' });
        } else if (slugPlano) {
          const p = (await api.catalogo.planos()).planos.find((x) => x.slug === slugPlano);
          if (!p) throw new Error('Plano não encontrado.');
          setItem({ slug: p.slug, nome: `Plano ${p.nome}`, descricao: p.descricao, tipo: 'plano',
            preco: ciclo === 'anual' ? p.precoAnual : p.precoMensal, periodo: ciclo === 'anual' ? 'por ano' : 'por mês' });
        } else throw new Error('Escolha um produto no NeuraPlace.');
      } catch (e) { setErroCarga((e as Error).message); }
    })();
  }, [slugProduto, slugPlano, ciclo, qtd]);

  const alternarRede = (r: RedeGerenciada) =>
    setConta((c) => ({ ...c, redes: c.redes.includes(r) ? c.redes.filter((x) => x !== r) : [...c.redes, r] }));

  async function continuar(e: FormEvent) {
    e.preventDefault();
    if (!item) return;
    setErro({ msg: '' });
    if (precisaConta && !conta.redes.length) return setErro({ msg: 'Escolha pelo menos uma rede.', campo: 'ativacao.redes' });
    const carrinho: CartItem = item.tipo === 'plano'
      ? { tipo: 'plano', slug: item.slug, ciclo }
      : { tipo: 'produto', slug: item.slug, ...(qtd > 1 ? { quantidade: qtd } : {}), ...(precisaConta ? { ativacao: conta } : {}) };
    setEnviando(true);
    try {
      const { pedido } = await api.pedidos.checkout([carrinho]);
      navigate(`/checkout/${pedido.id}`, { replace: true });
    } catch (err) {
      setEnviando(false);
      const msg = err instanceof ApiError ? err.message : 'Não foi possível iniciar a compra.';
      if (err instanceof ApiError && err.campo) setErro({ msg, campo: err.campo });
      else toast(msg, 'error');
    }
  }

  if (erroCarga) {
    return <Moldura passo={1}><div className="panel"><p>{erroCarga}</p><Button to="/neuraplace">Ver produtos</Button></div></Moldura>;
  }
  if (!item) return <Moldura passo={1}><div className="skeleton" style={{ height: 260 }} /></Moldura>;

  const jaTem = user?.produtos.includes(item.slug);
  const erroDe = (campo: string) => (erro.campo?.startsWith(campo) ? erro.msg : '');

  return (
    <Moldura passo={1}>
      <form className="checkout-grid" onSubmit={continuar}>
        <section className="panel">
          <h1 className="checkout-title">{item.nome}</h1>
          <p className="card-text">{item.descricao}</p>
          {info && (
            <ul className="check-list">
              {info.faz.map((f) => <li key={f}><Check className="icon icon-sm" />{f}</li>)}
            </ul>
          )}
          {jaTem && <div className="notice"><p>Você já tem o {item.nome}. Comprar de novo soma mais um período ao que falta.</p></div>}

          {precisaConta && info && (
            <fieldset className="checkout-conta">
              <legend>Conta que o {info.nome} vai cuidar</legend>
              <p className="field-hint">Não precisa de chave de API nem de senha. Depois do pagamento, você autoriza o acesso
                com um clique no NeuraManager, pelo login oficial da rede.</p>
              <div className="form-grid">
                <div className="field"><label htmlFor="conta-usuario">Nome de usuário</label>
                  <input id="conta-usuario" className="input" required minLength={2} maxLength={60} autoComplete="off"
                    placeholder={info.slug === 'neurabot' ? '@suaempresa ou (11) 90000-0000' : '@suaempresa'}
                    aria-invalid={Boolean(erroDe('ativacao.usuario'))}
                    value={conta.usuario} onChange={(e) => setConta((c) => ({ ...c, usuario: e.target.value }))} />
                  {erroDe('ativacao.usuario') && <span className="field-error">{erroDe('ativacao.usuario')}</span>}</div>
                <div className="field"><label htmlFor="conta-email">E-mail dessa conta</label>
                  <input id="conta-email" className="input" type="email" required maxLength={254} autoComplete="email"
                    aria-invalid={Boolean(erroDe('ativacao.email'))}
                    value={conta.email} onChange={(e) => setConta((c) => ({ ...c, email: e.target.value }))} />
                  {erroDe('ativacao.email') && <span className="field-error">{erroDe('ativacao.email')}</span>}</div>
              </div>
              <div className="field"><span className="field-label">Onde ele vai atuar</span>
                <div className="chips" role="group" aria-label="Redes">
                  {info.redes.map((r) => (
                    <button key={r.id} type="button" className="chip" aria-pressed={conta.redes.includes(r.id)} onClick={() => alternarRede(r.id)}>
                      {conta.redes.includes(r.id) && <Check className="icon icon-sm" />}{r.nome}
                    </button>
                  ))}
                </div>
                {(erroDe('ativacao.redes') || (erro.campo === 'ativacao' && erro.msg)) &&
                  <span className="field-error">{erroDe('ativacao.redes') || erro.msg}</span>}
              </div>
            </fieldset>
          )}
          {erro.msg && !erro.campo?.startsWith('ativacao') && <div className="notice notice-error"><p>{erro.msg}</p></div>}
        </section>

        <aside className="panel checkout-total">
          <h2>Resumo</h2>
          <div className="row-between"><span>{item.nome}</span><span>{money(item.preco)}</span></div>
          {desconto > 0 && (
            <div className="row-between checkout-desconto"><span>Desconto de primeira compra ({desconto}%)</span>
              <span>− {money(Math.floor((item.preco * desconto) / 100))}</span></div>
          )}
          <div className="row-between checkout-sum"><strong>{recorrenteItem(item) ? 'Hoje' : 'Total'}</strong>
            <strong>{money(item.preco - Math.floor((item.preco * desconto) / 100))}</strong></div>
          <p className="field-hint">{recorrenteItem(item)
            ? <>Assinatura: depois, {money(item.preco)} {item.periodo}, cobrado automaticamente no cartão. Cancele quando quiser em Pedidos e pagamentos. </>
            : null}
            Liberado no NeuraManager assim que o pagamento for aprovado.</p>
          <Button type="submit" size="lg" block loading={enviando}>Continuar para o pagamento</Button>
        </aside>
      </form>
    </Moldura>
  );
}

/** Produto mensal/anual ou plano: vira assinatura com cobrança automática. */
const recorrenteItem = (item: Item) => item.periodo === 'por mês' || item.periodo === 'por ano';

// ─── Passo 2: pagamento ──────────────────────────────────────

function Pagar({ pedidoId }: { pedidoId: string }) {
  const { user, refresh } = useAuth();
  const { prefs } = usePrefs();
  const toast = useToast();
  const navigate = useNavigate();
  const [pedido, setPedido] = useState<Order | null>(null);
  const [cfg, setCfg] = useState<PagamentoConfig | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [formPronto, setFormPronto] = useState(false);
  const [aguardando, setAguardando] = useState<Pagamento | null>(null);   // Pix, boleto ou cartão em análise
  const [simulando, setSimulando] = useState(false);
  const brick = useRef<{ unmount: () => void } | null>(null);

  const concluir = async (paymentId?: string) => {
    await refresh();
    navigate(`/pagamento/sucesso?external_reference=${pedidoId}${paymentId ? `&payment_id=${paymentId}` : ''}`, { replace: true });
  };

  useEffect(() => {
    Promise.all([api.pedidos.detalhe(pedidoId), api.pagamentos.config()])
      .then(([{ pedido: p }, c]) => {
        if (p.status === 'pago') { concluir(); return; }
        setPedido(p); setCfg(c);
      })
      .catch((e) => setErro((e as Error).message));
  }, [pedidoId]); // eslint-disable-line react-hooks/exhaustive-deps

  const podePagar = pedido && ['pendente', 'recusado'].includes(pedido.status);

  // Formulário do Mercado Pago dentro da página
  useEffect(() => {
    if (!pedido || !cfg?.publicKey || !podePagar) return;
    let cancelado = false;
    montarPagamento({
      publicKey: cfg.publicKey, container: 'mp-pagamento', valor: pedido.total / 100, email: user?.email || '',
      preferenceId: pedido.preferenceId, soCartao: pedido.recorrente, tema: prefs.theme === 'dark' ? 'dark' : 'default',
      onPronto: () => setFormPronto(true),
      onErro: (m) => setErro(m),
      onEnviar: async (dados: DadosBrick) => {
        setAviso(''); setErro('');
        try {
          const { pedido: p, pagamento } = await api.pedidos.pagar(pedidoId, dados);
          setPedido(p);
          if (p.status === 'pago') return concluir(pagamento.id);
          if (pagamento.status === 'rejected') { setAviso(motivoRecusa(pagamento.statusDetalhe)); return; }
          setAguardando(pagamento);
        } catch (e) {
          setAviso(e instanceof ApiError ? e.message : 'Não foi possível concluir o pagamento.');
        }
      },
    }).then((c) => { if (cancelado) c.unmount(); else brick.current = c; })
      .catch((e) => setErro((e as Error).message));
    return () => { cancelado = true; brick.current?.unmount(); brick.current = null; };
  }, [pedido?.id, cfg?.publicKey, podePagar]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pix / boleto / em análise: confere o pedido a cada 5 s até o Mercado Pago confirmar
  useEffect(() => {
    if (!aguardando) return;
    const t = setInterval(async () => {
      try {
        const { pedido: p } = await api.pedidos.detalhe(pedidoId, aguardando.id);
        if (p.status === 'pago') { clearInterval(t); concluir(aguardando.id); }
        if (p.status === 'recusado' || p.status === 'cancelado') { clearInterval(t); setAguardando(null); setPedido(p); }
      } catch { /* tenta de novo no próximo ciclo */ }
    }, 5000);
    return () => clearInterval(t);
  }, [aguardando]); // eslint-disable-line react-hooks/exhaustive-deps

  async function simular() {
    setSimulando(true);
    try { await api.pedidos.simular(pedidoId); await concluir(); }
    catch (e) { toast((e as Error).message, 'error'); setSimulando(false); }
  }

  if (erro && !pedido) return <Moldura passo={2}><div className="notice notice-error"><p>{erro}</p></div></Moldura>;
  if (!pedido || !cfg) return <Moldura passo={2}><div className="skeleton" style={{ height: 320 }} /></Moldura>;

  const conta = pedido.itens.find((i) => i.ativacao)?.ativacao;

  return (
    <Moldura passo={2}>
      <div className="checkout-grid">
        <section className="panel">
          <h1 className="checkout-title">Pagamento</h1>
          {!podePagar && !aguardando && (
            <div className="notice"><p>Este pedido está {pedido.status.replace('_', ' ')}. Acompanhe em <Link className="link" to="/conta/pedidos">Meus pedidos</Link>.</p></div>
          )}
          {pedido.status === 'recusado' && !aviso && <div className="notice notice-warn"><p>O último pagamento não foi aprovado. Você pode tentar de novo.</p></div>}
          {aviso && <div className="notice notice-warn" role="alert"><p>{aviso}</p></div>}
          {erro && <div className="notice notice-error" role="alert"><p>{erro}</p></div>}

          {aguardando ? <Aguardando pagamento={aguardando} /> : podePagar && (
            <>
              {cfg.publicKey && (
                <>
                  {!formPronto && <div className="empty"><Loader2 className="icon spin" /><p>Abrindo o formulário de pagamento...</p></div>}
                  <div id="mp-pagamento" className="mp-form" />
                </>
              )}
              {pedido.recorrente && (
                <div className="notice"><p><strong>Assinatura com cobrança automática.</strong> Você paga agora com cartão de crédito e o
                  Mercado Pago cobra o mesmo cartão a cada {pedido.itens[0]?.ciclo === 'anual' ? 'ano' : 'mês'}. Cancele quando quiser em
                  {' '}<Link className="link" to="/conta/pedidos">Pedidos e pagamentos</Link>.</p></div>
              )}
              {!cfg.publicKey && pedido.checkoutUrl && (
                <div className="pay-options">
                  {pedido.recorrente
                    ? <p className="card-text">Você vai para a página segura do Mercado Pago para autorizar a cobrança automática no cartão, e volta para cá no final.</p>
                    : <p className="card-text">Você vai para a página segura do Mercado Pago para escolher cartão, Pix ou boleto, e volta para cá no final.</p>}
                  <div className="row"><span className="pay-chip"><CreditCard className="icon icon-sm" />Cartão</span>
                    {!pedido.recorrente && <><span className="pay-chip"><QrCode className="icon icon-sm" />Pix</span>
                      <span className="pay-chip"><FileText className="icon icon-sm" />Boleto</span></>}</div>
                  <Button size="lg" onClick={() => window.location.assign(pedido.checkoutUrl!)}>
                    {pedido.recorrente ? 'Assinar com Mercado Pago' : 'Pagar com Mercado Pago'}</Button>
                </div>
              )}
              {cfg.simulado && (
                <div className="notice notice-warn">
                  <p><strong>Modo de teste.</strong> O Mercado Pago ainda não está configurado (MP_ACCESS_TOKEN). Use o botão abaixo para
                    testar a liberação do produto.</p>
                  <Button variant="outline" loading={simulando} onClick={simular}>Simular pagamento aprovado</Button>
                </div>
              )}
              {!cfg.configurado && !cfg.simulado && (
                <div className="notice notice-warn"><p>Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.</p></div>
              )}
            </>
          )}
        </section>

        <aside className="panel checkout-total">
          <h2>Pedido #{pedido.id.slice(0, 8)}</h2>
          {pedido.itens.map((i) => (
            <div key={i.descricao} className="row-between"><span>{i.descricao}{i.quantidade > 1 ? ` × ${i.quantidade}` : ''}</span>
              <span>{money(i.precoUnit * i.quantidade)}</span></div>
          ))}
          {pedido.desconto > 0 && (
            <div className="row-between checkout-desconto"><span>Desconto de primeira compra</span><span>− {money(pedido.desconto)}</span></div>
          )}
          <div className="row-between checkout-sum"><strong>{pedido.recorrente ? 'Hoje' : 'Total'}</strong><strong>{money(pedido.total)}</strong></div>
          {pedido.recorrente && (
            <p className="field-hint">Depois, {money(pedido.subtotal)} por {pedido.itens[0]?.ciclo === 'anual' ? 'ano' : 'mês'}, cobrado
              automaticamente no mesmo cartão.</p>
          )}
          {conta && (
            <div className="checkout-conta-resumo">
              <span className="field-hint">Conta gerenciada</span>
              <strong>@{conta.usuario}</strong>
              <span className="card-text">{conta.email}</span>
            </div>
          )}
        </aside>
      </div>
    </Moldura>
  );
}

/** Pix (QR Code e copia e cola), boleto ou cartão em análise: espera a confirmação. */
function Aguardando({ pagamento }: { pagamento: Pagamento }) {
  const toast = useToast();
  const copiar = async (texto: string) => {
    try { await navigator.clipboard.writeText(texto); toast('Código Pix copiado.', 'success'); }
    catch { toast('Não foi possível copiar. Selecione o código e copie.', 'error'); }
  };

  if (pagamento.pix) {
    return (
      <div className="pix">
        <p className="card-text">Abra o app do seu banco, escolha <strong>Pix</strong> e leia o QR Code ou use o código copia e cola.
          O acesso é liberado sozinho assim que o pagamento cair.</p>
        {pagamento.pix.qrCodeBase64 && <img className="pix-qr" src={`data:image/png;base64,${pagamento.pix.qrCodeBase64}`} alt="QR Code do Pix" />}
        <div className="field"><label htmlFor="pix-codigo">Pix copia e cola</label>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <input id="pix-codigo" className="input" readOnly value={pagamento.pix.qrCode} onFocus={(e) => e.currentTarget.select()} />
            <Button variant="ghost" onClick={() => copiar(pagamento.pix!.qrCode)}><Copy className="icon icon-sm" />Copiar</Button>
          </div></div>
        <p className="field-hint"><Loader2 className="icon icon-sm spin" /> Aguardando o pagamento...</p>
      </div>
    );
  }
  if (pagamento.boletoUrl) {
    return (
      <div className="pix">
        <p className="card-text">Seu boleto está pronto. Ele pode levar até 3 dias úteis para ser confirmado depois de pago;
          liberamos o acesso automaticamente.</p>
        <Button href={pagamento.boletoUrl}>Abrir boleto</Button>
      </div>
    );
  }
  if (pagamento.statusDetalhe === 'assinatura_autorizada') {
    return (
      <div className="empty"><Loader2 className="icon spin" />
        <p><strong>Assinatura confirmada!</strong> O Mercado Pago está fazendo a primeira cobrança no seu cartão. Seu produto é
          liberado sozinho em instantes, e você pode fechar esta página.</p></div>
    );
  }
  return (
    <div className="empty"><Loader2 className="icon spin" />
      <p>O pagamento está em análise pelo Mercado Pago. Você pode fechar esta página: avisamos e liberamos o acesso quando for aprovado.</p></div>
  );
}

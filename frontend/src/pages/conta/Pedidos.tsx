import { useCallback, useEffect, useRef, useState } from 'react';
import { Receipt, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/ui/Reveal';
import { StatusTag } from '../../components/ui/StatusTag';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { date, dateTime, money } from '../../lib/format';
import { urlCheckout, type AssinaturaConta, type Pedido } from '../../lib/pagamentos';

/** Etiqueta e o que a pessoa precisa saber (ou fazer) em cada situação. */
function situacao(a: AssinaturaConta, reembolso: boolean): [string, string, string] {
  if (a.status === 'cancelada') {
    if (reembolso) return ['Cancelada', 'tag-muted', 'Não cobra mais. Você pediu o reembolso: o acesso termina quando o dinheiro voltar.'];
    const vale = a.acessoAte && new Date(a.acessoAte) > new Date();
    return ['Cancelada', 'tag-muted', `Não cobra mais.${vale ? ` Seu acesso vai até ${date(a.acessoAte)}.` : ''}`];
  }
  if (a.recusada) return ['Cartão recusado', 'tag-danger', 'A primeira cobrança não passou, e nada foi cobrado. Use outro cartão para liberar o acesso.'];
  if (a.status === 'pendente') return ['Aguardando a 1ª cobrança', 'tag-warn', 'O Mercado Pago está cobrando seu cartão. Pode levar até 1 hora, e avisamos por e-mail.'];
  if (a.status === 'pausada') return ['Pausada', 'tag-warn', 'As cobranças estão paradas no Mercado Pago.'];
  if (a.atrasada) return ['Pagamento atrasado', 'tag-warn', 'A renovação ainda não entrou. O Mercado Pago tenta de novo nos próximos dias. Se preferir, pague de outro jeito para não perder o acesso.'];
  return ['Ativa', 'tag-green', a.proximaCobranca ? `Próxima cobrança em ${date(a.proximaCobranca)}.` : ''];
}

/** Pagar de novo o mesmo item, já com Pix, boleto ou outro cartão. */
const urlPagarAtrasada = (a: AssinaturaConta) => urlCheckout(a.plano
  ? { tipo: 'plano', slug: a.plano, ciclo: a.ciclo } : { tipo: 'produto', slug: a.produto || '' }, 'avulsa');

/** Uma assinatura: valor, situação e o botão de cancelar (com confirmação). */
function CartaoAssinatura({ a, reembolso, onCancelada }: { a: AssinaturaConta; reembolso: boolean; onCancelada: (a: AssinaturaConta | null) => void }) {
  const toast = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [rotulo, cor, texto] = situacao(a, reembolso);

  async function cancelar() {
    setCancelando(true);
    try {
      const { assinatura } = await api.pedidos.cancelarAssinatura(a.id);
      onCancelada(assinatura);
      toast(assinatura ? 'Assinatura cancelada. Você continua com acesso até o fim do período já pago.' : 'Assinatura cancelada. Nada foi cobrado.', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally { setCancelando(false); setConfirmar(false); }
  }

  return (
    <div className="assinatura">
      <div className="assinatura-info">
        <strong>{a.descricao}</strong>
        <span className="card-text">{money(a.valor)} por {a.ciclo === 'anual' ? 'ano' : 'mês'}. {texto}</span>
      </div>
      <span className={`tag ${cor}`}>{rotulo}</span>
      {a.recusada && <Button size="sm" to={`/checkout/${a.pedidoId}`}>Usar outro cartão</Button>}
      {a.atrasada && (a.plano || a.produto) && <Button size="sm" to={urlPagarAtrasada(a)}>Pagar agora</Button>}
      {a.status !== 'cancelada' && (confirmar ? (
        <div className="assinatura-acoes">
          <span className="card-text">Cancelar as próximas cobranças?</span>
          <Button size="sm" variant="ghost" autoFocus onClick={() => setConfirmar(false)}>Voltar</Button>
          <Button size="sm" variant="danger" loading={cancelando} onClick={cancelar}>Sim, cancelar</Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setConfirmar(true)}>Cancelar assinatura</Button>
      ))}
    </div>
  );
}

/** Confirmação de "desistir e pedir reembolso". <dialog> nativo: prende o foco, fecha no Esc e devolve o foco sozinho. */
function DialogoDesistir({ pedido, onFechar, onPronto }: { pedido: Pedido; onFechar: () => void; onPronto: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);

  async function enviar() {
    setEnviando(true); setErro('');
    try { await api.pedidos.desistir(pedido.id, motivo.trim()); onPronto(); }
    catch (e) { setErro((e as Error).message); setEnviando(false); }
  }

  return (
    <dialog ref={ref} className="modal dialog pag-dialogo" aria-labelledby="desistir-titulo" onClose={onFechar}>
      <header className="dialog-head"><h2 id="desistir-titulo">Desistir desta compra?</h2></header>
      <div className="dialog-body">
        <p className="card-text"><strong>{pedido.itens.map((i) => i.descricao).join(', ')}</strong> · {money(pedido.total)}</p>
        <p className="card-text">{pedido.recorrente && 'As próximas cobranças param agora. '}Nossa equipe devolve o valor todo pelo Mercado
          Pago, do mesmo jeito que você pagou. Quando o dinheiro voltar, o acesso a este item termina.</p>
        <div className="field"><label htmlFor="desistir-motivo">Quer contar o motivo? (opcional)</label>
          <textarea id="desistir-motivo" className="textarea" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        {erro && <p className="field-error" role="alert">{erro}</p>}
        <footer className="dialog-foot">
          <Button variant="ghost" onClick={() => ref.current?.close()}>Voltar</Button>
          <Button variant="danger" loading={enviando} onClick={enviar}>Desistir e pedir reembolso</Button>
        </footer>
      </div>
    </dialog>
  );
}

export default function Pedidos() {
  const { isDemo } = useAuth();
  const toast = useToast();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [assinaturas, setAssinaturas] = useState<AssinaturaConta[]>([]);
  const [erro, setErro] = useState('');
  const [erroAssinaturas, setErroAssinaturas] = useState('');
  const [desistindo, setDesistindo] = useState<Pedido | null>(null);

  const carregar = useCallback(() => {
    setErro(''); setErroAssinaturas('');
    if (isDemo) { setPedidos([]); return; }
    api.pedidos.listar().then((r) => setPedidos(r.pedidos)).catch((e) => setErro(e.message));
    api.pedidos.assinaturas().then((r) => setAssinaturas(r.assinaturas)).catch((e) => setErroAssinaturas(e.message));
  }, [isDemo]);
  useEffect(carregar, [carregar]);

  return (
    <div className="content" style={{ maxWidth: 1080 }}>
      <Reveal className="row-between" style={{ alignItems: 'flex-end' }}>
        <div><h1 className="h1-settings">Pedidos e pagamentos</h1>
          <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Acompanhe suas compras, assinaturas e o status de cada pagamento.</p></div>
        <Button to="/neuraplace">Comprar produtos</Button>
      </Reveal>
      {(erro || erroAssinaturas) && (
        <div className="notice notice-error" role="alert"><div>
          <p>Não conseguimos carregar {erro ? 'seus pedidos' : 'suas assinaturas'}. {erro || erroAssinaturas}</p>
          <Button size="sm" variant="ghost" onClick={carregar}>Tentar de novo</Button></div></div>
      )}

      {assinaturas.length > 0 && (
        <Reveal className="panel">
          <h2 className="card-title"><RefreshCw className="icon" /> Assinaturas</h2>
          <p className="card-text">O cartão é cobrado sozinho a cada mês ou ano. Ao cancelar, as próximas cobranças param e o acesso
            continua até o fim do período já pago.</p>
          <div className="assinaturas">
            {assinaturas.map((a) => (
              <CartaoAssinatura key={a.id} a={a} reembolso={Boolean(pedidos?.some((p) => p.id === a.pedidoId && p.desistencia))}
                onCancelada={(n) => (n ? setAssinaturas((l) => l.map((x) => (x.id === n.id ? n : x))) : carregar())} />
            ))}
          </div>
        </Reveal>
      )}

      <Reveal className="table-wrap">
        <table className="table">
          <thead><tr><th scope="col">Pedido</th><th scope="col">Itens</th><th scope="col">Data</th><th scope="col">Total</th>
            <th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Ações</th></tr></thead>
          <tbody>
            {pedidos === null && !erro && [0, 1, 2].map((i) => <tr key={i}><td colSpan={6}><div className="skeleton" style={{ height: 22 }} /></td></tr>)}
            {pedidos?.map((p) => (
              <tr key={p.id}>
                <td><code className="code">#{p.id.slice(0, 8)}</code></td>
                <td>{p.itens.map((i) => i.descricao).join(', ')}{p.recorrente && <span className="card-text"> · assinatura</span>}</td>
                <td className="card-text">{dateTime(p.criadoEm)}</td>
                <td className="mono-num"><strong>{money(p.total)}</strong>
                  {p.desconto > 0 && <div className="card-text" style={{ fontSize: 12 }}>−{money(p.desconto)} de desconto</div>}</td>
                <td>{p.cobrando ? <span className="tag tag-dot tag-warn">Cobrando o cartão</span> : <StatusTag status={p.status} />}</td>
                <td style={{ textAlign: 'right' }}>
                  {['pendente', 'recusado'].includes(p.status)
                    ? <Button size="sm" variant={p.cobrando ? 'ghost' : 'primary'} to={`/checkout/${p.id}`}>{p.cobrando ? 'Acompanhar' : 'Pagar'}</Button>
                    : p.desistirAte
                      ? <><Button size="sm" variant="ghost" onClick={() => setDesistindo(p)}>Desistir</Button>
                        <div className="card-text pag-prazo">até {date(p.desistirAte)}</div></>
                      : <span className="card-text">{p.desistencia && p.status === 'pago' ? 'Reembolso pedido' : '—'}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pedidos?.length === 0 && (
          <div className="empty"><span className="icon-tile"><Receipt className="icon icon-lg" /></span>
            <strong>Nenhum pedido ainda</strong><p>Quando você comprar um produto ou plano, ele aparece aqui.</p></div>
        )}
      </Reveal>
      {pedidos?.some((p) => p.desistirAte) && (
        <p className="field-hint">Mudou de ideia? Você tem 7 dias depois do pagamento para desistir e receber o dinheiro de volta.</p>
      )}
      {desistindo && (
        <DialogoDesistir pedido={desistindo} onFechar={() => setDesistindo(null)}
          onPronto={() => { setDesistindo(null); carregar(); toast('Pedido de reembolso enviado. A resposta chega no seu e-mail.', 'success'); }} />
      )}
    </div>
  );
}

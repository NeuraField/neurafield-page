import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Receipt, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Reveal } from '../../components/ui/Reveal';
import { StatusTag } from '../../components/ui/StatusTag';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { date, dateTime, money } from '../../lib/format';
import type { Assinatura, Order } from '../../lib/types';

const STATUS_ASSINATURA: Record<Assinatura['status'], [string, string]> = {
  ativa: ['Ativa', 'tag-green'],
  pendente: ['Aguardando a 1ª cobrança', 'tag-warn'],
  pausada: ['Pausada', 'tag-warn'],
  cancelada: ['Cancelada', 'tag-muted'],
};

/** Uma assinatura: valor, próxima cobrança e o botão de cancelar (com confirmação). */
function CartaoAssinatura({ a, onCancelada }: { a: Assinatura; onCancelada: (a: Assinatura) => void }) {
  const toast = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [rotulo, cor] = STATUS_ASSINATURA[a.status];

  async function cancelar() {
    setCancelando(true);
    try {
      const { assinatura } = await api.pedidos.cancelarAssinatura(a.id);
      onCancelada(assinatura);
      toast('Assinatura cancelada. Você continua com acesso até o fim do período já pago.', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally { setCancelando(false); setConfirmar(false); }
  }

  return (
    <div className="assinatura">
      <div className="assinatura-info">
        <strong>{a.descricao}</strong>
        <span className="card-text">
          {money(a.valor)} por {a.ciclo === 'anual' ? 'ano' : 'mês'}
          {a.proximaCobranca && <> · próxima cobrança em {date(a.proximaCobranca)}</>}
          {a.canceladaEm && <> · cancelada em {date(a.canceladaEm)}</>}
        </span>
      </div>
      <span className={`tag ${cor}`}>{rotulo}</span>
      {a.status !== 'cancelada' && (confirmar ? (
        <div className="assinatura-acoes">
          <span className="card-text">Cancelar as próximas cobranças?</span>
          <Button size="sm" variant="ghost" onClick={() => setConfirmar(false)}>Voltar</Button>
          <Button size="sm" variant="danger" loading={cancelando} onClick={cancelar}>Sim, cancelar</Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setConfirmar(true)}>Cancelar assinatura</Button>
      ))}
    </div>
  );
}

export default function Pedidos() {
  const { isDemo } = useAuth();
  const [pedidos, setPedidos] = useState<Order[] | null>(null);
  const [assinaturas, setAssinaturas] = useState<Assinatura[]>([]);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (isDemo) { setPedidos([]); return; }
    api.pedidos.listar().then((r) => setPedidos(r.pedidos)).catch((e) => { setErro(e.message); setPedidos([]); });
    api.pedidos.assinaturas().then((r) => setAssinaturas(r.assinaturas)).catch(() => {});
  }, [isDemo]);

  return (
    <div className="content" style={{ maxWidth: 1080 }}>
      <Reveal className="row-between" style={{ alignItems: 'flex-end' }}>
        <div><h1 className="h1-settings">Pedidos e pagamentos</h1>
          <p className="card-text" style={{ fontSize: 15, marginTop: 6 }}>Acompanhe suas compras, assinaturas e o status de cada pagamento.</p></div>
        <Button to="/neuraplace">Comprar produtos</Button>
      </Reveal>
      {erro && <div className="notice notice-error"><p>{erro}</p></div>}

      {assinaturas.length > 0 && (
        <Reveal className="panel">
          <h2 className="card-title"><RefreshCw className="icon" /> Assinaturas</h2>
          <p className="card-text">Cobradas automaticamente no cartão a cada ciclo. Ao cancelar, as próximas cobranças param e o acesso
            continua até o fim do período já pago.</p>
          <div className="assinaturas">
            {assinaturas.map((a) => (
              <CartaoAssinatura key={a.id} a={a} onCancelada={(n) => setAssinaturas((l) => l.map((x) => (x.id === n.id ? n : x)))} />
            ))}
          </div>
        </Reveal>
      )}

      <Reveal className="table-wrap">
        <table className="table">
          <thead><tr><th scope="col">Pedido</th><th scope="col">Itens</th><th scope="col">Data</th><th scope="col">Total</th>
            <th scope="col">Status</th><th scope="col" style={{ textAlign: 'right' }}>Ações</th></tr></thead>
          <tbody>
            {pedidos === null && [0, 1, 2].map((i) => <tr key={i}><td colSpan={6}><div className="skeleton" style={{ height: 22 }} /></td></tr>)}
            {pedidos?.map((p) => (
              <tr key={p.id}>
                <td><code className="code">#{p.id.slice(0, 8)}</code></td>
                <td>{p.itens.map((i) => i.descricao).join(', ')}{p.recorrente && <span className="card-text"> · assinatura</span>}</td>
                <td className="card-text">{dateTime(p.criadoEm)}</td>
                <td className="mono-num"><strong>{money(p.total)}</strong>
                  {p.desconto > 0 && <div className="card-text" style={{ fontSize: 12 }}>−{money(p.desconto)} de desconto</div>}</td>
                <td><StatusTag status={p.status} /></td>
                <td style={{ textAlign: 'right' }}>
                  {['pendente', 'recusado'].includes(p.status)
                    ? (p.checkoutUrl && !p.recorrente
                      ? <Button size="sm" onClick={() => window.location.assign(p.checkoutUrl!)}>Pagar <ExternalLink className="icon icon-sm" /></Button>
                      : <Link className="btn btn-primary btn-sm" to={`/checkout/${p.id}`}>Pagar</Link>)
                    : <span className="card-text">—</span>}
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
    </div>
  );
}
